package api

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/peerbenmoshe/madam/backend/internal/db"
	"github.com/peerbenmoshe/madam/backend/internal/fam"
)

// The measurement-time routes (docs/tech-stack.md §3, docs/fam-rules.md
// §4): the history, a change, and undo of the latest change.

// timeChangeMaxBytes caps a change's body. A valid one is under fifty
// bytes.
const timeChangeMaxBytes = 4 << 10

// The fields of a change, as errors name them. The path's date of an undo
// is fieldFrom, as the range's "from" is (days.go).
const (
	fieldLastDate = "last_date"
	fieldTime     = "time"
)

// timeChangeRequest is the body of POST /api/measurement-times. Pointers,
// so a field left out is told from an empty one.
type timeChangeRequest struct {
	// LastDate is the last date the current time applies, "YYYY-MM-DD".
	LastDate *string `json:"last_date"`
	// Time is the new fixed measurement time, "HH:MM".
	Time *string `json:"time"`
}

// periodsResponse is the history, oldest first: every route here answers
// it, so the page redraws from the answer.
type periodsResponse struct {
	Periods []periodResponse `json:"periods"`
}

// periodResponse is one period. From is null for onboarding's row, which
// applies to every date before the first change; To is null for the
// latest, which has no end.
type periodResponse struct {
	From *string `json:"from"`
	To   *string `json:"to"`
	Time string  `json:"time"`
}

// Errors that leave a transaction so nothing is written, each answered
// with its own code.
var (
	errBeforeCurrentPeriod = errors.New("before the current period")
	errSameTime            = errors.New("the same time")
	errNoSuchChange        = errors.New("no such change")
	errNotLatestChange     = errors.New("not the latest change")
)

// handleGetMeasurementTimes answers GET /api/measurement-times with the
// history. An account that hasn't onboarded has none: 409.
func handleGetMeasurementTimes(store UserStore) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), dbTimeout)
		defer cancel()
		id, ok := requestUser(ctx, w, "measurement times")
		if !ok {
			return
		}

		var res periodsResponse
		err := store.InUserTx(ctx, id, func(q *db.Queries) error {
			settings, err := readAccountSettings(ctx, q, id)
			if err != nil {
				return err
			}
			res = periodsFor(settings.schedule)
			return nil
		})
		if err != nil {
			writeTimeFailure(ctx, w, "measurement times", err)
			return
		}
		writeJSON(ctx, w, http.StatusOK, res)
	}
}

// handlePostMeasurementTime answers POST /api/measurement-times: a change
// of the fixed time, from the day after last_date (fam-rules §4). What is
// wrong with the values whatever the account holds is refused before the
// database (422); what her rows refuse is found inside the transaction,
// under the lock on her users row (409). A change answers 201 with the
// history.
func handlePostMeasurementTime(store UserStore, now func() time.Time) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), dbTimeout)
		defer cancel()
		id, ok := requestUser(ctx, w, "measurement time change")
		if !ok {
			return
		}

		var req timeChangeRequest
		if !readJSON(w, r, timeChangeMaxBytes, &req) {
			return
		}
		at := now()
		last, newTime, refusal := checkTimeChange(req, at)
		if refusal != nil {
			writeError(ctx, w, refusal.status, refusal.apiError)
			return
		}

		var res periodsResponse
		err := store.InUserTx(ctx, id, func(q *db.Queries) error {
			settings, err := lockedSettings(ctx, q, id)
			if err != nil {
				return err
			}
			change, err := settings.schedule.Change(last, newTime, at)
			switch {
			case errors.Is(err, fam.ErrBeforeCurrentPeriod):
				return errBeforeCurrentPeriod
			case errors.Is(err, fam.ErrSameTime):
				return errSameTime
			case err != nil:
				// The date and the time were checked before the
				// transaction; fam has grown a rule this handler doesn't
				// know.
				return fmt.Errorf("check the change: %w", err)
			}
			err = q.AddMeasurementTime(ctx, db.AddMeasurementTimeParams{
				UserID:          id,
				ValidFrom:       db.DateToPg(change.From),
				MeasurementTime: db.MinutesToPg(change.Time),
			})
			if err != nil {
				return fmt.Errorf("add the measurement time: %w", err)
			}
			res, err = readPeriods(ctx, q, id)
			return err
		})
		if err != nil {
			writeTimeFailure(ctx, w, "measurement time change", err)
			return
		}
		writeJSON(ctx, w, http.StatusCreated, res)
	}
}

// handleDeleteMeasurementTime answers DELETE
// /api/measurement-times/{from}: undo of the change starting on from,
// which must be the latest (fam-rules §4). The path names the change, so
// the same request sent twice removes one change, then finds none (404).
// It answers 200 with the history.
func handleDeleteMeasurementTime(store UserStore) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), dbTimeout)
		defer cancel()
		id, ok := requestUser(ctx, w, "measurement time undo")
		if !ok {
			return
		}

		// Any real date may name a change; the future and the floor don't
		// matter here, only whether she has a change starting then.
		from, err := fam.ParseDate(chi.URLParam(r, "from"))
		if err != nil {
			writeError(ctx, w, http.StatusUnprocessableEntity, apiError{Code: codeInvalidDate, Field: fieldFrom,
				Message: "from must be a real date written YYYY-MM-DD"})
			return
		}

		var res periodsResponse
		err = store.InUserTx(ctx, id, func(q *db.Queries) error {
			settings, err := lockedSettings(ctx, q, id)
			if err != nil {
				return err
			}
			switch err := settings.schedule.CheckUndo(from); {
			case errors.Is(err, fam.ErrNoSuchChange):
				return errNoSuchChange
			case errors.Is(err, fam.ErrNotLatestChange):
				return errNotLatestChange
			case err != nil:
				return fmt.Errorf("check the undo: %w", err)
			}
			removed, err := q.DeleteLatestMeasurementTime(ctx, db.DeleteLatestMeasurementTimeParams{
				UserID:    id,
				ValidFrom: db.DateToPg(from),
			})
			if err != nil {
				return fmt.Errorf("delete the measurement time: %w", err)
			}
			if removed != 1 {
				// CheckUndo said it was there and the latest, under the
				// lock: the query and fam disagree.
				return fmt.Errorf("undo of %v removed %d rows, want 1", from, removed)
			}
			res, err = readPeriods(ctx, q, id)
			return err
		})
		if err != nil {
			writeTimeFailure(ctx, w, "measurement time undo", err)
			return
		}
		writeJSON(ctx, w, http.StatusOK, res)
	}
}

// checkTimeChange applies the rules that need no account to a change: the
// last date as every accepted date (fam-rules §9.1, §9.2) and the time's
// spelling. The rest of fam-rules §4 needs her rows.
func checkTimeChange(req timeChangeRequest, now time.Time) (fam.Date, fam.Minutes, *refusal) {
	if req.LastDate == nil {
		return fam.Date{}, 0, refuse(http.StatusUnprocessableEntity, codeMissingField, fieldLastDate, "last_date is required")
	}
	if req.Time == nil {
		return fam.Date{}, 0, refuse(http.StatusUnprocessableEntity, codeMissingField, fieldTime, "time is required")
	}
	last, refused := acceptedDate(fieldLastDate, *req.LastDate, now)
	if refused != nil {
		return fam.Date{}, 0, refused
	}
	t, err := fam.ParseMinutes(*req.Time)
	if err != nil {
		return fam.Date{}, 0, refuse(http.StatusUnprocessableEntity, codeInvalidTime, fieldTime,
			"time must be written HH:MM, from 00:00 to 23:59")
	}
	return last, t, nil
}

// lockedSettings locks the user's row, then reads her account: a change or
// an undo is checked against rows no other request can change until this
// transaction ends (docs/tech-stack.md §3). No row is errNotOnboarded, as
// it is for a day.
func lockedSettings(ctx context.Context, q *db.Queries, id pgtype.UUID) (accountSettings, error) {
	if _, err := q.LockUser(ctx, id); errors.Is(err, pgx.ErrNoRows) {
		return accountSettings{}, errNotOnboarded
	} else if err != nil {
		return accountSettings{}, fmt.Errorf("lock the user's row: %w", err)
	}
	return readAccountSettings(ctx, q, id)
}

// readPeriods reads the history again, after a write in the same
// transaction.
func readPeriods(ctx context.Context, q *db.Queries, id pgtype.UUID) (periodsResponse, error) {
	rows, err := q.ListMeasurementTimePeriods(ctx, id)
	if err != nil {
		return periodsResponse{}, fmt.Errorf("read the measurement times: %w", err)
	}
	schedule, err := db.ScheduleFromRows(rows)
	if err != nil {
		return periodsResponse{}, fmt.Errorf("the measurement times: %w", err)
	}
	return periodsFor(schedule), nil
}

// periodsFor is the history as the API writes it (fam-rules §4, H1–H2).
func periodsFor(s fam.Schedule) periodsResponse {
	dateText := func(d *fam.Date) *string {
		if d == nil {
			return nil
		}
		s := d.String()
		return &s
	}
	periods := s.Periods()
	res := periodsResponse{Periods: make([]periodResponse, 0, len(periods))}
	for _, p := range periods {
		res.Periods = append(res.Periods, periodResponse{From: dateText(p.From), To: dateText(p.To), Time: p.Time.String()})
	}
	return res
}

// writeTimeFailure answers a failed transaction of these routes: each
// error of her rows with its code, otherwise 500 with the cause in the
// log only.
func writeTimeFailure(ctx context.Context, w http.ResponseWriter, what string, err error) {
	switch {
	case errors.Is(err, errNotOnboarded):
		writeError(ctx, w, http.StatusConflict,
			apiError{Code: codeNotOnboarded, Message: "the account hasn't onboarded; nothing was read or changed"})
	case errors.Is(err, errBeforeCurrentPeriod):
		writeError(ctx, w, http.StatusConflict, apiError{Code: codeBeforeCurrentPeriod, Field: fieldLastDate,
			Message: "last_date is before the current measurement time's first date"})
	case errors.Is(err, errSameTime):
		writeError(ctx, w, http.StatusConflict, apiError{Code: codeSameTime, Field: fieldTime,
			Message: "time is already the measurement time"})
	case errors.Is(err, errNoSuchChange):
		writeError(ctx, w, http.StatusNotFound, apiError{Code: codeNotFound, Field: fieldFrom,
			Message: "no measurement time change starts on that date"})
	case errors.Is(err, errNotLatestChange):
		writeError(ctx, w, http.StatusConflict, apiError{Code: codeNotLatest, Field: fieldFrom,
			Message: "only the latest measurement time change can be undone"})
	default:
		slog.ErrorContext(ctx, what+": database", "err", err)
		writeInternalError(ctx, w)
	}
}

// requestUser is the user the token named. ok is false when there is none,
// which means the route was mounted without RequireUser (our bug), and it
// has already answered 500.
func requestUser(ctx context.Context, w http.ResponseWriter, what string) (pgtype.UUID, bool) {
	id, ok := UserID(ctx)
	if !ok {
		slog.ErrorContext(ctx, what+": no user id in the request's context")
		writeInternalError(ctx, w)
	}
	return id, ok
}
