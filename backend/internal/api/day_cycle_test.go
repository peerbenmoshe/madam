package api

import (
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"

	"github.com/jackc/pgx/v5/pgtype"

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
