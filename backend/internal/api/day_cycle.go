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
	facts := fam.CycleFacts{StartUnknown: startUnknown}

	rows, err := q.ListCycleStarts(ctx, id)
	if err != nil {
		return cycleResponse{}, fmt.Errorf("read the cycle starts: %w", err)
	}
	facts.Starts = make([]fam.Date, len(rows))
	for i, row := range rows {
		if facts.Starts[i], err = db.DateFromPg(row); err != nil {
			return cycleResponse{}, fmt.Errorf("a cycle start: %w", err)
		}
	}

	first, err := q.GetFirstEntryDate(ctx, id)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		// No entries: HasEntries stays false.
	case err != nil:
		return cycleResponse{}, fmt.Errorf("read the first entry's date: %w", err)
	default:
		if facts.FirstEntry, err = db.DateFromPg(first); err != nil {
			return cycleResponse{}, fmt.Errorf("the first entry's date: %w", err)
		}
		facts.HasEntries = true
	}

	// Only the most recent earlier entry matters to the bleeding rules, so
	// it is the whole history fam is given.
	var earlier []fam.DayBleeding
	row, err := q.GetMostRecentEarlierEntry(ctx, db.GetMostRecentEarlierEntryParams{UserID: id, Before: db.DateToPg(date)})
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		// Nothing earlier.
	case err != nil:
		return cycleResponse{}, fmt.Errorf("read the most recent earlier entry: %w", err)
	default:
		d, err := db.DateFromPg(row.EntryDate)
		if err != nil {
			return cycleResponse{}, fmt.Errorf("the most recent earlier entry's date: %w", err)
		}
		earlier = []fam.DayBleeding{{Date: d, Level: fam.BleedingLevel(row.Bleeding)}}
	}

	return cycleFor(date, facts, earlier)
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

// cycleDayFor turns fam's answer into its JSON.
func cycleDayFor(d fam.CycleDay) cycleDayResponse {
	switch d.Kind {
	case fam.InCycle:
		return cycleDayResponse{Kind: cycleKindInCycle, Number: d.Number, Day: d.Day}
	case fam.Unknown:
		return cycleDayResponse{Kind: cycleKindUnknown}
	}
	return cycleDayResponse{Kind: cycleKindOutside}
}
