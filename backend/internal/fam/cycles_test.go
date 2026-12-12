package fam

import (
	"errors"
	"testing"
)

// cycles builds a Cycles for test tables, failing the test on an error.
func cycles(t *testing.T, f CycleFacts) Cycles {
	t.Helper()
	c, err := NewCycles(f)
	if err != nil {
		t.Fatalf("NewCycles: unexpected error %v", err)
	}
	return c
}

// TestCycles is fam-rules §12.3. Cycle starts 1 Jan, 29 Jan and 26 Feb 2026;
// 20 Dec is in 2025, the year before.
func TestCycles(t *testing.T) {
	starts := []Date{date(t, "2026-01-01"), date(t, "2026-01-29"), date(t, "2026-02-26")}
	known := CycleFacts{Starts: starts}
	// C11–C13: the same starts, but onboarding answered "I don't know" and
	// her first entry is 10 Dec 2025.
	unknown := CycleFacts{Starts: starts, StartUnknown: true, FirstEntry: date(t, "2025-12-10"), HasEntries: true}
	// C14: "I don't know", and no cycle start yet.
	noStarts := CycleFacts{StartUnknown: true, FirstEntry: date(t, "2025-12-10"), HasEntries: true}

	days := []struct {
		id    string
		facts CycleFacts
		date  string
		want  CycleDay
	}{
		{"C1", known, "2026-01-01", CycleDay{InCycle, 1, 1}},
		{"C2", known, "2026-01-15", CycleDay{InCycle, 15, 1}},
		{"C3", known, "2026-01-28", CycleDay{InCycle, 28, 1}},
		{"C4", known, "2026-01-29", CycleDay{InCycle, 1, 2}},
		{"C8", known, "2025-12-20", CycleDay{Kind: Outside}},     // blank, no cycle
		{"C9", known, "2026-04-11", CycleDay{InCycle, 45, 3}},    // day 45, not an error
		{"C11", unknown, "2025-12-20", CycleDay{Kind: Unknown}},  // "?"
		{"C12", unknown, "2025-12-05", CycleDay{Kind: Outside}},  // before her first entry
		{"C14", noStarts, "2026-01-15", CycleDay{Kind: Unknown}}, // AC-12
	}
	for _, tc := range days {
		t.Run(tc.id, func(t *testing.T) {
			if got := cycles(t, tc.facts).DayOf(date(t, tc.date)); got != tc.want {
				t.Errorf("DayOf(%s) = %+v, want %+v", tc.date, got, tc.want)
			}
		})
	}

	t.Run("C5", func(t *testing.T) {
		all := cycles(t, known).All()
		if len(all) != 3 {
			t.Fatalf("All() has %d cycles, want 3", len(all))
		}
		if all[0].Length != 28 || all[0].Ongoing {
			t.Errorf("cycle starting 1 Jan = %+v, want length 28, completed", all[0])
		}
	})

	t.Run("C6", func(t *testing.T) {
		all := cycles(t, known).All()
		if len(all) != 3 {
			t.Fatalf("All() has %d cycles, want 3", len(all))
		}
		if last := all[2]; last.Start != date(t, "2026-02-26") || !last.Ongoing || last.Length != 0 {
			t.Errorf("cycle starting 26 Feb = %+v, want ongoing with no length", last)
		}
	})

	t.Run("C7", func(t *testing.T) {
		all := cycles(t, known).All()
		if len(all) != 3 {
			t.Fatalf("All() has %d cycles, want 3", len(all))
		}
		if all[2].Number != 3 {
			t.Errorf("cycle starting 26 Feb has number %d, want 3", all[2].Number)
		}
	})

	// C10 (AC-8): inserting a start at 20 Dec renumbers everything. The
	// starts are given out of order on purpose: order mustn't matter.
	t.Run("C10", func(t *testing.T) {
		c := cycles(t, CycleFacts{Starts: append([]Date{date(t, "2025-12-20")}, starts...)})
		want := []Cycle{
			{1, date(t, "2025-12-20"), 12, false},
			{2, date(t, "2026-01-01"), 28, false},
			{3, date(t, "2026-01-29"), 28, false},
			{4, date(t, "2026-02-26"), 0, true},
		}
		all := c.All()
		if len(all) != len(want) {
			t.Fatalf("All() = %+v, want %+v", all, want)
		}
		for i := range want {
			if all[i] != want[i] {
				t.Errorf("cycle %d = %+v, want %+v", i+1, all[i], want[i])
			}
		}
		if got, want := c.DayOf(date(t, "2025-12-20")), (CycleDay{InCycle, 1, 1}); got != want {
			t.Errorf("DayOf(20 Dec) = %+v, want %+v", got, want)
		}
		if got, want := c.DayOf(date(t, "2026-01-15")), (CycleDay{InCycle, 15, 2}); got != want {
			t.Errorf("DayOf(15 Jan) = %+v, want %+v", got, want)
		}
	})

	t.Run("C13", func(t *testing.T) {
		c := cycles(t, unknown)
		all := c.All()
		if len(all) != 3 || all[0].Number != 1 || all[0].Start != date(t, "2026-01-01") {
			t.Errorf("All() = %+v, want 3 cycles, the first numbered 1 starting 1 Jan", all)
		}
		if got := c.DayOf(date(t, "2026-01-01")).Number; got != 1 {
			t.Errorf("DayOf(1 Jan).Number = %d, want 1", got)
		}
	})

	// C15: start_number (fam-rules §5.1), the number a cycle starting on a
	// date has, or would have, with the known starts.
	numbers := []struct {
		id   string
		date string
		want int
	}{
		{"C15a", "2026-02-10", 3},
		{"C15b", "2025-12-20", 1}, // before every start
		{"C15c", "2026-01-29", 2}, // already a start: its own number
		{"C15d", "2026-03-01", 4}, // after every start
	}
	for _, tc := range numbers {
		t.Run(tc.id, func(t *testing.T) {
			if got := cycles(t, known).StartNumber(date(t, tc.date)); got != tc.want {
				t.Errorf("StartNumber(%s) = %d, want %d", tc.date, got, tc.want)
			}
		})
	}

	// C16 and C17 start from C11's setup ("I don't know", first entry
	// 10 Dec 2025) and mark one more start: C16 inside the unknown-start
	// cycle, C17 before her first entry (fam-rules §5.2).
	marked := func(start string) CycleFacts {
		f := unknown
		f.Starts = append([]Date{date(t, start)}, starts...)
		return f
	}
	inside, before := marked("2025-12-20"), marked("2025-12-01")
	marks := []struct {
		id    string
		facts CycleFacts
		date  string
		want  CycleDay
	}{
		{"C16a", inside, "2025-12-15", CycleDay{Kind: Unknown}}, // "?" until 19 Dec
		{"C16b", inside, "2025-12-20", CycleDay{InCycle, 1, 1}},
		{"C16c", inside, "2025-12-25", CycleDay{InCycle, 6, 1}},
		{"C16d", inside, "2026-01-01", CycleDay{InCycle, 1, 2}}, // renumbered
		{"C17a", before, "2025-12-10", CycleDay{InCycle, 10, 1}},
		{"C17b", before, "2025-11-30", CycleDay{Kind: Outside}}, // blank
		{"C17c", before, "2026-01-01", CycleDay{InCycle, 1, 2}}, // renumbered
	}
	for _, tc := range marks {
		t.Run(tc.id, func(t *testing.T) {
			if got := cycles(t, tc.facts).DayOf(date(t, tc.date)); got != tc.want {
				t.Errorf("DayOf(%s) = %+v, want %+v", tc.date, got, tc.want)
			}
		})
	}
}

// TestBefore is fam-rules §12.3's C18: the days before the first start, as
// one stretch (§5.4). Each case also asks DayOf about the stretch's edges,
// because §5.4 is a way to look at DayOf's answers, not a second rule.
func TestBefore(t *testing.T) {
	starts := []Date{date(t, "2026-01-01"), date(t, "2026-01-29"), date(t, "2026-02-26")}
	first := date(t, "2025-12-10")
	with := func(extra string) []Date { return append([]Date{date(t, extra)}, starts...) }
	closed := func(kind DayKind, to string) *Before {
		return &Before{Kind: kind, From: first, To: date(t, to)}
	}
	open := func(kind DayKind) *Before { return &Before{Kind: kind, From: first, Open: true} }

	cases := []struct {
		id    string
		facts CycleFacts
		want  *Before // nil: there is none
	}{
		{"C18a", CycleFacts{Starts: starts, FirstEntry: first, HasEntries: true}, closed(Outside, "2025-12-31")},
		{"C18b", CycleFacts{Starts: starts, StartUnknown: true, FirstEntry: first, HasEntries: true}, closed(Unknown, "2025-12-31")},
		{"C18c", CycleFacts{Starts: starts, StartUnknown: true, FirstEntry: starts[0], HasEntries: true}, nil},
		{"C18d", CycleFacts{StartUnknown: true, FirstEntry: first, HasEntries: true}, open(Unknown)},
		{"C18e", CycleFacts{FirstEntry: first, HasEntries: true}, open(Outside)},
		{"C18f, known start", CycleFacts{Starts: starts}, nil},
		{"C18f, unknown start", CycleFacts{Starts: starts, StartUnknown: true}, nil},
		{"C18f, no starts", CycleFacts{StartUnknown: true}, nil},
		{"C18g", CycleFacts{Starts: with("2025-12-20"), StartUnknown: true, FirstEntry: first, HasEntries: true}, closed(Unknown, "2025-12-19")},
		{"C18h", CycleFacts{Starts: with("2025-12-01"), StartUnknown: true, FirstEntry: first, HasEntries: true}, nil},
	}
	for _, tc := range cases {
		t.Run(tc.id, func(t *testing.T) {
			c := cycles(t, tc.facts)
			got, ok := c.Before()
			if ok != (tc.want != nil) {
				t.Fatalf("Before() = %+v, %v; want %+v", got, ok, tc.want)
			}
			if tc.want == nil {
				if got != (Before{}) {
					t.Errorf("Before() = %+v with ok false, want the zero value", got)
				}
				return
			}
			if got != *tc.want {
				t.Fatalf("Before() = %+v, want %+v", got, *tc.want)
			}
			if day := c.DayOf(got.From); day != (CycleDay{Kind: got.Kind}) {
				t.Errorf("DayOf(its first day) = %+v, want kind %v", day, got.Kind)
			}
			if got.Open {
				return
			}
			if day := c.DayOf(got.To); day != (CycleDay{Kind: got.Kind}) {
				t.Errorf("DayOf(its last day) = %+v, want kind %v", day, got.Kind)
			}
			if day := c.DayOf(got.To.AddDays(1)); day != (CycleDay{InCycle, 1, 1}) {
				t.Errorf("DayOf(the day after it) = %+v, want day 1 of cycle 1", day)
			}
		})
	}
}

// TestCyclesInputs checks what NewCycles accepts and refuses, and IsStart.
func TestCyclesInputs(t *testing.T) {
	t.Run("a duplicate start is refused", func(t *testing.T) {
		d := date(t, "2026-01-01")
		if _, err := NewCycles(CycleFacts{Starts: []Date{d, d}}); !errors.Is(err, ErrDuplicateDate) {
			t.Errorf("error = %v, want %v", err, ErrDuplicateDate)
		}
	})

	t.Run("the caller's slice is not reordered", func(t *testing.T) {
		in := []Date{date(t, "2026-02-26"), date(t, "2026-01-01")}
		cycles(t, CycleFacts{Starts: in})
		if in[0] != date(t, "2026-02-26") {
			t.Errorf("NewCycles sorted the caller's slice: %v", in)
		}
	})

	t.Run("IsStart", func(t *testing.T) {
		c := cycles(t, CycleFacts{Starts: []Date{date(t, "2026-01-01")}})
		if !c.IsStart(date(t, "2026-01-01")) || c.IsStart(date(t, "2026-01-02")) {
			t.Errorf("IsStart is wrong around 1 Jan")
		}
	})

	t.Run("no unknown-start cycle without entries", func(t *testing.T) {
		c := cycles(t, CycleFacts{StartUnknown: true})
		if got := c.DayOf(date(t, "2026-01-15")); got.Kind != Outside {
			t.Errorf("DayOf = %+v, want outside", got)
		}
	})

	t.Run("no unknown-start cycle when the first entry is on or after the first start", func(t *testing.T) {
		c := cycles(t, CycleFacts{
			Starts:       []Date{date(t, "2026-01-01")},
			StartUnknown: true, FirstEntry: date(t, "2026-01-01"), HasEntries: true,
		})
		if got := c.DayOf(date(t, "2025-12-31")); got.Kind != Outside {
			t.Errorf("DayOf(31 Dec) = %+v, want outside", got)
		}
	})
}
