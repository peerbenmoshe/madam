package api

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5/pgtype"

	"github.com/peerbenmoshe/madam/backend/internal/fam"
)

// GET /api/cycles (docs/tech-stack.md §3): every cycle with a known start,
// the days before the first one (fam-rules §5.4), and the statistics (§8).

// getCycles sends GET /api/cycles, signed in as token unless it is "".
func getCycles(t *testing.T, router http.Handler, token string) *httptest.ResponseRecorder {
	t.Helper()
	return sendDay(t, router, http.MethodGet, "/api/cycles", token, "", nil)
}

// TestCyclesFor is the answer for fam-rules §12.3's setups, built from
// stored facts without a database. The starts are 1 Jan, 29 Jan and
// 26 Feb 2026.
func TestCyclesFor(t *testing.T) {
	d := func(s string) fam.Date { return mustFamDate(t, s) }
	starts := []fam.Date{d("2026-01-01"), d("2026-01-29"), d("2026-02-26")}
	const three = `[
		{"number":1,"start":"2026-01-01","end":"2026-01-28","length":28},
		{"number":2,"start":"2026-01-29","end":"2026-02-25","length":28},
		{"number":3,"start":"2026-02-26","end":null,"length":null}],
		"stats":{"count":2,"average_tenths":280,"shortest":28,"longest":28,"latest":28}`

	tests := []struct {
		id    string
		facts fam.CycleFacts
		want  string
	}{
		{"C5–C7: no entry before the first start", fam.CycleFacts{Starts: starts, FirstEntry: d("2026-01-03"), HasEntries: true},
			`{"before":null,"cycles":` + three + `}`},
		{"C18a: before a known start", fam.CycleFacts{Starts: starts, FirstEntry: d("2025-12-10"), HasEntries: true},
			`{"before":{"kind":"outside","from":"2025-12-10","to":"2025-12-31"},"cycles":` + three + `}`},
		{"C18b: the unknown-start cycle", fam.CycleFacts{Starts: starts, StartUnknown: true, FirstEntry: d("2025-12-10"), HasEntries: true},
			`{"before":{"kind":"unknown","from":"2025-12-10","to":"2025-12-31"},"cycles":` + three + `}`},
		{"C18d: no start yet", fam.CycleFacts{StartUnknown: true, FirstEntry: d("2025-12-10"), HasEntries: true},
			`{"before":{"kind":"unknown","from":"2025-12-10","to":null},"cycles":[],"stats":null}`},
		{"C18e: the only start was deleted", fam.CycleFacts{FirstEntry: d("2025-12-10"), HasEntries: true},
			`{"before":{"kind":"outside","from":"2025-12-10","to":null},"cycles":[],"stats":null}`},
		{"nothing at all", fam.CycleFacts{StartUnknown: true},
			`{"before":null,"cycles":[],"stats":null}`},
		// Every vector of fam-rules §12.6 has its latest cycle as its
		// shortest, so this one doesn't: each statistic in its own field.
		{"each statistic in its own field", fam.CycleFacts{Starts: []fam.Date{d("2026-01-01"), d("2026-01-31"), d("2026-02-27"), d("2026-03-27")}},
			`{"before":null,"cycles":[
			{"number":1,"start":"2026-01-01","end":"2026-01-30","length":30},
			{"number":2,"start":"2026-01-31","end":"2026-02-26","length":27},
			{"number":3,"start":"2026-02-27","end":"2026-03-26","length":28},
			{"number":4,"start":"2026-03-27","end":null,"length":null}],
			"stats":{"count":3,"average_tenths":283,"shortest":27,"longest":30,"latest":28}}`},
		{"only the current cycle: no statistics", fam.CycleFacts{Starts: starts[2:]},
			`{"before":null,"cycles":[{"number":1,"start":"2026-02-26","end":null,"length":null}],"stats":null}`},
		{"the starts in any order", fam.CycleFacts{Starts: []fam.Date{starts[2], starts[0], starts[1]}},
			`{"before":null,"cycles":` + three + `}`},
	}
	for _, tc := range tests {
		t.Run(tc.id, func(t *testing.T) {
			res, err := cyclesFor(tc.facts)
			if err != nil {
				t.Fatalf("cyclesFor: %v", err)
			}
			got, err := json.Marshal(res)
			if err != nil {
				t.Fatal(err)
			}
			sameJSON(t, got, tc.want)
		})
	}

	t.Run("a start stored twice is an error, not an answer", func(t *testing.T) {
		if _, err := cyclesFor(fam.CycleFacts{Starts: []fam.Date{starts[0], starts[0]}}); err == nil {
			t.Error("cyclesFor accepted a duplicate start")
		}
	})
}

func TestCyclesNeedAToken(t *testing.T) {
	router := newRouter(fakeDB{}, untouchedStore{t}, noAuth, noHook, liveIdentities, testConfig, fakeFrontend, fixedClock)
	if got := decodeAPIError(t, getCycles(t, router, ""), http.StatusUnauthorized); got.Code != codeUnauthorized {
		t.Errorf("code = %q, want %q", got.Code, codeUnauthorized)
	}
}

func TestCyclesHideDatabaseErrors(t *testing.T) {
	router := newRouter(fakeDB{}, failingStore{}, stubAuthenticator{id: stubUserID}, noHook, liveIdentities, testConfig, fakeFrontend, fixedClock)
	rec := getCycles(t, router, "")
	if got := decodeAPIError(t, rec, http.StatusInternalServerError); got.Code != codeInternal {
		t.Errorf("code = %q, want %q", got.Code, codeInternal)
	}
	if body := rec.Body.String(); strings.Contains(body, "secret-host") || strings.Contains(body, "refused") {
		t.Errorf("the response leaks the database error: %q", body)
	}
}

// A handler mounted without RequireUser must fail, never guess a user.
func TestCyclesWithoutRequireUser(t *testing.T) {
	rec := httptest.NewRecorder()
	handleGetCycles(untouchedStore{t})(rec, httptest.NewRequest(http.MethodGet, "/api/cycles", nil))
	if got := decodeAPIError(t, rec, http.StatusInternalServerError); got.Code != codeInternal {
		t.Errorf("code = %q, want %q", got.Code, codeInternal)
	}
}

// --- against the database, as madam_app ---

// cyclesQueries is everything GET /api/cycles may send: the setting Row
// Level Security reads, then three.
var cyclesQueries = []string{"SetUserID", "GetUser", "ListCycleStarts", "GetFirstEntryDate"}

// TestCyclesSaveAndRead saves days through PUT and reads the list back:
// AC-12's "unknown" through the API, AC-8's renumbering, the number of
// queries, and AC-16.
func TestCyclesSaveAndRead(t *testing.T) {
	log := &queryNames{}
	s := newSetupWith(t, testStoreTraced(t, log))
	put := func(id pgtype.UUID, date, body string) {
		t.Helper()
		if rec := sendDay(t, s.router, http.MethodPut, "/api/days/"+date, s.token(id), body, nil); rec.Code != http.StatusOK {
			t.Fatalf("PUT %s: %d %s", date, rec.Code, rec.Body.String())
		}
	}
	entry := entryBody(level("none"), codeNoTemperature, codeBleedingStopped)

	a := newUser(t)
	onboard(t, s, a, "07:00") // "I don't know"
	wantDay(t, getCycles(t, s.router, s.token(a)), `{"before":null,"cycles":[],"stats":null}`)

	put(a, "2026-09-20", entry)
	wantDay(t, getCycles(t, s.router, s.token(a)), `{"before":{"kind":"unknown","from":"2026-09-20","to":null},"cycles":[],"stats":null}`)

	put(a, "2026-11-01", `{"cycle_start":true}`)
	wantDay(t, getCycles(t, s.router, s.token(a)), `{"before":{"kind":"unknown","from":"2026-09-20","to":"2026-10-31"},
		"cycles":[{"number":1,"start":"2026-11-01","end":null,"length":null}],"stats":null}`)

	// AC-8: an earlier start renumbers the one after it.
	put(a, "2026-10-04", `{"cycle_start":true}`)
	const want = `{"before":{"kind":"unknown","from":"2026-09-20","to":"2026-10-03"},"cycles":[
		{"number":1,"start":"2026-10-04","end":"2026-10-31","length":28},
		{"number":2,"start":"2026-11-01","end":null,"length":null}],
		"stats":{"count":1,"average_tenths":280,"shortest":28,"longest":28,"latest":28}}`
	log.take()
	before := getCycles(t, s.router, s.token(a))
	wantDay(t, before, want)
	if got := log.take(); !slices.Equal(got, cyclesQueries) {
		t.Errorf("queries: %v, want %v", got, cyclesQueries)
	}

	// AC-16. B's entry is earlier than A's first and B's start is in
	// between A's, so either one leaking would change A's answer, its
	// statistics included: 15 Oct would cut A's 28-day cycle in two.
	b := newUser(t)
	rec := postOnboarding(t, s.router, "/api/onboarding", s.token(b),
		`{"cycle_start_unknown":false,"cycle_start_date":"2026-10-15","measurement_time":"07:00"}`, nil)
	wantOnboarded(t, rec, b)
	put(b, "2026-09-01", entry)
	after := getCycles(t, s.router, s.token(a))
	if after.Body.String() != before.Body.String() {
		t.Errorf("B's rows changed A's answer:\nbefore %s\n after %s", before.Body.String(), after.Body.String())
	}
	// And B's holds only hers: a known start, so "outside" before it.
	wantDay(t, getCycles(t, s.router, s.token(b)), `{"before":{"kind":"outside","from":"2026-09-01","to":"2026-10-14"},
		"cycles":[{"number":1,"start":"2026-10-15","end":null,"length":null}],"stats":null}`)
}

// TestCyclesStatsAfterAnEarlierStart is AC-8's statistics through the API:
// fam-rules §12.6's A9, the starts saved through onboarding and PUT.
func TestCyclesStatsAfterAnEarlierStart(t *testing.T) {
	s := newOnboardingSetup(t)
	a := newUser(t)
	rec := postOnboarding(t, s.router, "/api/onboarding", s.token(a),
		`{"cycle_start_unknown":false,"cycle_start_date":"2026-03-01","measurement_time":"07:00"}`, nil)
	wantOnboarded(t, rec, a)
	for _, date := range []string{"2026-04-01", "2026-05-01"} {
		if rec := sendDay(t, s.router, http.MethodPut, "/api/days/"+date, s.token(a), `{"cycle_start":true}`, nil); rec.Code != http.StatusOK {
			t.Fatalf("PUT %s: %d %s", date, rec.Code, rec.Body.String())
		}
	}
	stats := func() string {
		t.Helper()
		rec := getCycles(t, s.router, s.token(a))
		var res struct {
			Stats json.RawMessage `json:"stats"`
		}
		if rec.Code != http.StatusOK || json.Unmarshal(rec.Body.Bytes(), &res) != nil {
			t.Fatalf("GET /api/cycles: %d %s", rec.Code, rec.Body.String())
		}
		return string(res.Stats)
	}
	const a9a = `{"count":2,"average_tenths":305,"shortest":30,"longest":31,"latest":30}`
	if got := stats(); got != a9a {
		t.Errorf("A9a: stats = %s, want %s", got, a9a)
	}

	if rec := sendDay(t, s.router, http.MethodPut, "/api/days/2026-04-20", s.token(a), `{"cycle_start":true}`, nil); rec.Code != http.StatusOK {
		t.Fatalf("PUT 2026-04-20: %d %s", rec.Code, rec.Body.String())
	}
	const a9b = `{"count":3,"average_tenths":203,"shortest":11,"longest":31,"latest":11}`
	if got := stats(); got != a9b {
		t.Errorf("A9b: stats = %s, want %s", got, a9b)
	}
}

func TestCyclesNeedAnOnboardedAccount(t *testing.T) {
	s := newOnboardingSetup(t)
	if got := decodeAPIError(t, getCycles(t, s.router, s.token(newUser(t))), http.StatusConflict); got.Code != codeNotOnboarded {
		t.Errorf("code = %q, want %q", got.Code, codeNotOnboarded)
	}
}
