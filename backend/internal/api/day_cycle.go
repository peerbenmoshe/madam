package api

import (
	"context"
	"errors"
	"fmt"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/peerbenmoshe/madam/backend/internal/db"
	"github.com/peerbenmoshe/madam/backend/internal/fam"
)

// What the day screen says about cycles, worked out here so the page only
// words it (docs/tech-stack.md §1.3, §3). GET and PUT answer with the same
// block, built by readCycle.

// cycleResponse is the "cycle" of a day's answer.
type cycleResponse struct {
	// Day is where the date falls among her cycles (fam-rules §5).
	Day cycleDayResponse `json:"day"`
	// IsStart: the date is a cycle start.
	IsStart bool `json:"is_start"`
	// StartNumber is the number a cycle starting on this date has, or
	// would have (§5.1): "Cycle 5 will start on … when you save."
	StartNumber int `json:"start_number"`
	// SuggestIfBleeding is whether saving this date with "bleeding" would
	// suggest a new cycle (§6.1). The page shows the suggestion only while
	// Bleeding is the chosen button; it never decides it.
	SuggestIfBleeding bool `json:"suggest_if_bleeding"`
}

// cycleDayResponse is fam.CycleDay as JSON. Number and Day are present
// only in a cycle with a known start, where neither can be 0.
type cycleDayResponse struct {
	Kind   string `json:"kind"`
	Number int    `json:"number,omitempty"`
	Day    int    `json:"day,omitempty"`
}

// The values of "kind".
const (
	cycleKindInCycle = "in_cycle" // "Cycle 4, day 8"
	cycleKindUnknown = "unknown"  // "Cycle ? (start unknown), day ?" (§5.2)
	cycleKindOutside = "outside"  // no line at all (§5.3)
)

// readCycle reads what the cycle rules need about id and date, and builds
// the answer. startUnknown is the account's onboarding answer, already
// read with the account. Call it after any write, so that the answer is
// about what is stored: a first entry, saved, is where an unknown-start
// cycle begins.
func readCycle(ctx context.Context, q *db.Queries, id pgtype.UUID, startUnknown bool, date fam.Date) (cycleResponse, error) {
	facts, err := readCycleFacts(ctx, q, id, startUnknown)
	if err != nil {
		return cycleResponse{}, err
	}
	earlier, err := readEarlier(ctx, q, id, date)
	if err != nil {
		return cycleResponse{}, err
	}
	return cycleFor(date, facts, earlier)
}

// readCycleFacts reads the stored facts every cycle value derives from
// (fam-rules §5), with two queries: her cycle starts and her first
// entry's date. A day (readCycle) and a range (days.go) both start here;
// only a day goes on to readEarlier.
func readCycleFacts(ctx context.Context, q *db.Queries, id pgtype.UUID, startUnknown bool) (fam.CycleFacts, error) {
	facts := fam.CycleFacts{StartUnknown: startUnknown}

	rows, err := q.ListCycleStarts(ctx, id)
	if err != nil {
		return fam.CycleFacts{}, fmt.Errorf("read the cycle starts: %w", err)
	}
	facts.Starts = make([]fam.Date, len(rows))
	for i, row := range rows {
		if facts.Starts[i], err = db.DateFromPg(row); err != nil {
			return fam.CycleFacts{}, fmt.Errorf("a cycle start: %w", err)
		}
	}

	first, err := q.GetFirstEntryDate(ctx, id)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		// No entries: HasEntries stays false.
	case err != nil:
		return fam.CycleFacts{}, fmt.Errorf("read the first entry's date: %w", err)
	default:
		if facts.FirstEntry, err = db.DateFromPg(first); err != nil {
			return fam.CycleFacts{}, fmt.Errorf("the first entry's date: %w", err)
		}
		facts.HasEntries = true
	}
	return facts, nil
}

// readEarlier reads her most recent entry before date, whatever its date,
// as the history fam's two bleeding rules are given: only that entry
// matters to them. It is empty when there is none. The suggestion and "Did
// bleeding stop?" both read it here, so their lookbacks are the same one,
// as fam-rules §6.3 says they must be.
func readEarlier(ctx context.Context, q *db.Queries, id pgtype.UUID, date fam.Date) ([]fam.DayBleeding, error) {
	row, err := q.GetMostRecentEarlierEntry(ctx, db.GetMostRecentEarlierEntryParams{UserID: id, Before: db.DateToPg(date)})
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("read the most recent earlier entry: %w", err)
	}
	d, err := db.DateFromPg(row.EntryDate)
	if err != nil {
		return nil, fmt.Errorf("the most recent earlier entry's date: %w", err)
	}
	return []fam.DayBleeding{{Date: d, Level: fam.BleedingLevel(row.Bleeding)}}, nil
}

// asksBleedingStopped reports whether saving an entry with level on date
// must first ask "Did bleeding stop?" (fam-rules §6.3). Asked of what is
// stored before the write.
func asksBleedingStopped(ctx context.Context, q *db.Queries, id pgtype.UUID, date fam.Date, level db.BleedingLevel) (bool, error) {
	earlier, err := readEarlier(ctx, q, id, date)
	if err != nil {
		return false, err
	}
	return fam.AskBleedingStopped(fam.DayBleeding{Date: date, Level: fam.BleedingLevel(level)}, earlier), nil
}

// writeCycleStart makes date a cycle start (on is true) or not one (false),
// and does nothing when on is nil. Neither is an error when the date
// already was what she asked for.
func writeCycleStart(ctx context.Context, q *db.Queries, id pgtype.UUID, date fam.Date, on *bool) error {
	switch {
	case on == nil:
		return nil
	case *on:
		if err := q.EnsureCycleStart(ctx, db.EnsureCycleStartParams{UserID: id, StartDate: db.DateToPg(date)}); err != nil {
			return fmt.Errorf("save the cycle start: %w", err)
		}
	default:
		if err := q.DeleteCycleStart(ctx, db.DeleteCycleStartParams{UserID: id, StartDate: db.DateToPg(date)}); err != nil {
			return fmt.Errorf("remove the cycle start: %w", err)
		}
	}
	return nil
}

// cycleFor builds the answer from the stored facts. It needs no database,
// so the rules' vectors are tested through it directly.
func cycleFor(date fam.Date, facts fam.CycleFacts, earlier []fam.DayBleeding) (cycleResponse, error) {
	cycles, err := fam.NewCycles(facts)
	if err != nil {
		return cycleResponse{}, fmt.Errorf("the cycle starts: %w", err)
	}
	isStart := cycles.IsStart(date)
	return cycleResponse{
		Day:         cycleDayFor(cycles.DayOf(date)),
		IsStart:     isStart,
		StartNumber: cycles.StartNumber(date),
		// Asked as if the date were saved with bleeding, whatever it holds
		// now: that is the one level that can suggest.
		SuggestIfBleeding: fam.SuggestCycleStart(fam.DayBleeding{Date: date, Level: fam.Bleeding}, isStart, earlier),
	}, nil
}

// cycleDayFor turns fam's answer into its JSON. Number and Day are 0, and
// so left out, unless the day is in a cycle with a known start.
func cycleDayFor(d fam.CycleDay) cycleDayResponse {
	return cycleDayResponse{Kind: dayKindName(d.Kind), Number: d.Number, Day: d.Day}
}

// dayKindName is the JSON name of a day's kind, for a day (cycleDayFor) and
// for the days before the first start (cycles.go).
func dayKindName(k fam.DayKind) string {
	switch k {
	case fam.InCycle:
		return cycleKindInCycle
	case fam.Unknown:
		return cycleKindUnknown
	}
	return cycleKindOutside
}
