package fam

import (
	"errors"
	"time"
)

var (
	// ErrDateInFuture: a date that hasn't begun anywhere on Earth yet
	// (fam-rules §9.1).
	ErrDateInFuture = errors.New("date is in the future")
	// ErrDateTooEarly: a date before EarliestDate.
	ErrDateTooEarly = errors.New("date is before 1 January 2000")
)

// furthestAhead is UTC+14, the time zone where each calendar date begins
// first.
const furthestAhead = 14 * time.Hour

// EarliestDate is the first date the app accepts: 1 January 2000. It exists
// to catch a mangled year (0002), not to judge what is plausible, and it
// can be tuned (fam-rules §9.1).
func EarliestDate() Date {
	return fromUTCMidnight(time.Date(2000, time.January, 1, 0, 0, 0, 0, time.UTC))
}

// LatestToday returns the latest calendar date that has begun anywhere on
// Earth at the instant now: the date at UTC+14.
//
// The server uses it because it doesn't know the user's time zone. Her own
// today, whatever her zone, is never after this date, so refusing only
// later dates never refuses a real today. now is an argument, so this
// package never reads a clock.
func LatestToday(now time.Time) Date {
	return DateOf(now.UTC().Add(furthestAhead))
}

// CheckDate reports whether a date may be recorded at the instant now
// (fam-rules §9.1). It returns ErrDateTooEarly for a date before
// EarliestDate, ErrDateInFuture for one after LatestToday(now), and nil
// otherwise. The rule is the same for every date the app accepts.
func CheckDate(d Date, now time.Time) error {
	if d.Before(EarliestDate()) {
		return ErrDateTooEarly
	}
	if LatestToday(now).Before(d) {
		return ErrDateInFuture
	}
	return nil
}

// MaxRangeDays is the longest range of dates the app reads at once, both
// ends included (fam-rules §9.1): the graph's longest preset.
const MaxRangeDays = 90

var (
	// ErrRangeReversed: a range that ends before it starts.
	ErrRangeReversed = errors.New("range ends before it starts")
	// ErrRangeTooLong: a range of more than MaxRangeDays days.
	ErrRangeTooLong = errors.New("range is longer than 90 days")
)

// CheckRange reports whether from to to, both included, may be read as one
// range (fam-rules §9.1). It returns ErrRangeReversed when to is before
// from, whatever the length, ErrRangeTooLong when the range has more than
// MaxRangeDays days, and nil otherwise. Each date is checked on its own
// first, by CheckDate; this rule is about the two together.
func CheckRange(from, to Date) error {
	if to.Before(from) {
		return ErrRangeReversed
	}
	if to.DaysSince(from)+1 > MaxRangeDays {
		return ErrRangeTooLong
	}
	return nil
}
