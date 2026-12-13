package db_test

import (
	"errors"
	"slices"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"

	"github.com/peerbenmoshe/madam/backend/internal/db"
	"github.com/peerbenmoshe/madam/backend/internal/fam"
)

// The queries of a measurement-time change and its undo (Slice 9):
// AddMeasurementTime, DeleteLatestMeasurementTime and LockUser. All of
// them run as the application role, and each has its AC-16 case.

// onboardTimeAs writes owner's onboarding row, 07:00 from -infinity, as as.
func onboardTimeAs(t *testing.T, store *db.Store, as, owner pgtype.UUID) error {
	t.Helper()
	return store.InUserTx(t.Context(), as, func(q *db.Queries) error {
		return q.CreateFirstMeasurementTime(t.Context(), db.CreateFirstMeasurementTimeParams{
			UserID: owner, MeasurementTime: db.MinutesToPg(7 * 60),
		})
	})
}

// addTimeAs adds a change for owner from date at minutes, as as.
func addTimeAs(t *testing.T, store *db.Store, as, owner pgtype.UUID, date fam.Date, minutes fam.Minutes) error {
	t.Helper()
	return store.InUserTx(t.Context(), as, func(q *db.Queries) error {
		return q.AddMeasurementTime(t.Context(), db.AddMeasurementTimeParams{
			UserID: owner, ValidFrom: db.DateToPg(date), MeasurementTime: db.MinutesToPg(minutes),
		})
	})
}

// undoAs runs DeleteLatestMeasurementTime for owner's change from valid,
// as as, and returns how many rows it removed.
func undoAs(t *testing.T, store *db.Store, as, owner pgtype.UUID, from pgtype.Date) int64 {
	t.Helper()
	var removed int64
	err := store.InUserTx(t.Context(), as, func(q *db.Queries) error {
		var err error
		removed, err = q.DeleteLatestMeasurementTime(t.Context(), db.DeleteLatestMeasurementTimeParams{UserID: owner, ValidFrom: from})
		return err
	})
	if err != nil {
		t.Fatalf("DeleteLatestMeasurementTime(%s, %+v) as %s: %v", owner, from, as, err)
	}
	return removed
}

// changesAs lists owner's changes' first dates, oldest first, as as.
// Onboarding's row is "-inf".
func changesAs(t *testing.T, store *db.Store, as, owner pgtype.UUID) []string {
	t.Helper()
	var rows []db.ListMeasurementTimePeriodsRow
	err := store.InUserTx(t.Context(), as, func(q *db.Queries) error {
		var err error
		rows, err = q.ListMeasurementTimePeriods(t.Context(), owner)
		return err
	})
	if err != nil {
		t.Fatalf("ListMeasurementTimePeriods(%s) as %s: %v", owner, as, err)
	}
	out := make([]string, len(rows))
	for i, row := range rows {
		if row.ValidFrom.InfinityModifier == pgtype.NegativeInfinity {
			out[i] = "-inf"
			continue
		}
		d, err := db.DateFromPg(row.ValidFrom)
		if err != nil {
			t.Fatalf("DateFromPg: %v", err)
		}
		out[i] = d.String()
	}
	return out
}

// TestMeasurementTimeWrites: a change is added, and only the latest is
// removed, never onboarding's.
func TestMeasurementTimeWrites(t *testing.T) {
	pool := testPool(t)
	requireAppRole(t, t.Context(), db.New(pool))
	store := db.NewStore(pool)
	user := newStoredUser(t, store)
	apr1 := mustDate(t, 2026, time.April, 1)
	apr2 := mustDate(t, 2026, time.April, 2)

	check := func(when string, want ...string) {
		t.Helper()
		if got := changesAs(t, store, user, user); !slices.Equal(got, want) {
			t.Errorf("%s: rows %v, want %v", when, got, want)
		}
	}
	if err := onboardTimeAs(t, store, user, user); err != nil {
		t.Fatalf("onboarding's row: %v", err)
	}
	for _, d := range []fam.Date{apr1, apr2} {
		if err := addTimeAs(t, store, user, user, d, 6*60+30); err != nil {
			t.Fatalf("AddMeasurementTime(%v): %v", d, err)
		}
	}
	check("after two changes", "-inf", "2026-04-01", "2026-04-02")

	if err := addTimeAs(t, store, user, user, apr2, 6*60); sqlState(err) != "23505" {
		t.Errorf("a second change on 2 April: err = %v, want SQLSTATE 23505 (the primary key)", err)
	}

	if n := undoAs(t, store, user, user, db.DateToPg(apr1)); n != 0 {
		t.Errorf("undo of 1 April with 2 April after it removed %d rows, want 0", n)
	}
	check("after undoing an earlier one", "-inf", "2026-04-01", "2026-04-02")

	if n := undoAs(t, store, user, user, db.DateToPg(apr2)); n != 1 {
		t.Errorf("undo of the latest removed %d rows, want 1", n)
	}
	if n := undoAs(t, store, user, user, db.DateToPg(apr2)); n != 0 {
		t.Errorf("the same undo again removed %d rows, want 0", n)
	}
	if n := undoAs(t, store, user, user, db.DateToPg(apr1)); n != 1 {
		t.Errorf("undo of the new latest removed %d rows, want 1", n)
	}
	minusInfinity := pgtype.Date{InfinityModifier: pgtype.NegativeInfinity, Valid: true}
	if n := undoAs(t, store, user, user, minusInfinity); n != 0 {
		t.Errorf("undo of onboarding's row removed %d rows, want 0", n)
	}
	check("after the undos", "-inf")
}

// TestMeasurementTimeWritesAreIsolated is AC-16 for the three queries. A
// and B both have a change from 1 April.
func TestMeasurementTimeWritesAreIsolated(t *testing.T) {
	pool := testPool(t)
	requireAppRole(t, t.Context(), db.New(pool))
	store := db.NewStore(pool)
	a, b := newStoredUser(t, store), newStoredUser(t, store)
	apr1 := mustDate(t, 2026, time.April, 1)
	may1 := mustDate(t, 2026, time.May, 1)
	for _, u := range []pgtype.UUID{a, b} {
		if err := onboardTimeAs(t, store, u, u); err != nil {
			t.Fatalf("onboarding's row for %s: %v", u, err)
		}
		if err := addTimeAs(t, store, u, u, apr1, 6*60+30); err != nil {
			t.Fatalf("1 April for %s: %v", u, err)
		}
	}

	// A writes a change naming B: WITH CHECK refuses it.
	if err := addTimeAs(t, store, a, b, may1, 6*60); sqlState(err) != "42501" {
		t.Errorf("A adds a change for B: err = %v, want SQLSTATE 42501 (row-level security)", err)
	}

	// A undoes B's 1 April, naming B: nothing goes. Not B's, which the
	// policy hides, and not A's own on the same date, which only the
	// query's user_id filter keeps out of reach.
	if n := undoAs(t, store, a, b, db.DateToPg(apr1)); n != 0 {
		t.Errorf("A undoes B's change: removed %d rows, want 0", n)
	}
	want := []string{"-inf", "2026-04-01"}
	if got := changesAs(t, store, a, a); !slices.Equal(got, want) {
		t.Errorf("A's rows after undoing B's: %v, want %v", got, want)
	}

	// B adds a later change. A's undo of A's own 1 April is not blocked
	// by it: the later row must be A's.
	if err := addTimeAs(t, store, b, b, may1, 6*60); err != nil {
		t.Fatalf("B's 1 May: %v", err)
	}
	if n := undoAs(t, store, a, a, db.DateToPg(apr1)); n != 1 {
		t.Errorf("A undoes A's latest, with B's later change: removed %d rows, want 1", n)
	}
	if got := changesAs(t, store, b, b); !slices.Equal(got, []string{"-inf", "2026-04-01", "2026-05-01"}) {
		t.Errorf("B's rows after A's undos: %v", got)
	}

	// LockUser finds, and so locks, no one but the caller.
	err := store.InUserTx(t.Context(), a, func(q *db.Queries) error {
		_, err := q.LockUser(t.Context(), b)
		return err
	})
	if !errors.Is(err, pgx.ErrNoRows) {
		t.Errorf("A locks B's row: err = %v, want no rows", err)
	}
	err = store.InUserTx(t.Context(), a, func(q *db.Queries) error {
		got, err := q.LockUser(t.Context(), a)
		if err == nil && got != a {
			t.Errorf("LockUser(A) = %s, want A", got)
		}
		return err
	})
	if err != nil {
		t.Errorf("A locks her own row: %v", err)
	}
}
