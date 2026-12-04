package api

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/url"
	"time"

	"github.com/peerbenmoshe/madam/backend/internal/db"
	"github.com/peerbenmoshe/madam/backend/internal/fam"
)

// A range of days, for the graph (docs/tech-stack.md §3):
//
//	GET /api/days?from=2026-10-26&to=2026-11-08
//
// Every calendar day from "from" to "to", both included, at most 90
// (docs/fam-rules.md §9.1), with what the graph and its day popup show.
// Everything derived is worked out here, so the page draws numbers and
// computes none (§1.3). One transaction of five queries, whatever the
// length: nothing is read per day.

// The query string's two parameters, as errors name them.
const (
	fieldFrom = "from"
	fieldTo   = "to"
)

// rangeResponse answers GET /api/days.
type rangeResponse struct {
	From string `json:"from"`
	To   string `json:"to"`
	// Unit is the account's, and every temperature below is in it.
	Unit string `json:"unit"`
	// FirstEntry is the date of her earliest entry, or null with none:
	// where the page's ‹ stops.
	FirstEntry *string `json:"first_entry"`
	// Days is every date of the range, in order.
	Days []rangeDay `json:"days"`
}

// rangeDay is one date of the range, with or without an entry.
type rangeDay struct {
	Date string `json:"date"`
	// FixedTime is her measurement time on this date, "HH:MM".
	FixedTime string `json:"fixed_time"`
	// Cycle is where the date falls, as GET /api/days/{date}'s cycle.day.
	Cycle   cycleDayResponse `json:"cycle"`
	IsStart bool             `json:"is_start"`
	// Entry is null on a day without one.
	Entry *rangeEntry `json:"entry"`
}

// rangeEntry is the part of an entry the graph and its popup show. The
// day screen's other fields are read by GET /api/days/{date}.
type rangeEntry struct {
	// Reading is null for an entry without a temperature: AC-13's gap.
	Reading *rangeReading `json:"reading"`
	// Disturbed: the reading is drawn as a ring and the line steps over it
	// (fam-rules §7). Never true without a reading: a tag on a day without
	// a temperature is a gap, not a ring (E18).
	Disturbed    bool     `json:"disturbed"`
	Disturbances []string `json:"disturbances"`
	Bleeding     string   `json:"bleeding"`
	// SecretionCategory and Notes are null when nothing was said.
	SecretionCategory *string `json:"secretion_category"`
	Notes             *string `json:"notes"`
}

// rangeReading is a temperature as the graph draws it, in hundredths of
// the account's unit.
type rangeReading struct {
	// Raw is what she typed.
	Raw int `json:"raw"`
	// Value is what the graph plots: adjusted when the reading counts as
	// adjusted (fam-rules §3.4), Raw otherwise.
	Value      int    `json:"value"`
	MeasuredAt string `json:"measured_at"`
	Adjusted   bool   `json:"adjusted"`
	// Timing is "early" or "late", and MinutesOff the minutes between the
	// measured and the fixed time; both null when not adjusted, because
	// nothing is flagged then.
	Timing     *string `json:"timing"`
	MinutesOff *int    `json:"minutes_off"`
}

// The values of "timing".
const (
	timingEarly = "early"
	timingLate  = "late"
)

// handleGetRange answers GET /api/days?from&to with every day of the
// range. A refused range never reaches the database.
func handleGetRange(store UserStore, now func() time.Time) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), dbTimeout)
		defer cancel()

		id, found := UserID(ctx)
		if !found {
			// The route was mounted without RequireUser: our bug.
			slog.ErrorContext(ctx, "range: no user id in the request's context")
			writeInternalError(ctx, w)
			return
		}
		from, to, refused := rangeOf(r.URL.RawQuery, now())
		if refused != nil {
			writeError(ctx, w, refused.status, refused.apiError)
			return
		}

		var res rangeResponse
		err := store.InUserTx(ctx, id, func(q *db.Queries) error {
			settings, err := readAccountSettings(ctx, q, id)
			if err != nil {
				return err
			}
			facts, err := readCycleFacts(ctx, q, id, settings.startUnknown)
			if err != nil {
				return err
			}
			rows, err := q.ListEntriesInRange(ctx, db.ListEntriesInRangeParams{
				UserID:   id,
				FromDate: db.DateToPg(from),
				ToDate:   db.DateToPg(to),
			})
			if err != nil {
				return fmt.Errorf("read the entries in the range: %w", err)
			}
			res, err = rangeFor(from, to, settings, facts, rows)
			return err
		})
		if err != nil {
			writeDayFailure(ctx, w, "get range", err)
			return
		}
		writeJSON(ctx, w, http.StatusOK, res)
	}
}

// rangeOf reads the range from a query string and checks it: only "from"
// and "to", each exactly once, each a date accepted on its own
// (acceptedDate), and then the two together (fam.CheckRange). It needs no
// database, and no message repeats what was sent.
func rangeOf(rawQuery string, now time.Time) (from, to fam.Date, no *refusal) {
	values, err := url.ParseQuery(rawQuery)
	if err != nil {
		return from, to, refuse(http.StatusBadRequest, codeBadRequest, "", "the query string is malformed")
	}
	for name := range values {
		if name != fieldFrom && name != fieldTo {
			// The query string's DisallowUnknownFields. The name isn't
			// given as the field: it is whatever was sent.
			return from, to, refuse(http.StatusBadRequest, codeBadRequest, "", "only from and to are read")
		}
	}
	written := func(field string) (string, *refusal) {
		switch len(values[field]) {
		case 0:
			return "", refuse(http.StatusBadRequest, codeBadRequest, field, field+" is required")
		case 1:
			return values[field][0], nil
		}
		return "", refuse(http.StatusBadRequest, codeBadRequest, field, field+" is given more than once")
	}
	fromText, no := written(fieldFrom)
	if no != nil {
		return from, to, no
	}
	toText, no := written(fieldTo)
	if no != nil {
		return from, to, no
	}

	if from, no = acceptedDate(fieldFrom, fromText, now); no != nil {
		return from, to, no
	}
	if to, no = acceptedDate(fieldTo, toText, now); no != nil {
		return from, to, no
	}
	switch err := fam.CheckRange(from, to); {
	case errors.Is(err, fam.ErrRangeReversed):
		return from, to, refuse(http.StatusUnprocessableEntity, codeRangeReversed, fieldTo, "to is before from")
	case errors.Is(err, fam.ErrRangeTooLong):
		return from, to, refuse(http.StatusUnprocessableEntity, codeRangeTooLong, fieldTo,
			fmt.Sprintf("the range is longer than %d days", fam.MaxRangeDays))
	case err != nil:
		// CheckRange grew a rule this function doesn't know. Refuse.
		return from, to, refuse(http.StatusUnprocessableEntity, codeInvalidDate, fieldTo, "the range is not accepted")
	}
	return from, to, nil
}

// rangeFor builds the answer for every date from "from" to "to" out of the
// stored facts: the account, the cycle facts, and the entries in the
// range, in any order. It needs no database, so the rules are tested
// through it directly.
func rangeFor(from, to fam.Date, settings accountSettings, facts fam.CycleFacts, rows []db.ListEntriesInRangeRow) (rangeResponse, error) {
	cycles, err := fam.NewCycles(facts)
	if err != nil {
		return rangeResponse{}, fmt.Errorf("the cycle starts: %w", err)
	}
	// By date, so nothing depends on the order the rows came in.
	entries := make(map[fam.Date]db.ListEntriesInRangeRow, len(rows))
	for _, row := range rows {
		date, err := db.DateFromPg(row.EntryDate)
		if err != nil {
			return rangeResponse{}, fmt.Errorf("an entry's date: %w", err)
		}
		entries[date] = row
	}

	res := rangeResponse{
		From: from.String(),
		To:   to.String(),
		Unit: string(settings.unit),
		Days: make([]rangeDay, 0, to.DaysSince(from)+1),
	}
	if facts.HasEntries {
		first := facts.FirstEntry.String()
		res.FirstEntry = &first
	}
	for date := from; !to.Before(date); date = date.AddDays(1) {
		fixed := settings.schedule.FixedTime(date)
		day := rangeDay{
			Date:      date.String(),
			FixedTime: fixed.String(),
			Cycle:     cycleDayFor(cycles.DayOf(date)),
			IsStart:   cycles.IsStart(date),
		}
		if row, ok := entries[date]; ok {
			entry, err := rangeEntryFor(row, fixed, settings.unit)
			if err != nil {
				return rangeResponse{}, fmt.Errorf("the entry on %v: %w", date, err)
			}
			day.Entry = &entry
		}
		res.Days = append(res.Days, day)
	}
	return res, nil
}

// rangeEntryFor turns a row into what the graph shows, with its reading
// adjusted to fixed, the measurement time of its date.
func rangeEntryFor(row db.ListEntriesInRangeRow, fixed fam.Minutes, unit db.TemperatureUnit) (rangeEntry, error) {
	e := rangeEntry{
		Disturbances: row.Disturbances,
		Bleeding:     string(row.Bleeding),
	}
	if e.Disturbances == nil {
		// The column is NOT NULL; JSON must say [] either way.
		e.Disturbances = []string{}
	}
	if row.SecretionCategory.Valid {
		category := string(row.SecretionCategory.SecretionCategory)
		e.SecretionCategory = &category
	}
	if row.Notes.Valid {
		notes := row.Notes.String
		e.Notes = &notes
	}

	if row.TemperatureMilliC.Valid != row.MeasuredAt.Valid {
		// The table's CHECK refuses this: seeing it means the schema changed.
		return rangeEntry{}, db.ErrHalfReading
	}
	if !row.TemperatureMilliC.Valid {
		return e, nil
	}
	measured, err := db.MinutesFromPg(row.MeasuredAt)
	if err != nil {
		return rangeEntry{}, fmt.Errorf("measured_at: %w", err)
	}
	adjusted, err := fam.Adjust(fam.MilliC(row.TemperatureMilliC.Int32), measured, fixed)
	if err != nil {
		return rangeEntry{}, fmt.Errorf("adjust the reading: %w", err)
	}
	reading := readingFor(adjusted, measured, fixed, unit)
	e.Reading = &reading
	e.Disturbed = len(e.Disturbances) > 0
	return e, nil
}

// readingFor is an adjusted reading in the account's unit. Each number is
// fam's, rounded once (fam-rules §3.3, §3.5); nothing is converted here.
func readingFor(a fam.Adjusted, measured, fixed fam.Minutes, unit db.TemperatureUnit) rangeReading {
	var raw, value int
	if unit == db.TemperatureUnitFahrenheit {
		r, v := a.Fahrenheit()
		raw, value = int(r), int(v)
	} else {
		r, v := a.Celsius()
		raw, value = int(r), int(v)
	}

	res := rangeReading{Raw: raw, Value: raw, MeasuredAt: measured.String(), Adjusted: a.IsAdjusted()}
	if !a.IsAdjusted() {
		// On time (§3.4): the raw value is plotted, even where the
		// adjusted one would round differently in °F.
		return res
	}
	res.Value = value
	timing := timingLate
	if a.Timing == fam.Early {
		timing = timingEarly
	}
	off := int(measured - fixed)
	if off < 0 {
		off = -off
	}
	res.Timing, res.MinutesOff = &timing, &off
	return res
}
