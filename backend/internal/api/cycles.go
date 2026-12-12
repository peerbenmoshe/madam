package api

import (
	"context"
	"fmt"
	"log/slog"
	"net/http"

	"github.com/peerbenmoshe/madam/backend/internal/db"
	"github.com/peerbenmoshe/madam/backend/internal/fam"
)

// Every cycle she has, for Cycle view's ‹ › (docs/tech-stack.md §3):
//
//	GET /api/cycles
//
// The page must know where a cycle begins and ends before it can ask for
// its days (GET /api/days). Nothing here says "today": the server doesn't
// know hers (fam-rules §9.1), so an open end is null.

// cyclesResponse answers GET /api/cycles.
type cyclesResponse struct {
	// Before is the days before the first known start, or null
	// (fam-rules §5.4).
	Before *beforeResponse `json:"before"`
	// Cycles is every cycle with a known start, oldest first; [] with none.
	Cycles []cycleSpan `json:"cycles"`
}

// beforeResponse is fam.Before as JSON.
type beforeResponse struct {
	// Kind is "unknown" (the unknown-start cycle) or "outside" (no cycle),
	// as the cycle.kind of each of its days.
	Kind string `json:"kind"`
	From string `json:"from"`
	// To is null when no start ends it.
	To *string `json:"to"`
}

// cycleSpan is fam.Cycle as JSON. End and Length are null for the current
// cycle, which has neither (fam-rules §5.1).
type cycleSpan struct {
	Number int     `json:"number"`
	Start  string  `json:"start"`
	End    *string `json:"end"`
	Length *int    `json:"length"`
}

// handleGetCycles answers GET /api/cycles, with three queries whatever the
// number of cycles.
func handleGetCycles(store UserStore) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), dbTimeout)
		defer cancel()

		id, found := UserID(ctx)
		if !found {
			// The route was mounted without RequireUser: our bug.
			slog.ErrorContext(ctx, "cycles: no user id in the request's context")
			writeInternalError(ctx, w)
			return
		}

		var res cyclesResponse
		err := store.InUserTx(ctx, id, func(q *db.Queries) error {
			user, err := onboardedUser(ctx, q, id)
			if err != nil {
				return err
			}
			facts, err := readCycleFacts(ctx, q, id, user.CycleStartUnknown)
			if err != nil {
				return err
			}
			res, err = cyclesFor(facts)
			return err
		})
		if err != nil {
			writeDayFailure(ctx, w, "get cycles", err)
			return
		}
		writeJSON(ctx, w, http.StatusOK, res)
	}
}

// cyclesFor builds the answer from the stored facts. It needs no database,
// so the rules' vectors are tested through it directly.
func cyclesFor(facts fam.CycleFacts) (cyclesResponse, error) {
	cycles, err := fam.NewCycles(facts)
	if err != nil {
		return cyclesResponse{}, fmt.Errorf("the cycle starts: %w", err)
	}
	all := cycles.All()
	res := cyclesResponse{Cycles: make([]cycleSpan, 0, len(all))}
	if before, ok := cycles.Before(); ok {
		res.Before = &beforeResponse{Kind: dayKindName(before.Kind), From: before.From.String()}
		if !before.Open {
			to := before.To.String()
			res.Before.To = &to
		}
	}
	for _, c := range all {
		span := cycleSpan{Number: c.Number, Start: c.Start.String()}
		if !c.Ongoing {
			end, length := c.Start.AddDays(c.Length-1).String(), c.Length
			span.End, span.Length = &end, &length
		}
		res.Cycles = append(res.Cycles, span)
	}
	return res, nil
}
