package db_test

import (
	"errors"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgtype"

	"github.com/peerbenmoshe/madam/backend/internal/db"
)

// TestInUserTxRollsBack: when fn fails, nothing it wrote stays. Saving a
// day is two writes, an entry and a cycle start (CLAUDE.md, "Cycle starts
// are their own table"), and they must land together or not at all; this
// is what makes that true.
func TestInUserTxRollsBack(t *testing.T) {
	pool := testPool(t)
	ctx := t.Context()
	requireAppRole(t, ctx, db.New(pool))
	store := db.NewStore(pool)
	date := mustDate(t, 2026, time.November, 15)

	// nothingStored checks that user has neither an entry nor a start on date.
	nothingStored := func(t *testing.T, user pgtype.UUID) {
		t.Helper()
		if row, found := entryAs(t, store, user, user, date); found {
			t.Errorf("the entry is stored: %+v", row)
		}
		if starts := startsAs(t, store, user, user); len(starts) != 0 {
			t.Errorf("the cycle start is stored: %v", starts)
		}
	}

	t.Run("fn returns an error after both writes", func(t *testing.T) {
		user := newStoredUser(t, store)
		params, err := db.EntryValues{Bleeding: db.BleedingLevelBleeding}.UpsertParams(user, date)
		if err != nil {
			t.Fatalf("UpsertParams: %v", err)
		}
		refused := errors.New("refused after writing")
		err = store.InUserTx(ctx, user, func(q *db.Queries) error {
			if _, err := q.UpsertEntry(ctx, params); err != nil {
				return err
			}
			if err := q.EnsureCycleStart(ctx, db.EnsureCycleStartParams{UserID: user, StartDate: db.DateToPg(date)}); err != nil {
				return err
			}
			return refused
		})
		if !errors.Is(err, refused) {
			t.Fatalf("InUserTx returned %v, want fn's own error", err)
		}
		nothingStored(t, user)
	})

	t.Run("the database refuses the second write", func(t *testing.T) {
		user := newStoredUser(t, store)
		params, err := db.EntryValues{Bleeding: db.BleedingLevelBleeding}.UpsertParams(user, date)
		if err != nil {
			t.Fatalf("UpsertParams: %v", err)
		}
		// A temperature without a time: the CHECK
		// reading_has_a_temperature_and_a_time refuses it.
		params.TemperatureMilliC = pgtype.Int4{Int32: 36620, Valid: true}
		err = store.InUserTx(ctx, user, func(q *db.Queries) error {
			if err := q.EnsureCycleStart(ctx, db.EnsureCycleStartParams{UserID: user, StartDate: db.DateToPg(date)}); err != nil {
				return err
			}
			_, err := q.UpsertEntry(ctx, params)
			return err
		})
		if got := sqlState(err); got != "23514" {
			t.Fatalf("InUserTx returned %v, want the CHECK's SQLSTATE 23514", err)
		}
		nothingStored(t, user)
	})
}
