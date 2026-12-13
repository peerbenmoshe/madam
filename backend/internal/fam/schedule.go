package fam

import (
	"errors"
	"fmt"
	"slices"
	"time"
)

var (
	// ErrBeforeCurrentPeriod: a change whose last date is before the
	// current period's start (fam-rules §4).
	ErrBeforeCurrentPeriod = errors.New("last date is before the current period's start")
	// ErrSameTime: a change to the time already in effect (§4).
	ErrSameTime = errors.New("time is already the measurement time")
	// ErrNoSuchChange: an undo of a date no change starts on (§4).
	ErrNoSuchChange = errors.New("no change starts on that date")
	// ErrNotLatestChange: an undo of a change a later one follows (§4).
	ErrNotLatestChange = errors.New("a later change exists")
)

// TimeChange is one measurement_time_periods row after onboarding's: Time
// applies from From (its valid_from) until the day before the next change.
type TimeChange struct {
	From Date
	Time Minutes
}

// Schedule says which fixed measurement time applies to a date
// (fam-rules §4). Build it with NewSchedule.
type Schedule struct {
	initial Minutes
	changes []TimeChange // sorted by From, unique
}

// NewSchedule validates the measurement-time rows. initial is the time of
// the row with valid_from = -infinity, written at onboarding. It is a
// required argument, so "no fixed time" can't be expressed (§4). The caller
// recognises that row by its pgtype.Date.InfinityModifier and passes every
// other row as a change, in any order.
//
// Overlapping periods can't be expressed either, since a change is only a
// start date. The one invalid shape left is two changes on one date, which
// returns an error wrapping ErrDuplicateDate; a time outside 00:00–23:59
// wraps ErrTimeOutOfRange.
func NewSchedule(initial Minutes, changes []TimeChange) (Schedule, error) {
	if err := checkTime("onboarding measurement time", initial); err != nil {
		return Schedule{}, err
	}
	sorted := slices.Clone(changes)
	slices.SortFunc(sorted, func(a, b TimeChange) int { return a.From.Compare(b.From) })
	for i, c := range sorted {
		if err := checkTime("measurement time from "+c.From.String(), c.Time); err != nil {
			return Schedule{}, err
		}
		if i > 0 && c.From == sorted[i-1].From {
			return Schedule{}, fmt.Errorf("%w: measurement time change on %v", ErrDuplicateDate, c.From)
		}
	}
	return Schedule{initial: initial, changes: sorted}, nil
}

// FixedTime returns the measurement time in effect on d: the one from the
// latest change on or before d, or the onboarding time if there is none.
func (s Schedule) FixedTime(d Date) Minutes {
	// The same search as Cycles.latestStartIndex: d's index if a change
	// starts on d, otherwise one past the latest change before d.
	i, found := slices.BinarySearchFunc(s.changes, d, func(c TimeChange, d Date) int {
		return c.From.Compare(d)
	})
	if !found {
		i--
	}
	if i < 0 {
		return s.initial // §4: the -infinity row covers everything before
	}
	return s.changes[i].Time
}

// current returns the latest row's start and time: the current period
// (fam-rules §4), even when it starts after today. ok is false while
// onboarding's row is the only one, whose start is -infinity.
func (s Schedule) current() (from Date, t Minutes, ok bool) {
	if len(s.changes) == 0 {
		return Date{}, s.initial, false
	}
	last := s.changes[len(s.changes)-1]
	return last.From, last.Time, true
}

// Change checks a change of the measurement time (fam-rules §4): last is
// the last date the current time applies, t the new time, and now the
// server's clock. It returns the row to store, which starts the day after
// last.
//
// The checks run in §4's order and the first that fails is returned:
// ErrDateTooEarly and ErrDateInFuture (§9.1, through CheckDate), then
// ErrBeforeCurrentPeriod, then ErrTimeOutOfRange, then ErrSameTime. The
// dates come first because the date box can correct them without
// retyping the time.
func (s Schedule) Change(last Date, t Minutes, now time.Time) (TimeChange, error) {
	if err := CheckDate(last, now); err != nil {
		return TimeChange{}, err
	}
	from, currentTime, ok := s.current()
	// last = from is allowed: the current period then lasts one day, and
	// the new row still starts after it.
	if ok && last.Before(from) {
		return TimeChange{}, fmt.Errorf("%w: %v is before %v", ErrBeforeCurrentPeriod, last, from)
	}
	if err := checkTime("new measurement time", t); err != nil {
		return TimeChange{}, err
	}
	if t == currentTime {
		return TimeChange{}, ErrSameTime
	}
	return TimeChange{From: last.AddDays(1), Time: t}, nil
}

// CheckUndo reports whether the change starting on from may be removed
// (fam-rules §4): only the latest may. It returns ErrNoSuchChange when no
// change starts on from, ErrNotLatestChange when a later one exists, and
// nil otherwise. Onboarding's row has no date, so it can't be named here.
func (s Schedule) CheckUndo(from Date) error {
	i, found := slices.BinarySearchFunc(s.changes, from, func(c TimeChange, d Date) int {
		return c.From.Compare(d)
	})
	if !found {
		return fmt.Errorf("%w: %v", ErrNoSuchChange, from)
	}
	if i != len(s.changes)-1 {
		return fmt.Errorf("%w: after %v", ErrNotLatestChange, from)
	}
	return nil
}

// Period is one measurement time and the dates it applies to, both
// included. From is nil for onboarding's row, which applies to every date
// before the first change; To is nil for the latest, which has no end.
type Period struct {
	From, To *Date
	Time     Minutes
}

// Periods returns the history (fam-rules §4), oldest first: each period
// ends the day before the next one starts.
func (s Schedule) Periods() []Period {
	periods := make([]Period, 0, len(s.changes)+1)
	periods = append(periods, Period{Time: s.initial})
	for _, c := range s.changes {
		end := c.From.AddDays(-1)
		periods[len(periods)-1].To = &end
		start := c.From
		periods = append(periods, Period{From: &start, Time: c.Time})
	}
	return periods
}
