package fam

import (
	"errors"
	"testing"
	"time"
)

// schedule builds a Schedule for a test: onboarding at 07:00 and the
// changes given.
func schedule(t *testing.T, changes ...TimeChange) Schedule {
	t.Helper()
	s, err := NewSchedule(hm(7, 0), changes)
	if err != nil {
		t.Fatalf("NewSchedule: unexpected error %v", err)
	}
	return s
}

// TestChange is fam-rules §12.8's MC1–MC9 (§4, AC-27). The rows are 07:00
// from onboarding and 06:30 from 1 April 2026, unless the case says
// otherwise; now is 13 December 2026 at 10:00 UTC.
func TestChange(t *testing.T) {
	now := time.Date(2026, time.December, 13, 10, 0, 0, 0, time.UTC)
	april := TimeChange{From: date(t, "2026-04-01"), Time: hm(6, 30)}

	tests := []struct {
		id      string
		changes []TimeChange
		last    string
		time    Minutes
		now     time.Time
		want    error  // nil: accepted
		from    string // when accepted: the new row's valid_from
	}{
		{"MC1", []TimeChange{april}, "2026-03-31", hm(7, 15), now, ErrBeforeCurrentPeriod, ""},
		{"MC2", []TimeChange{april}, "2026-04-01", hm(7, 15), now, nil, "2026-04-02"},
		{"MC3", []TimeChange{april}, "2026-12-13", hm(7, 15), now, nil, "2026-12-14"},
		{"MC4", []TimeChange{april}, "2026-12-14", hm(7, 15), now, nil, "2026-12-15"},
		{"MC5", []TimeChange{april}, "2026-12-14", hm(7, 15), now.Add(-time.Minute), ErrDateInFuture, ""},
		{"MC6", []TimeChange{april}, "2026-12-13", hm(6, 30), now, ErrSameTime, ""},
		{"MC7", []TimeChange{april}, "2026-03-31", hm(6, 30), now, ErrBeforeCurrentPeriod, ""},
		{"MC8", nil, "2000-01-01", hm(6, 30), now, nil, "2000-01-02"},
		{"MC9", nil, "1999-12-31", hm(6, 30), now, ErrDateTooEarly, ""},
	}
	for _, tc := range tests {
		t.Run(tc.id, func(t *testing.T) {
			got, err := schedule(t, tc.changes...).Change(date(t, tc.last), tc.time, tc.now)
			if !errors.Is(err, tc.want) {
				t.Fatalf("Change(%s, %s): error = %v, want %v", tc.last, tc.time, err, tc.want)
			}
			if tc.want != nil {
				return
			}
			want := TimeChange{From: date(t, tc.from), Time: tc.time}
			if got != want {
				t.Errorf("Change(%s, %s) = %+v, want %+v", tc.last, tc.time, got, want)
			}
		})
	}
}

// TestChangeOtherCases covers what §12.8's table leaves implicit.
func TestChangeOtherCases(t *testing.T) {
	now := time.Date(2026, time.December, 13, 10, 0, 0, 0, time.UTC)

	t.Run("the same time as onboarding's, with no change yet", func(t *testing.T) {
		_, err := schedule(t).Change(date(t, "2026-12-13"), hm(7, 0), now)
		if !errors.Is(err, ErrSameTime) {
			t.Errorf("error = %v, want %v", err, ErrSameTime)
		}
	})

	t.Run("the same time as an earlier period's is not the same time", func(t *testing.T) {
		// 07:00 was onboarding's; the current period is 06:30's.
		s := schedule(t, TimeChange{From: date(t, "2026-04-01"), Time: hm(6, 30)})
		got, err := s.Change(date(t, "2026-12-13"), hm(7, 0), now)
		if err != nil || got != (TimeChange{From: date(t, "2026-12-14"), Time: hm(7, 0)}) {
			t.Errorf("Change = %+v, %v; want 07:00 from 2026-12-14", got, err)
		}
	})

	t.Run("the current period is the latest, even when it starts later", func(t *testing.T) {
		// A change made today with "last date = today" starts tomorrow.
		s := schedule(t, TimeChange{From: date(t, "2026-12-14"), Time: hm(6, 30)})
		_, err := s.Change(date(t, "2026-12-13"), hm(6, 45), now)
		if !errors.Is(err, ErrBeforeCurrentPeriod) {
			t.Errorf("error = %v, want %v", err, ErrBeforeCurrentPeriod)
		}
	})

	t.Run("with two changes, the later one is the current period", func(t *testing.T) {
		s := schedule(t,
			TimeChange{From: date(t, "2026-04-02"), Time: hm(7, 15)},
			TimeChange{From: date(t, "2026-04-01"), Time: hm(6, 30)},
		)
		if _, err := s.Change(date(t, "2026-04-01"), hm(6, 45), now); !errors.Is(err, ErrBeforeCurrentPeriod) {
			t.Errorf("last date before the later change: error = %v, want %v", err, ErrBeforeCurrentPeriod)
		}
		if _, err := s.Change(date(t, "2026-12-13"), hm(7, 15), now); !errors.Is(err, ErrSameTime) {
			t.Errorf("the later change's time: error = %v, want %v", err, ErrSameTime)
		}
	})

	t.Run("a time outside 00:00–23:59", func(t *testing.T) {
		_, err := schedule(t).Change(date(t, "2026-12-13"), 24*60, now)
		if !errors.Is(err, ErrTimeOutOfRange) {
			t.Errorf("error = %v, want %v", err, ErrTimeOutOfRange)
		}
	})

	t.Run("the dates come before the time's range", func(t *testing.T) {
		_, err := schedule(t).Change(date(t, "1999-12-31"), 24*60, now)
		if !errors.Is(err, ErrDateTooEarly) {
			t.Errorf("error = %v, want %v", err, ErrDateTooEarly)
		}
	})

	t.Run("an accepted change keeps the schedule valid", func(t *testing.T) {
		s := schedule(t, TimeChange{From: date(t, "2026-04-01"), Time: hm(6, 30)})
		c, err := s.Change(date(t, "2026-04-01"), hm(7, 15), now)
		if err != nil {
			t.Fatalf("Change: %v", err)
		}
		next, err := NewSchedule(hm(7, 0), []TimeChange{{From: date(t, "2026-04-01"), Time: hm(6, 30)}, c})
		if err != nil {
			t.Fatalf("NewSchedule with the change: %v", err)
		}
		// MC2: 06:30 applied on 1 April only.
		for _, x := range []struct {
			date string
			want Minutes
		}{{"2026-03-31", hm(7, 0)}, {"2026-04-01", hm(6, 30)}, {"2026-04-02", hm(7, 15)}} {
			if got := next.FixedTime(date(t, x.date)); got != x.want {
				t.Errorf("FixedTime(%s) = %s, want %s", x.date, got, x.want)
			}
		}
	})
}

// TestCheckUndo is fam-rules §12.8's U1–U4.
func TestCheckUndo(t *testing.T) {
	april := TimeChange{From: date(t, "2026-04-01"), Time: hm(6, 30)}
	second := TimeChange{From: date(t, "2026-04-02"), Time: hm(7, 15)}

	tests := []struct {
		id      string
		changes []TimeChange
		undo    string
		want    error
	}{
		{"U1", []TimeChange{april}, "2026-04-01", nil},
		{"U2", []TimeChange{april, second}, "2026-04-01", ErrNotLatestChange},
		{"U3", []TimeChange{april}, "2026-05-05", ErrNoSuchChange},
		{"U4", nil, "2026-01-01", ErrNoSuchChange},
	}
	for _, tc := range tests {
		t.Run(tc.id, func(t *testing.T) {
			if err := schedule(t, tc.changes...).CheckUndo(date(t, tc.undo)); !errors.Is(err, tc.want) {
				t.Errorf("CheckUndo(%s): error = %v, want %v", tc.undo, err, tc.want)
			}
		})
	}

	t.Run("U1: 1 April is 07:00 again once undone", func(t *testing.T) {
		if got := schedule(t).FixedTime(date(t, "2026-04-01")); got != hm(7, 0) {
			t.Errorf("FixedTime = %s, want 07:00", got)
		}
	})

	t.Run("the latest of two can be undone", func(t *testing.T) {
		if err := schedule(t, april, second).CheckUndo(second.From); err != nil {
			t.Errorf("CheckUndo(%s): %v", second.From, err)
		}
	})
}

// TestPeriods is fam-rules §12.8's H1–H2: the rows as periods, oldest first.
func TestPeriods(t *testing.T) {
	d := func(s string) *Date { v := date(t, s); return &v }

	tests := []struct {
		id      string
		changes []TimeChange
		want    []Period
	}{
		{"H1", nil, []Period{{From: nil, To: nil, Time: hm(7, 0)}}},
		{"H2", []TimeChange{{From: date(t, "2026-04-01"), Time: hm(6, 30)}}, []Period{
			{From: nil, To: d("2026-03-31"), Time: hm(7, 0)},
			{From: d("2026-04-01"), To: nil, Time: hm(6, 30)},
		}},
		{"three, given out of order", []TimeChange{
			{From: date(t, "2026-04-01"), Time: hm(7, 15)},
			{From: date(t, "2026-02-01"), Time: hm(6, 30)},
		}, []Period{
			{From: nil, To: d("2026-01-31"), Time: hm(7, 0)},
			{From: d("2026-02-01"), To: d("2026-03-31"), Time: hm(6, 30)},
			{From: d("2026-04-01"), To: nil, Time: hm(7, 15)},
		}},
	}
	for _, tc := range tests {
		t.Run(tc.id, func(t *testing.T) {
			got := schedule(t, tc.changes...).Periods()
			if len(got) != len(tc.want) {
				t.Fatalf("Periods() has %d periods, want %d: %v", len(got), len(tc.want), got)
			}
			for i := range got {
				if !samePeriod(got[i], tc.want[i]) {
					t.Errorf("period %d = %v, want %v", i, got[i], tc.want[i])
				}
			}
		})
	}
}

func samePeriod(a, b Period) bool {
	same := func(x, y *Date) bool { return (x == nil) == (y == nil) && (x == nil || *x == *y) }
	return a.Time == b.Time && same(a.From, b.From) && same(a.To, b.To)
}
