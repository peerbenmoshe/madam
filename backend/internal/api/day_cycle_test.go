package api

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"

	"github.com/jackc/pgx/v5/pgtype"

	"github.com/peerbenmoshe/madam/backend/internal/db"
	"github.com/peerbenmoshe/madam/backend/internal/fam"
)

// TestCycleFor is the day's "cycle" for fam-rules §12.3's and §12.4's
// vectors, asked of the builder without a database. The starts are §12.3's:
// 1 Jan, 29 Jan and 26 Feb 2026. S2 (spotting never suggests) has no row:
// suggest_if_bleeding is only ever about bleeding, and showing nothing for
// Spotting is the page's half, checked in the browser.
func TestCycleFor(t *testing.T) {
	d := func(s string) fam.Date { return mustFamDate(t, s) }
	starts := []fam.Date{d("2026-01-01"), d("2026-01-29"), d("2026-02-26")}
	known := fam.CycleFacts{Starts: starts}
	unknown := fam.CycleFacts{Starts: starts, StartUnknown: true, FirstEntry: d("2025-12-10"), HasEntries: true}
	noStarts := fam.CycleFacts{StartUnknown: true, FirstEntry: d("2025-12-10"), HasEntries: true}
	one := func(date string, level fam.BleedingLevel) []fam.DayBleeding {
		return []fam.DayBleeding{{Date: d(date), Level: level}}
	}

	tests := []struct {
		id      string
		facts   fam.CycleFacts
		date    string
		earlier []fam.DayBleeding
		want    string
	}{
		{"C2, C15", known, "2026-01-15", nil,
			`{"day":{"kind":"in_cycle","number":1,"day":15},"is_start":false,"start_number":2,"suggest_if_bleeding":true}`},
		// A start: its own number, and no suggestion (S4's condition).
		{"C4, C15c", known, "2026-01-29", nil,
			`{"day":{"kind":"in_cycle","number":2,"day":1},"is_start":true,"start_number":2,"suggest_if_bleeding":false}`},
		{"C8, C15b", known, "2025-12-20", nil,
			`{"day":{"kind":"outside"},"is_start":false,"start_number":1,"suggest_if_bleeding":true}`},
		{"C9", known, "2026-04-11", nil,
			`{"day":{"kind":"in_cycle","number":3,"day":45},"is_start":false,"start_number":4,"suggest_if_bleeding":true}`},
		{"C11", unknown, "2025-12-20", nil,
			`{"day":{"kind":"unknown"},"is_start":false,"start_number":1,"suggest_if_bleeding":true}`},
		{"C12", unknown, "2025-12-05", nil,
			`{"day":{"kind":"outside"},"is_start":false,"start_number":1,"suggest_if_bleeding":true}`},
		{"C14, AC-12", noStarts, "2026-01-15", nil,
			`{"day":{"kind":"unknown"},"is_start":false,"start_number":1,"suggest_if_bleeding":true}`},

		{"S1 (AC-5)", known, "2026-03-02", one("2026-03-01", fam.NoBleeding),
			`{"day":{"kind":"in_cycle","number":3,"day":5},"is_start":false,"start_number":4,"suggest_if_bleeding":true}`},
		{"S3 (AC-6)", known, "2026-03-03", one("2026-03-01", fam.Bleeding),
			`{"day":{"kind":"in_cycle","number":3,"day":6},"is_start":false,"start_number":4,"suggest_if_bleeding":false}`},
		{"S4", known, "2026-02-26", one("2026-02-25", fam.NoBleeding),
			`{"day":{"kind":"in_cycle","number":3,"day":1},"is_start":true,"start_number":3,"suggest_if_bleeding":false}`},
		{"S5", known, "2026-03-02", nil,
			`{"day":{"kind":"in_cycle","number":3,"day":5},"is_start":false,"start_number":4,"suggest_if_bleeding":true}`},
	}
	for _, tc := range tests {
		t.Run(tc.id, func(t *testing.T) {
			got, err := cycleFor(d(tc.date), tc.facts, tc.earlier)
			if err != nil {
				t.Fatalf("cycleFor: %v", err)
			}
			body, err := json.Marshal(got)
			if err != nil {
				t.Fatalf("Marshal: %v", err)
			}
			if string(body) != tc.want {
				t.Errorf("cycle for %s\n got %s\nwant %s", tc.date, body, tc.want)
			}
		})
	}

	t.Run("a start stored twice is an error, not an answer", func(t *testing.T) {
		twice := fam.CycleFacts{Starts: []fam.Date{d("2026-01-01"), d("2026-01-01")}}
		if _, err := cycleFor(d("2026-01-15"), twice, nil); !errors.Is(err, fam.ErrDuplicateDate) {
			t.Errorf("err = %v, want %v", err, fam.ErrDuplicateDate)
		}
	})
}

// wantCycle checks a 200 about a day and that its "cycle" is exactly
// wantJSON.
func wantCycle(t *testing.T, rec *httptest.ResponseRecorder, wantJSON string) {
	t.Helper()
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, body %s; want 200", rec.Code, rec.Body.String())
	}
	var body struct {
		Cycle json.RawMessage `json:"cycle"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("body %q is not JSON: %v", rec.Body.String(), err)
	}
	var got, want any
	if err := json.Unmarshal(body.Cycle, &got); err != nil {
		t.Fatalf("cycle %q is not JSON: %v", body.Cycle, err)
	}
	if err := json.Unmarshal([]byte(wantJSON), &want); err != nil {
		t.Fatalf("the expected JSON is not JSON: %v", err)
	}
	if !reflect.DeepEqual(got, want) {
		t.Errorf("cycle\n got %s\nwant %s", body.Cycle, wantJSON)
	}
}

// TestDayCycle is the day's "cycle" against a real database, through GET
// and PUT: a known start (from onboarding), the suggestion's lookback
// (AC-5, AC-6), and AC-16. The unknown-start cases, AC-12's "?" among
// them, are in TestDaySaveAndRead, whose account answered "I don't know".
func TestDayCycle(t *testing.T) {
	s := newOnboardingSetup(t)
	a, b := newUser(t), newUser(t)
	onboardKnown := func(id pgtype.UUID, start string) {
		t.Helper()
		rec := postOnboarding(t, s.router, "/api/onboarding", s.token(id),
			`{"cycle_start_unknown":false,"cycle_start_date":"`+start+`","measurement_time":"07:00"}`, nil)
		wantOnboarded(t, rec, id)
	}
	get := func(id pgtype.UUID, date string) *httptest.ResponseRecorder {
		t.Helper()
		return sendDay(t, s.router, http.MethodGet, "/api/days/"+date, s.token(id), "", nil)
	}
	put := func(id pgtype.UUID, date, bleeding string) *httptest.ResponseRecorder {
		t.Helper()
		return sendDay(t, s.router, http.MethodPut, "/api/days/"+date, s.token(id),
			entryBody(`"bleeding":"`+bleeding+`","disturbances":[],"symptoms":[]`, codeNoTemperature), nil)
	}

	// B, first: a start on 3 November and a bleeding entry on the 7th. Had
	// either reached A's answers, A's 8 November would be cycle 2, day 6,
	// a start would come before it, and bleeding on the 7th would hold
	// back the suggestion.
	onboardKnown(b, "2026-11-03")
	if rec := put(b, "2026-11-07", "bleeding"); rec.Code != http.StatusOK {
		t.Fatalf("B saves 7 Nov: status %d, body %s", rec.Code, rec.Body.String())
	}
	// A's cycle 1 starts on 1 November.
	onboardKnown(a, "2026-11-01")

	t.Run("a day in a known cycle (AC-16: nothing of B's)", func(t *testing.T) {
		wantCycle(t, get(a, "2026-11-08"),
			`{"day":{"kind":"in_cycle","number":1,"day":8},"is_start":false,"start_number":2,"suggest_if_bleeding":true}`)
	})
	t.Run("the start itself", func(t *testing.T) {
		wantCycle(t, get(a, "2026-11-01"),
			`{"day":{"kind":"in_cycle","number":1,"day":1},"is_start":true,"start_number":1,"suggest_if_bleeding":false}`)
	})
	t.Run("before the first start, on an account that knew it", func(t *testing.T) {
		wantCycle(t, get(a, "2026-10-20"),
			`{"day":{"kind":"outside"},"is_start":false,"start_number":1,"suggest_if_bleeding":true}`)
	})

	// AC-5: the most recent earlier entry is none, so bleeding would
	// suggest. Saving a none first, then a bleeding, never asks "Did
	// bleeding stop?", so this test stays right once that question exists.
	t.Run("AC-5: after an entry with no bleeding", func(t *testing.T) {
		wantCycle(t, put(a, "2026-11-04", "none"),
			`{"day":{"kind":"in_cycle","number":1,"day":4},"is_start":false,"start_number":2,"suggest_if_bleeding":true}`)
		wantCycle(t, get(a, "2026-11-05"),
			`{"day":{"kind":"in_cycle","number":1,"day":5},"is_start":false,"start_number":2,"suggest_if_bleeding":true}`)
	})

	// AC-6: bleeding on the 5th, nothing on the 6th or 7th. The most recent
	// earlier entry, whatever its date, is bleeding: no suggestion on the 8th.
	t.Run("AC-6: a gap mid-period suggests nothing", func(t *testing.T) {
		rec := put(a, "2026-11-05", "bleeding")
		// The day's own entry is not its own history: the 5th still would.
		wantCycle(t, rec,
			`{"day":{"kind":"in_cycle","number":1,"day":5},"is_start":false,"start_number":2,"suggest_if_bleeding":true}`)
		wantCycle(t, get(a, "2026-11-08"),
			`{"day":{"kind":"in_cycle","number":1,"day":8},"is_start":false,"start_number":2,"suggest_if_bleeding":false}`)
	})

	t.Run("B's answers are B's own", func(t *testing.T) {
		wantCycle(t, get(b, "2026-11-08"),
			`{"day":{"kind":"in_cycle","number":1,"day":6},"is_start":false,"start_number":2,"suggest_if_bleeding":false}`)
	})
}

// storedStarts reads id's cycle starts straight from the database, as her,
// in order, written YYYY-MM-DD.
func storedStarts(t *testing.T, store *db.Store, id pgtype.UUID) []string {
	t.Helper()
	var starts []string
	err := store.InUserTx(t.Context(), id, func(q *db.Queries) error {
		rows, err := q.ListCycleStarts(t.Context(), id)
		if err != nil {
			return err
		}
		for _, row := range rows {
			d, err := db.DateFromPg(row)
			if err != nil {
				return err
			}
			starts = append(starts, d.String())
		}
		return nil
	})
	if err != nil {
		t.Fatalf("ListCycleStarts(%s): %v", id, err)
	}
	return starts
}

// level is an entry's three required fields, with that bleeding level.
func level(bleeding string) string {
	return `"bleeding":"` + bleeding + `","disturbances":[],"symptoms":[]`
}

// TestDaySavesACycleStart is the switch's write through PUT: a start on its
// own or with an entry, true and false on any day, a start left as it was
// when cycle_start is left out, and AC-8's renumbering (docs/spec-v1.md
// §12). Her cycle 1 starts on 1 March, from onboarding.
func TestDaySavesACycleStart(t *testing.T) {
	s := newOnboardingSetup(t)
	a := newUser(t)
	rec := postOnboarding(t, s.router, "/api/onboarding", s.token(a),
		`{"cycle_start_unknown":false,"cycle_start_date":"2026-03-01","measurement_time":"07:00"}`, nil)
	wantOnboarded(t, rec, a)

	put := func(date, body string) *httptest.ResponseRecorder {
		t.Helper()
		return sendDay(t, s.router, http.MethodPut, "/api/days/"+date, s.token(a), body, nil)
	}
	get := func(date string) *httptest.ResponseRecorder {
		t.Helper()
		return sendDay(t, s.router, http.MethodGet, "/api/days/"+date, s.token(a), "", nil)
	}
	wantStarts := func(t *testing.T, want ...string) {
		t.Helper()
		if got := storedStarts(t, s.store, a); !reflect.DeepEqual(got, want) {
			t.Errorf("starts = %v, want %v", got, want)
		}
	}

	t.Run("a start on its own, on a day without an entry: nothing asked, no entry made", func(t *testing.T) {
		wantDay(t, put("2026-03-29", `{"cycle_start":true}`),
			`{"date":"2026-03-29","fixed_time":"07:00","unit":"celsius","entry":null,"cycle":{"day":{"kind":"in_cycle","number":2,"day":1},"is_start":true,"start_number":2,"suggest_if_bleeding":false}}`)
		wantStarts(t, "2026-03-01", "2026-03-29")
		if row, found := storedEntry(t, s.store, a, "2026-03-29"); found {
			t.Errorf("an entry was stored: %+v", row)
		}
	})
	t.Run("the same again: not an error, and still one start", func(t *testing.T) {
		wantCycle(t, put("2026-03-29", `{"cycle_start":true}`),
			`{"day":{"kind":"in_cycle","number":2,"day":1},"is_start":true,"start_number":2,"suggest_if_bleeding":false}`)
		wantStarts(t, "2026-03-01", "2026-03-29")
	})

	// AC-8: a start added before an existing one renumbers what follows.
	t.Run("AC-8: a start on 20 April renumbers the days after it", func(t *testing.T) {
		wantCycle(t, put("2026-05-01", `{"cycle_start":true}`),
			`{"day":{"kind":"in_cycle","number":3,"day":1},"is_start":true,"start_number":3,"suggest_if_bleeding":false}`)
		wantCycle(t, get("2026-04-25"),
			`{"day":{"kind":"in_cycle","number":2,"day":28},"is_start":false,"start_number":3,"suggest_if_bleeding":true}`)
		wantCycle(t, get("2026-05-02"),
			`{"day":{"kind":"in_cycle","number":3,"day":2},"is_start":false,"start_number":4,"suggest_if_bleeding":true}`)

		wantCycle(t, put("2026-04-20", `{"cycle_start":true}`),
			`{"day":{"kind":"in_cycle","number":3,"day":1},"is_start":true,"start_number":3,"suggest_if_bleeding":false}`)
		wantCycle(t, get("2026-04-25"),
			`{"day":{"kind":"in_cycle","number":3,"day":6},"is_start":false,"start_number":4,"suggest_if_bleeding":true}`)
		wantCycle(t, get("2026-05-02"),
			`{"day":{"kind":"in_cycle","number":4,"day":2},"is_start":false,"start_number":5,"suggest_if_bleeding":true}`)
		wantStarts(t, "2026-03-01", "2026-03-29", "2026-04-20", "2026-05-01")
	})

	bleedingEntry := strings.Replace(emptyEntryAnswered, `"bleeding":"none"`, `"bleeding":"bleeding"`, 1)
	t.Run("an entry and a start, saved together", func(t *testing.T) {
		wantDay(t, put("2026-06-10", `{"entry":{`+level("bleeding")+`},"cycle_start":true,"confirmed":["no_temperature"]}`),
			`{"date":"2026-06-10","fixed_time":"07:00","unit":"celsius","entry":`+bleedingEntry+`,"cycle":{"day":{"kind":"in_cycle","number":5,"day":1},"is_start":true,"start_number":5,"suggest_if_bleeding":false}}`)
		wantStarts(t, "2026-03-01", "2026-03-29", "2026-04-20", "2026-05-01", "2026-06-10")
	})
	t.Run("an entry saved without cycle_start leaves the start as it was", func(t *testing.T) {
		wantCycle(t, put("2026-06-10", entryBody(level("bleeding")+`,"notes":"heavy"`, codeNoTemperature)),
			`{"day":{"kind":"in_cycle","number":5,"day":1},"is_start":true,"start_number":5,"suggest_if_bleeding":false}`)
		wantStarts(t, "2026-03-01", "2026-03-29", "2026-04-20", "2026-05-01", "2026-06-10")
	})
	t.Run("false removes the start, and the entry stays, in the answer too", func(t *testing.T) {
		withNotes := strings.Replace(bleedingEntry, `"notes":null`, `"notes":"heavy"`, 1)
		wantDay(t, put("2026-06-10", `{"cycle_start":false}`),
			`{"date":"2026-06-10","fixed_time":"07:00","unit":"celsius","entry":`+withNotes+`,"cycle":{"day":{"kind":"in_cycle","number":4,"day":41},"is_start":false,"start_number":5,"suggest_if_bleeding":true}}`)
		wantStarts(t, "2026-03-01", "2026-03-29", "2026-04-20", "2026-05-01")
		if _, found := storedEntry(t, s.store, a, "2026-06-10"); !found {
			t.Error("the entry went with the start")
		}
	})
	t.Run("false on a day that isn't a start: not an error", func(t *testing.T) {
		wantDay(t, put("2026-06-11", `{"cycle_start":false}`),
			`{"date":"2026-06-11","fixed_time":"07:00","unit":"celsius","entry":null,"cycle":{"day":{"kind":"in_cycle","number":4,"day":42},"is_start":false,"start_number":5,"suggest_if_bleeding":false}}`)
		wantStarts(t, "2026-03-01", "2026-03-29", "2026-04-20", "2026-05-01")
	})

	// "Did bleeding stop?" comes before either write: the 10th is bleeding,
	// so a none on the 12th asks, and neither the entry nor the start is
	// stored until she answers.
	t.Run("a question writes neither table", func(t *testing.T) {
		body := `{"entry":{` + level("none") + `},"cycle_start":true,"confirmed":["no_temperature"]}`
		rec := put("2026-06-12", body)
		if got := decodeAPIError(t, rec, http.StatusConflict); got.Code != codeBleedingStopped || got.Field != fieldBleeding {
			t.Errorf("got code %q field %q, want %q about bleeding", got.Code, got.Field, codeBleedingStopped)
		}
		if _, found := storedEntry(t, s.store, a, "2026-06-12"); found {
			t.Error("the entry was stored before she answered")
		}
		wantStarts(t, "2026-03-01", "2026-03-29", "2026-04-20", "2026-05-01")

		rec = put("2026-06-12", `{"entry":{`+level("none")+`},"cycle_start":true,"confirmed":["no_temperature","bleeding_stopped"]}`)
		wantCycle(t, rec,
			`{"day":{"kind":"in_cycle","number":5,"day":1},"is_start":true,"start_number":5,"suggest_if_bleeding":false}`)
		wantStarts(t, "2026-03-01", "2026-03-29", "2026-04-20", "2026-05-01", "2026-06-12")
	})
}

// TestDayBleedingStopped is "Did bleeding stop?" through PUT: fam-rules
// §12.5's B1–B6 and AC-7 (docs/spec-v1.md §12). The lookback is the whole
// account's, so each vector has an account of its own.
func TestDayBleedingStopped(t *testing.T) {
	s := newOnboardingSetup(t)
	put := func(id pgtype.UUID, date, body string) *httptest.ResponseRecorder {
		t.Helper()
		return sendDay(t, s.router, http.MethodPut, "/api/days/"+date, s.token(id), body, nil)
	}
	// account onboards a new user and saves her earlier entries, each
	// "date:level", in that order, answering yes to whatever is asked.
	account := func(t *testing.T, earlier ...string) pgtype.UUID {
		t.Helper()
		id := newUser(t)
		onboard(t, s, id, "07:00")
		for _, e := range earlier {
			date, lvl, _ := strings.Cut(e, ":")
			if rec := put(id, date, entryBody(level(lvl), codeNoTemperature, codeBleedingStopped)); rec.Code != http.StatusOK {
				t.Fatalf("saving %s: status %d, body %s", e, rec.Code, rec.Body.String())
			}
		}
		return id
	}
	asks := func(t *testing.T, rec *httptest.ResponseRecorder) {
		t.Helper()
		if got := decodeAPIError(t, rec, http.StatusConflict); got.Code != codeBleedingStopped || got.Field != fieldBleeding {
			t.Errorf("got code %q field %q, want %q about bleeding", got.Code, got.Field, codeBleedingStopped)
		}
	}
	saves := func(t *testing.T, rec *httptest.ResponseRecorder) {
		t.Helper()
		if rec.Code != http.StatusOK {
			t.Errorf("status = %d, body %s; want 200", rec.Code, rec.Body.String())
		}
	}

	t.Run("B1, AC-7: none after bleeding asks, and saves after yes", func(t *testing.T) {
		id := account(t, "2026-03-04:bleeding")
		asks(t, put(id, "2026-03-05", entryBody(level("none"), codeNoTemperature)))
		if _, found := storedEntry(t, s.store, id, "2026-03-05"); found {
			t.Error("the entry was stored before she answered")
		}
		// "No" is not sending it again. "Yes, it stopped":
		saves(t, put(id, "2026-03-05", entryBody(level("none"), codeNoTemperature, codeBleedingStopped)))
		if row, found := storedEntry(t, s.store, id, "2026-03-05"); !found || row.Bleeding != db.BleedingLevelNone {
			t.Errorf("stored: found %v, bleeding %q; want none", found, row.Bleeding)
		}
	})
	t.Run("B2: spotting after bleeding asks", func(t *testing.T) {
		id := account(t, "2026-03-04:bleeding")
		asks(t, put(id, "2026-03-05", entryBody(level("spotting"), codeNoTemperature)))
	})
	t.Run("B3: none after none asks nothing, and an answer given anyway is ignored", func(t *testing.T) {
		id := account(t, "2026-03-04:none")
		saves(t, put(id, "2026-03-05", entryBody(level("none"), codeNoTemperature)))
		saves(t, put(id, "2026-03-06", entryBody(level("none"), codeNoTemperature, codeBleedingStopped)))
	})
	t.Run("B4: a missing day is skipped over", func(t *testing.T) {
		id := account(t, "2026-03-03:bleeding")
		asks(t, put(id, "2026-03-05", entryBody(level("none"), codeNoTemperature)))
	})
	t.Run("B5: no earlier entry asks nothing", func(t *testing.T) {
		id := account(t)
		saves(t, put(id, "2026-03-05", entryBody(level("none"), codeNoTemperature)))
	})
	t.Run("B6: no cut-off, four weeks later still asks", func(t *testing.T) {
		id := account(t, "2026-03-03:bleeding")
		asks(t, put(id, "2026-04-01", entryBody(level("none"), codeNoTemperature)))
	})
	// Days filled in out of order: the 6th, saved first, is later than the
	// 5th, so it neither asks nor hides the bleeding on the 4th.
	t.Run("a later entry doesn't hide an earlier bleeding", func(t *testing.T) {
		id := account(t, "2026-03-04:bleeding", "2026-03-06:none")
		asks(t, put(id, "2026-03-05", entryBody(level("none"), codeNoTemperature)))
	})
	t.Run("only earlier entries count: a later bleeding asks nothing", func(t *testing.T) {
		id := account(t, "2026-03-06:bleeding")
		saves(t, put(id, "2026-03-05", entryBody(level("none"), codeNoTemperature)))
	})
	t.Run("bleeding after bleeding asks nothing", func(t *testing.T) {
		id := account(t, "2026-03-04:bleeding")
		saves(t, put(id, "2026-03-05", entryBody(level("bleeding"), codeNoTemperature)))
	})
	t.Run("a start alone asks nothing: the question is about an entry", func(t *testing.T) {
		id := account(t, "2026-03-04:bleeding")
		saves(t, put(id, "2026-03-05", `{"cycle_start":true}`))
		if got := storedStarts(t, s.store, id); !reflect.DeepEqual(got, []string{"2026-03-05"}) {
			t.Errorf("starts = %v, want [2026-03-05]", got)
		}
	})

	// Two questions for one save: the temperature's first, then this one,
	// the answers gathering in confirmed.
	t.Run("34.20 °C, then Did bleeding stop?", func(t *testing.T) {
		id := account(t, "2026-03-04:bleeding")
		rec := put(id, "2026-03-05", entryBody(celsius("3420")))
		if got := decodeAPIError(t, rec, http.StatusConflict); got.Code != codeUnusualTemperature {
			t.Errorf("first: code %q, want %q", got.Code, codeUnusualTemperature)
		}
		asks(t, put(id, "2026-03-05", entryBody(celsius("3420"), codeUnusualTemperature)))
		saves(t, put(id, "2026-03-05", entryBody(celsius("3420"), codeUnusualTemperature, codeBleedingStopped)))
	})
}

// TestDayCycleStartIsolation is AC-16 for the switch and the question
// (docs/spec-v1.md §12): A's cycle_start never adds or removes B's start,
// and A's lookback never sees B's entries.
func TestDayCycleStartIsolation(t *testing.T) {
	s := newOnboardingSetup(t)
	a, b := newUser(t), newUser(t)
	rec := postOnboarding(t, s.router, "/api/onboarding", s.token(b),
		`{"cycle_start_unknown":false,"cycle_start_date":"2026-11-01","measurement_time":"07:00"}`, nil)
	wantOnboarded(t, rec, b)
	if rec := sendDay(t, s.router, http.MethodPut, "/api/days/2026-11-03", s.token(b), entryBody(level("bleeding"), codeNoTemperature), nil); rec.Code != http.StatusOK {
		t.Fatalf("B saves 3 Nov: status %d, body %s", rec.Code, rec.Body.String())
	}
	onboard(t, s, a, "07:00")
	put := func(date, body string) *httptest.ResponseRecorder {
		t.Helper()
		return sendDay(t, s.router, http.MethodPut, "/api/days/"+date, s.token(a), body, nil)
	}
	wantStarts := func(t *testing.T, id pgtype.UUID, want ...string) {
		t.Helper()
		if got := storedStarts(t, s.store, id); !reflect.DeepEqual(got, want) {
			t.Errorf("starts = %v, want %v", got, want)
		}
	}

	t.Run("A removes the start on B's start date: B's stays", func(t *testing.T) {
		if rec := put("2026-11-01", `{"cycle_start":false}`); rec.Code != http.StatusOK {
			t.Fatalf("status %d, body %s", rec.Code, rec.Body.String())
		}
		wantStarts(t, b, "2026-11-01")
		wantStarts(t, a)
	})
	t.Run("A adds a start on the same date: her own, and B's unchanged", func(t *testing.T) {
		if rec := put("2026-11-01", `{"cycle_start":true}`); rec.Code != http.StatusOK {
			t.Fatalf("status %d, body %s", rec.Code, rec.Body.String())
		}
		wantStarts(t, a, "2026-11-01")
		wantStarts(t, b, "2026-11-01")
	})
	t.Run("…and removes it again: only hers goes", func(t *testing.T) {
		if rec := put("2026-11-01", `{"cycle_start":false}`); rec.Code != http.StatusOK {
			t.Fatalf("status %d, body %s", rec.Code, rec.Body.String())
		}
		wantStarts(t, a)
		wantStarts(t, b, "2026-11-01")
	})
	t.Run("B's bleeding on the 3rd is not A's most recent earlier entry", func(t *testing.T) {
		if rec := put("2026-11-04", entryBody(level("none"), codeNoTemperature)); rec.Code != http.StatusOK {
			t.Errorf("status %d, body %s; want 200, with no question", rec.Code, rec.Body.String())
		}
	})
}
