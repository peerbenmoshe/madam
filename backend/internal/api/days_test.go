package api

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"reflect"
	"slices"
	"strings"
	"sync"
	"testing"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/peerbenmoshe/madam/backend/internal/db"
	"github.com/peerbenmoshe/madam/backend/internal/fam"
)

// GET /api/days?from&to, the graph's range (docs/tech-stack.md §3). Like
// the day endpoints, every test runs at onboardingNow, when the latest
// date begun anywhere is 14 November 2026 (dayToday).

// getRange asks for a range with the given query string.
func getRange(t *testing.T, router http.Handler, query, token string) *httptest.ResponseRecorder {
	t.Helper()
	return sendDay(t, router, http.MethodGet, "/api/days"+query, token, "", nil)
}

// TestRangeRefuses is every refusal of the range's query string, each with
// its status, code and field, and none of them reaching the database.
func TestRangeRefuses(t *testing.T) {
	const ok = "2026-11-01" // a date accepted on its own
	tests := []struct {
		name       string
		query      string
		wantStatus int
		wantCode   string
		wantField  string
	}{
		// 400: not what the endpoint reads.
		{"no query string", "", 400, codeBadRequest, fieldFrom},
		{"no from", "?to=" + dayToday, 400, codeBadRequest, fieldFrom},
		{"no to", "?from=" + ok, 400, codeBadRequest, fieldTo},
		{"from twice", "?from=" + ok + "&from=" + ok + "&to=" + dayToday, 400, codeBadRequest, fieldFrom},
		{"to twice", "?from=" + ok + "&to=" + dayToday + "&to=" + dayToday, 400, codeBadRequest, fieldTo},
		// Not named in the error: it is whatever someone typed.
		{"an unknown parameter", "?from=" + ok + "&to=" + dayToday + "&day=" + ok, 400, codeBadRequest, ""},
		{"a malformed query string", "?from=" + ok + ";to=" + dayToday, 400, codeBadRequest, ""},
		{"a malformed escape", "?from=%zz&to=" + dayToday, 400, codeBadRequest, ""},

		// 422: each date on its own, as a day's date is (fam-rules §9.1).
		{"from empty", "?from=&to=" + dayToday, 422, codeInvalidDate, fieldFrom},
		{"from not YYYY-MM-DD", "?from=30-10-2026&to=" + dayToday, 422, codeInvalidDate, fieldFrom},
		{"to 31 November", "?from=" + ok + "&to=2026-11-31", 422, codeInvalidDate, fieldTo},
		{"to tomorrow (FD5)", "?from=" + ok + "&to=" + dayTomorrow, 422, codeDateInFuture, fieldTo},
		{"from before the floor (FD7)", "?from=1999-12-31&to=2000-01-02", 422, codeDateTooEarly, fieldFrom},
		{"both bad: from is named first", "?from=nope&to=nope", 422, codeInvalidDate, fieldFrom},
		// Each date is checked before the range: this one is reversed too.
		{"from in the future, after to", "?from=2026-11-20&to=" + ok, 422, codeDateInFuture, fieldFrom},

		// 422: the two together (fam-rules §9.1, §12.9).
		{"reversed (R5)", "?from=2026-11-02&to=2026-11-01", 422, codeRangeReversed, fieldTo},
		{"91 days", "?from=2026-08-16&to=" + dayToday, 422, codeRangeTooLong, fieldTo},
		{"reversed, not too long (R8)", "?from=2026-11-08&to=2026-04-01", 422, codeRangeReversed, fieldTo},
	}
	router := newRouter(fakeDB{}, untouchedStore{t}, stubAuthenticator{id: stubUserID}, noHook, liveIdentities, testConfig, fakeFrontend, fixedClock)
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			rec := getRange(t, router, tc.query, "")
			got := decodeAPIError(t, rec, tc.wantStatus)
			if got.Code != tc.wantCode || got.Field != tc.wantField {
				t.Errorf("got code %q field %q, want code %q field %q", got.Code, got.Field, tc.wantCode, tc.wantField)
			}
			for _, sent := range []string{"30-10-2026", "nope", "%zz", "day="} {
				if strings.Contains(tc.query, sent) && strings.Contains(rec.Body.String(), sent) {
					t.Errorf("the response repeats what was sent: %s", rec.Body.String())
				}
			}
		})
	}
}

func TestRangeNeedsAToken(t *testing.T) {
	router := newRouter(fakeDB{}, untouchedStore{t}, noAuth, noHook, liveIdentities, testConfig, fakeFrontend, fixedClock)
	rec := getRange(t, router, "?from=2026-11-01&to="+dayToday, "")
	if got := decodeAPIError(t, rec, http.StatusUnauthorized); got.Code != codeUnauthorized {
		t.Errorf("code = %q, want %q", got.Code, codeUnauthorized)
	}
}

func TestRangeHidesDatabaseErrors(t *testing.T) {
	router := newRouter(fakeDB{}, failingStore{}, stubAuthenticator{id: stubUserID}, noHook, liveIdentities, testConfig, fakeFrontend, fixedClock)
	rec := getRange(t, router, "?from=2026-11-01&to="+dayToday, "")
	if got := decodeAPIError(t, rec, http.StatusInternalServerError); got.Code != codeInternal {
		t.Errorf("code = %q, want %q", got.Code, codeInternal)
	}
	if body := rec.Body.String(); strings.Contains(body, "secret-host") || strings.Contains(body, "refused") {
		t.Errorf("the response leaks the database error: %q", body)
	}
}

// A handler mounted without RequireUser must fail, never guess a user.
func TestRangeWithoutRequireUser(t *testing.T) {
	rec := httptest.NewRecorder()
	r := httptest.NewRequest(http.MethodGet, "/api/days?from=2026-11-01&to="+dayToday, nil)
	handleGetRange(untouchedStore{t}, fixedClock)(rec, r)
	if got := decodeAPIError(t, rec, http.StatusInternalServerError); got.Code != codeInternal {
		t.Errorf("code = %q, want %q", got.Code, codeInternal)
	}
}

// --- the answer, built from stored facts: no database ---

// sameJSON checks that got, encoded, is exactly wantJSON whatever the
// order of the keys: a null that should be absent, or a key too many,
// fails it.
func sameJSON(t *testing.T, got []byte, wantJSON string) {
	t.Helper()
	var g, w any
	if err := json.Unmarshal(got, &g); err != nil {
		t.Fatalf("%q is not JSON: %v", got, err)
	}
	if err := json.Unmarshal([]byte(wantJSON), &w); err != nil {
		t.Fatalf("the expected JSON is not JSON: %v", err)
	}
	if !reflect.DeepEqual(g, w) {
		t.Errorf("JSON\n got %s\nwant %s", got, wantJSON)
	}
}

// rangeRow is a row as ListEntriesInRange returns it, with a reading
// unless milliC is 0.
func rangeRow(t *testing.T, date string, milliC int32, measured fam.Minutes, bleeding db.BleedingLevel, disturbances ...string) db.ListEntriesInRangeRow {
	t.Helper()
	row := db.ListEntriesInRangeRow{
		EntryDate:    db.DateToPg(mustFamDate(t, date)),
		Bleeding:     bleeding,
		Disturbances: append([]string{}, disturbances...),
	}
	if milliC != 0 {
		row.TemperatureMilliC = pgtype.Int4{Int32: milliC, Valid: true}
		row.MeasuredAt = db.MinutesToPg(measured)
	}
	return row
}

// rangeFacts is TestRangeFor's account: she measures at 07:00, and at
// 06:00 from 5 November. She answered "I don't know" at onboarding, her
// first entry is 1 November, and a cycle starts on 4 November, a day
// without an entry.
func rangeFacts(t *testing.T, unit db.TemperatureUnit) (accountSettings, fam.CycleFacts, []db.ListEntriesInRangeRow) {
	t.Helper()
	d := func(s string) fam.Date { return mustFamDate(t, s) }
	schedule, err := fam.NewSchedule(7*60, []fam.TimeChange{{From: d("2026-11-05"), Time: 6 * 60}})
	if err != nil {
		t.Fatal(err)
	}
	settings := accountSettings{unit: unit, schedule: schedule, startUnknown: true}
	facts := fam.CycleFacts{Starts: []fam.Date{d("2026-11-04")}, StartUnknown: true, FirstEntry: d("2026-11-01"), HasEntries: true}

	late := rangeRow(t, "2026-11-02", 36620, 7*60+45, db.BleedingLevelSpotting, "alcohol")
	late.SecretionCategory = db.NullSecretionCategory{SecretionCategory: db.SecretionCategoryMilky, Valid: true}
	late.Notes = pgtype.Text{String: "late night", Valid: true}
	rows := []db.ListEntriesInRangeRow{
		// AC-3: one minute late rounds away, so it is not adjusted.
		rangeRow(t, "2026-11-01", 36500, 7*60+1, db.BleedingLevelNone),
		late,
		// E18 (fam-rules §7): a tag on a day without a temperature is a
		// gap, not a ring, so the entry is not disturbed.
		rangeRow(t, "2026-11-03", 0, 0, db.BleedingLevelBleeding, "illness"),
		// Early, against the new fixed time of 06:00.
		rangeRow(t, "2026-11-05", 36400, 5*60+30, db.BleedingLevelNone),
	}
	return settings, facts, rows
}

// rangeForJSON runs rangeFor from 31 October to 6 November and encodes it.
func rangeForJSON(t *testing.T, settings accountSettings, facts fam.CycleFacts, rows []db.ListEntriesInRangeRow) []byte {
	t.Helper()
	res, err := rangeFor(mustFamDate(t, "2026-10-31"), mustFamDate(t, "2026-11-06"), settings, facts, rows)
	if err != nil {
		t.Fatalf("rangeFor: %v", err)
	}
	encoded, err := json.Marshal(res)
	if err != nil {
		t.Fatalf("encode: %v", err)
	}
	return encoded
}

// rangeWantCelsius is TestRangeFor's answer in °C. The numbers were worked
// out apart from Go, by fam-rules §3.3's formula: 36.62 at 07:45 against
// 07:00 is 36.55, and 36.40 at 05:30 against 06:00 is 36.45.
const rangeWantCelsius = `{
	"from": "2026-10-31", "to": "2026-11-06", "unit": "celsius", "first_entry": "2026-11-01",
	"days": [
		{"date": "2026-10-31", "fixed_time": "07:00", "cycle": {"kind": "outside"}, "is_start": false, "entry": null},
		{"date": "2026-11-01", "fixed_time": "07:00", "cycle": {"kind": "unknown"}, "is_start": false, "entry": {
			"reading": {"raw": 3650, "value": 3650, "measured_at": "07:01", "adjusted": false, "timing": null, "minutes_off": null},
			"disturbed": false, "disturbances": [], "bleeding": "none", "secretion_category": null, "notes": null}},
		{"date": "2026-11-02", "fixed_time": "07:00", "cycle": {"kind": "unknown"}, "is_start": false, "entry": {
			"reading": {"raw": 3662, "value": 3655, "measured_at": "07:45", "adjusted": true, "timing": "late", "minutes_off": 45},
			"disturbed": true, "disturbances": ["alcohol"], "bleeding": "spotting", "secretion_category": "milky", "notes": "late night"}},
		{"date": "2026-11-03", "fixed_time": "07:00", "cycle": {"kind": "unknown"}, "is_start": false, "entry": {
			"reading": null,
			"disturbed": false, "disturbances": ["illness"], "bleeding": "bleeding", "secretion_category": null, "notes": null}},
		{"date": "2026-11-04", "fixed_time": "07:00", "cycle": {"kind": "in_cycle", "number": 1, "day": 1}, "is_start": true, "entry": null},
		{"date": "2026-11-05", "fixed_time": "06:00", "cycle": {"kind": "in_cycle", "number": 1, "day": 2}, "is_start": false, "entry": {
			"reading": {"raw": 3640, "value": 3645, "measured_at": "05:30", "adjusted": true, "timing": "early", "minutes_off": 30},
			"disturbed": false, "disturbances": [], "bleeding": "none", "secretion_category": null, "notes": null}},
		{"date": "2026-11-06", "fixed_time": "06:00", "cycle": {"kind": "in_cycle", "number": 1, "day": 3}, "is_start": false, "entry": null}
	]
}`

// TestRangeFor builds the answer from stored facts, as the handler does
// after its five reads: every calendar day, AC-3's on-time reading, a late
// and an early one, E13's start on a day without an entry, E15's outside
// and unknown days, E18, and a fixed time that changes inside the range.
func TestRangeFor(t *testing.T) {
	t.Run("celsius", func(t *testing.T) {
		settings, facts, rows := rangeFacts(t, db.TemperatureUnitCelsius)
		sameJSON(t, rangeForJSON(t, settings, facts, rows), rangeWantCelsius)
	})

	t.Run("rows in any order", func(t *testing.T) {
		settings, facts, rows := rangeFacts(t, db.TemperatureUnitCelsius)
		slices.Reverse(rows)
		sameJSON(t, rangeForJSON(t, settings, facts, rows), rangeWantCelsius)
	})

	// The same readings in °F (fam-rules §3.5): each value rounded once,
	// from the exact numerator. Whether a reading counts as adjusted is
	// still decided in °C (§3.4), so 07:01 stays on time.
	t.Run("fahrenheit", func(t *testing.T) {
		settings, facts, rows := rangeFacts(t, db.TemperatureUnitFahrenheit)
		var res rangeResponse
		if err := json.Unmarshal(rangeForJSON(t, settings, facts, rows), &res); err != nil {
			t.Fatal(err)
		}
		if res.Unit != "fahrenheit" {
			t.Errorf("unit = %q, want fahrenheit", res.Unit)
		}
		for _, want := range []struct {
			day        int
			raw, value int
			adjusted   bool
		}{
			{1, 9770, 9770, false},
			{2, 9792, 9778, true},
			{5, 9752, 9761, true},
		} {
			got := res.Days[want.day].Entry.Reading
			if got.Raw != want.raw || got.Value != want.value || got.Adjusted != want.adjusted {
				t.Errorf("%s: raw %d value %d adjusted %v; want %d, %d, %v",
					res.Days[want.day].Date, got.Raw, got.Value, got.Adjusted, want.raw, want.value, want.adjusted)
			}
		}
	})

	// 36.62 at 07:02 against 07:00 rounds to 36.62 both ways in °C, so it
	// is on time (§3.4). In °F the adjusted value would round to 97.91,
	// not 97.92: on time, the raw value is plotted, whatever the unit.
	t.Run("on time in celsius, apart in fahrenheit", func(t *testing.T) {
		settings, facts, _ := rangeFacts(t, db.TemperatureUnitFahrenheit)
		row := rangeRow(t, "2026-11-01", 36620, 7*60+2, db.BleedingLevelNone)
		res, err := rangeFor(mustFamDate(t, "2026-11-01"), mustFamDate(t, "2026-11-01"), settings, facts, []db.ListEntriesInRangeRow{row})
		if err != nil {
			t.Fatal(err)
		}
		encoded, _ := json.Marshal(res.Days[0].Entry.Reading)
		sameJSON(t, encoded, `{"raw":9792,"value":9792,"measured_at":"07:02","adjusted":false,"timing":null,"minutes_off":null}`)
	})

	t.Run("no entries at all", func(t *testing.T) {
		settings, _, _ := rangeFacts(t, db.TemperatureUnitCelsius)
		res, err := rangeFor(mustFamDate(t, "2026-11-01"), mustFamDate(t, "2026-11-02"), settings, fam.CycleFacts{StartUnknown: true}, nil)
		if err != nil {
			t.Fatal(err)
		}
		encoded, _ := json.Marshal(res)
		sameJSON(t, encoded, `{"from":"2026-11-01","to":"2026-11-02","unit":"celsius","first_entry":null,"days":[
			{"date":"2026-11-01","fixed_time":"07:00","cycle":{"kind":"outside"},"is_start":false,"entry":null},
			{"date":"2026-11-02","fixed_time":"07:00","cycle":{"kind":"outside"},"is_start":false,"entry":null}]}`)
	})

	// The table refuses half a reading, so seeing one means the schema
	// changed: an error, never a guess.
	t.Run("half a reading", func(t *testing.T) {
		settings, facts, _ := rangeFacts(t, db.TemperatureUnitCelsius)
		half := rangeRow(t, "2026-11-02", 0, 0, db.BleedingLevelNone)
		half.TemperatureMilliC = pgtype.Int4{Int32: 36500, Valid: true}
		_, err := rangeFor(mustFamDate(t, "2026-11-01"), mustFamDate(t, "2026-11-02"), settings, facts, []db.ListEntriesInRangeRow{half})
		if !errors.Is(err, db.ErrHalfReading) {
			t.Errorf("err = %v, want db.ErrHalfReading", err)
		}
	})
}

// --- with a real database, as the application role ---

// queryNames is a pgx tracer that records the sqlc name of every query
// the pool sends ("-- name: GetUser :one" is GetUser). BEGIN and COMMIT
// have no name and aren't recorded.
type queryNames struct {
	mu    sync.Mutex
	names []string
}

func (l *queryNames) TraceQueryStart(ctx context.Context, _ *pgx.Conn, data pgx.TraceQueryStartData) context.Context {
	if rest, ok := strings.CutPrefix(data.SQL, "-- name: "); ok {
		name, _, _ := strings.Cut(rest, " ")
		l.mu.Lock()
		l.names = append(l.names, name)
		l.mu.Unlock()
	}
	return ctx
}

func (*queryNames) TraceQueryEnd(context.Context, *pgx.Conn, pgx.TraceQueryEndData) {}

// take returns the names recorded so far and forgets them.
func (l *queryNames) take() []string {
	l.mu.Lock()
	defer l.mu.Unlock()
	names := l.names
	l.names = nil
	return names
}

// rangeQueries are the range's reads, in order, after the transaction's
// SetUserID: five, whatever the length (docs/tech-stack.md §3). No
// GetMostRecentEarlierEntry: the one lookback stays the day screen's.
var rangeQueries = []string{
	"SetUserID",
	"GetUser", "ListMeasurementTimePeriods",
	"ListCycleStarts", "GetFirstEntryDate",
	"ListEntriesInRange",
}

// TestRangeSaveAndRead saves days through the API, as the day screen
// does, and reads them back as one range: the same answer TestRangeFor
// builds from facts, now from what is stored. The account onboards with
// "I don't know" at 07:00.
func TestRangeSaveAndRead(t *testing.T) {
	log := &queryNames{}
	s := newSetupWith(t, testStoreTraced(t, log))
	a := newUser(t)
	onboard(t, s, a, "07:00")

	put := func(id pgtype.UUID, date, body string) {
		t.Helper()
		if rec := sendDay(t, s.router, http.MethodPut, "/api/days/"+date, s.token(id), body, nil); rec.Code != http.StatusOK {
			t.Fatalf("PUT %s: %d %s", date, rec.Code, rec.Body.String())
		}
	}
	reading := func(hundredths, at string) string {
		return `"temperature":{"hundredths":` + hundredths + `,"unit":"celsius"},"measured_at":"` + at + `"`
	}
	// "bleeding_stopped" is confirmed on every save: a confirmation for a
	// question that doesn't arise is ignored, and the order of the saves
	// then doesn't matter.
	put(a, "2026-11-01", entryBody(reading("3650", "07:01")+`,`+required, codeBleedingStopped))
	put(a, "2026-11-02", entryBody(reading("3662", "07:45")+`,"bleeding":"spotting","disturbances":["alcohol"],"symptoms":[],`+
		`"secretion_category":"milky","notes":"late night"`, codeBleedingStopped))
	put(a, "2026-11-03", entryBody(`"bleeding":"bleeding","disturbances":["illness"],"symptoms":[]`, codeNoTemperature, codeBleedingStopped))
	put(a, "2026-11-04", `{"cycle_start":true}`)
	put(a, "2026-11-05", entryBody(reading("3640", "06:30")+`,`+required, codeBleedingStopped))

	// 5 November is early against 07:00 here: this account's time never
	// changes, which the API can't do yet (Slice 9).
	const want = `{
		"from": "2026-10-31", "to": "2026-11-06", "unit": "celsius", "first_entry": "2026-11-01",
		"days": [
			{"date": "2026-10-31", "fixed_time": "07:00", "cycle": {"kind": "outside"}, "is_start": false, "entry": null},
			{"date": "2026-11-01", "fixed_time": "07:00", "cycle": {"kind": "unknown"}, "is_start": false, "entry": {
				"reading": {"raw": 3650, "value": 3650, "measured_at": "07:01", "adjusted": false, "timing": null, "minutes_off": null},
				"disturbed": false, "disturbances": [], "bleeding": "none", "secretion_category": null, "notes": null}},
			{"date": "2026-11-02", "fixed_time": "07:00", "cycle": {"kind": "unknown"}, "is_start": false, "entry": {
				"reading": {"raw": 3662, "value": 3655, "measured_at": "07:45", "adjusted": true, "timing": "late", "minutes_off": 45},
				"disturbed": true, "disturbances": ["alcohol"], "bleeding": "spotting", "secretion_category": "milky", "notes": "late night"}},
			{"date": "2026-11-03", "fixed_time": "07:00", "cycle": {"kind": "unknown"}, "is_start": false, "entry": {
				"reading": null,
				"disturbed": false, "disturbances": ["illness"], "bleeding": "bleeding", "secretion_category": null, "notes": null}},
			{"date": "2026-11-04", "fixed_time": "07:00", "cycle": {"kind": "in_cycle", "number": 1, "day": 1}, "is_start": true, "entry": null},
			{"date": "2026-11-05", "fixed_time": "07:00", "cycle": {"kind": "in_cycle", "number": 1, "day": 2}, "is_start": false, "entry": {
				"reading": {"raw": 3640, "value": 3645, "measured_at": "06:30", "adjusted": true, "timing": "early", "minutes_off": 30},
				"disturbed": false, "disturbances": [], "bleeding": "none", "secretion_category": null, "notes": null}},
			{"date": "2026-11-06", "fixed_time": "07:00", "cycle": {"kind": "in_cycle", "number": 1, "day": 3}, "is_start": false, "entry": null}
		]
	}`
	const query = "?from=2026-10-31&to=2026-11-06"

	log.take()
	rec := getRange(t, s.router, query, s.token(a))
	wantDay(t, rec, want)
	if got := log.take(); !slices.Equal(got, rangeQueries) {
		t.Errorf("queries for 7 days: %v, want %v", got, rangeQueries)
	}

	// The same five for one day and for ninety: nothing is read per day.
	for _, c := range []struct {
		query string
		days  int
	}{
		{"?from=" + dayToday + "&to=" + dayToday, 1},
		{"?from=2026-08-17&to=" + dayToday, 90},
	} {
		rec := getRange(t, s.router, c.query, s.token(a))
		if got := log.take(); !slices.Equal(got, rangeQueries) {
			t.Errorf("queries for %d days: %v, want %v", c.days, got, rangeQueries)
		}
		var res rangeResponse
		if err := json.Unmarshal(rec.Body.Bytes(), &res); err != nil {
			t.Fatalf("%d days: %d %s", c.days, rec.Code, rec.Body.String())
		}
		if len(res.Days) != c.days || res.Days[0].Date != res.From || res.Days[len(res.Days)-1].Date != dayToday {
			t.Errorf("%d days: got %d, from %s to %s", c.days, len(res.Days), res.Days[0].Date, res.Days[len(res.Days)-1].Date)
		}
	}

	// AC-16. B saves on the same dates, with other values and a start of
	// her own; A's range doesn't change, and B's holds only hers.
	b := newUser(t)
	onboard(t, s, b, "07:00")
	put(b, "2026-11-01", `{"cycle_start":true}`)
	put(b, "2026-10-31", entryBody(reading("3700", "07:00")+`,`+required, codeBleedingStopped))
	put(b, "2026-11-02", entryBody(reading("3700", "07:00")+`,`+required, codeBleedingStopped))
	wantDay(t, getRange(t, s.router, query, s.token(a)), want)

	var res rangeResponse
	if err := json.Unmarshal(getRange(t, s.router, query, s.token(b)).Body.Bytes(), &res); err != nil {
		t.Fatal(err)
	}
	if res.FirstEntry == nil || *res.FirstEntry != "2026-10-31" {
		t.Errorf("B's first entry: %v, want 2026-10-31", res.FirstEntry)
	}
	for _, day := range res.Days {
		has := day.Entry != nil
		if wantHas := day.Date == "2026-10-31" || day.Date == "2026-11-02"; has != wantHas {
			t.Errorf("B's %s: entry %v, want %v", day.Date, has, wantHas)
		}
		if day.IsStart != (day.Date == "2026-11-01") {
			t.Errorf("B's %s: is_start %v", day.Date, day.IsStart)
		}
	}
}

// TestRangeNeedsAnOnboardedAccount: the fixed times come from onboarding's
// row, as for a day, so an account without it is told which screen she
// belongs on.
func TestRangeNeedsAnOnboardedAccount(t *testing.T) {
	s := newOnboardingSetup(t)
	rec := getRange(t, s.router, "?from=2026-11-01&to="+dayToday, s.token(newUser(t)))
	if got := decodeAPIError(t, rec, http.StatusConflict); got.Code != codeNotOnboarded {
		t.Errorf("code = %q, want %q", got.Code, codeNotOnboarded)
	}
}
