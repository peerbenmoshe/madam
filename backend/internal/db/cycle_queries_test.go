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

// The queries the cycle rules read and write (Slice 5): the two lookbacks
// on entries, and the day screen's two writes to cycle_starts. All of them
// run as the application role, and each has its AC-16 case: another user's
// rows never reach an answer and are never changed.

// saveBleeding saves an entry for date with only a bleeding level, as owner.
func saveBleeding(t *testing.T, store *db.Store, owner pgtype.UUID, date fam.Date, bleeding db.BleedingLevel) {
	t.Helper()
	params, err := db.EntryValues{Bleeding: bleeding}.UpsertParams(owner, date)
	if err != nil {
		t.Fatalf("UpsertParams: %v", err)
	}
	if _, err := upsertAs(t.Context(), store, owner, params); err != nil {
		t.Fatalf("save %v for %s: %v", date, owner, err)
	}
}

// earlierAs runs GetMostRecentEarlierEntry for owner as the user `as`.
// found is false when there is no row.
func earlierAs(t *testing.T, store *db.Store, as, owner pgtype.UUID, before fam.Date) (date fam.Date, bleeding db.BleedingLevel, found bool) {
	t.Helper()
	var row db.GetMostRecentEarlierEntryRow
	err := store.InUserTx(t.Context(), as, func(q *db.Queries) error {
		var err error
		row, err = q.GetMostRecentEarlierEntry(t.Context(), db.GetMostRecentEarlierEntryParams{
			UserID: owner,
			Before: db.DateToPg(before),
		})
		return err
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return fam.Date{}, "", false
	}
	if err != nil {
		t.Fatalf("GetMostRecentEarlierEntry(%s, %v) as %s: %v", owner, before, as, err)
	}
	date, err = db.DateFromPg(row.EntryDate)
	if err != nil {
		t.Fatalf("DateFromPg: %v", err)
	}
	return date, row.Bleeding, true
}

// firstAs runs GetFirstEntryDate for owner as the user `as`.
func firstAs(t *testing.T, store *db.Store, as, owner pgtype.UUID) (date fam.Date, found bool) {
	t.Helper()
	var row pgtype.Date
	err := store.InUserTx(t.Context(), as, func(q *db.Queries) error {
		var err error
		row, err = q.GetFirstEntryDate(t.Context(), owner)
		return err
	})
	if errors.Is(err, pgx.ErrNoRows) {
		return fam.Date{}, false
	}
	if err != nil {
		t.Fatalf("GetFirstEntryDate(%s) as %s: %v", owner, as, err)
	}
	date, err = db.DateFromPg(row)
	if err != nil {
		t.Fatalf("DateFromPg: %v", err)
	}
	return date, true
}

// startsAs lists owner's cycle starts as the user `as`.
func startsAs(t *testing.T, store *db.Store, as, owner pgtype.UUID) []fam.Date {
	t.Helper()
	var rows []pgtype.Date
	err := store.InUserTx(t.Context(), as, func(q *db.Queries) error {
		var err error
		rows, err = q.ListCycleStarts(t.Context(), owner)
		return err
	})
	if err != nil {
		t.Fatalf("ListCycleStarts(%s) as %s: %v", owner, as, err)
	}
	dates := make([]fam.Date, len(rows))
	for i, row := range rows {
		if dates[i], err = db.DateFromPg(row); err != nil {
			t.Fatalf("DateFromPg: %v", err)
		}
	}
	return dates
}

// ensureAs and deleteAs write owner's cycle start for date as the user `as`.
func ensureAs(t *testing.T, store *db.Store, as, owner pgtype.UUID, date fam.Date) error {
	t.Helper()
	return store.InUserTx(t.Context(), as, func(q *db.Queries) error {
		return q.EnsureCycleStart(t.Context(), db.EnsureCycleStartParams{UserID: owner, StartDate: db.DateToPg(date)})
	})
}

func deleteAs(t *testing.T, store *db.Store, as, owner pgtype.UUID, date fam.Date) error {
	t.Helper()
	return store.InUserTx(t.Context(), as, func(q *db.Queries) error {
		return q.DeleteCycleStart(t.Context(), db.DeleteCycleStartParams{UserID: owner, StartDate: db.DateToPg(date)})
	})
}

// TestEntryLookbacks: the most recent earlier entry and the first entry,
// for a user with entries on 3, 5 and 10 November (bleeding, none,
// spotting), saved out of order so the order of saving can't stand in for
// the date.
func TestEntryLookbacks(t *testing.T) {
	pool := testPool(t)
	requireAppRole(t, t.Context(), db.New(pool))
	store := db.NewStore(pool)
	user := newStoredUser(t, store)
	nov := func(day int) fam.Date { return mustDate(t, 2026, time.November, day) }

	t.Run("no entries: no earlier entry and no first entry", func(t *testing.T) {
		if date, _, found := earlierAs(t, store, user, user, nov(10)); found {
			t.Errorf("earlier than 10 Nov: %v, want none", date)
		}
		if date, found := firstAs(t, store, user, user); found {
			t.Errorf("first entry: %v, want none", date)
		}
	})

	saveBleeding(t, store, user, nov(10), db.BleedingLevelSpotting)
	saveBleeding(t, store, user, nov(3), db.BleedingLevelBleeding)
	saveBleeding(t, store, user, nov(5), db.BleedingLevelNone)

	earlier := []struct {
		name     string
		before   fam.Date
		want     fam.Date // fam.Date{} for none
		bleeding db.BleedingLevel
	}{
		// Strictly before: a day's own entry is never its own history.
		{"the day's own entry is left out", nov(10), nov(5), db.BleedingLevelNone},
		// Whatever its date: 6 to 9 November have no entry.
		{"days without an entry are skipped over", nov(8), nov(5), db.BleedingLevelNone},
		{"the latest, not the first, before the date", nov(5), nov(3), db.BleedingLevelBleeding},
		{"long after the last entry", mustDate(t, 2027, time.March, 1), nov(10), db.BleedingLevelSpotting},
		{"on the first entry: nothing earlier", nov(3), fam.Date{}, ""},
		{"before every entry", nov(1), fam.Date{}, ""},
	}
	for _, tc := range earlier {
		t.Run(tc.name, func(t *testing.T) {
			date, bleeding, found := earlierAs(t, store, user, user, tc.before)
			if found != (tc.want != fam.Date{}) || date != tc.want || bleeding != tc.bleeding {
				t.Errorf("earlier than %v: found %v, %v %q; want %v %q", tc.before, found, date, bleeding, tc.want, tc.bleeding)
			}
		})
	}

	t.Run("the first entry is the earliest date, not the first saved", func(t *testing.T) {
		if date, found := firstAs(t, store, user, user); !found || date != nov(3) {
			t.Errorf("first entry: found %v, %v; want 3 Nov", found, date)
		}
	})
}

// TestEntryLookbacksAreIsolated is AC-16 for the two lookbacks. B's entries
// are all earlier than A's, so a lookback that reached B's rows would
// answer with one of them.
func TestEntryLookbacksAreIsolated(t *testing.T) {
	pool := testPool(t)
	requireAppRole(t, t.Context(), db.New(pool))
	store := db.NewStore(pool)
	a, b := newStoredUser(t, store), newStoredUser(t, store)
	nov := func(day int) fam.Date { return mustDate(t, 2026, time.November, day) }

	saveBleeding(t, store, b, nov(1), db.BleedingLevelBleeding)
	saveBleeding(t, store, b, nov(4), db.BleedingLevelBleeding)
	saveBleeding(t, store, a, nov(5), db.BleedingLevelNone)

	// A asks about her own history. B's 4 November is the latest entry
	// before A's 5th in the table, and B's 1st the earliest of all.
	if date, _, found := earlierAs(t, store, a, a, nov(5)); found {
		t.Errorf("A's entry before 5 Nov: %v; want none, B's entries are not hers", date)
	}
	if date, found := firstAs(t, store, a, a); !found || date != nov(5) {
		t.Errorf("A's first entry: found %v, %v; want 5 Nov", found, date)
	}

	// A names B. The WHERE matches B's rows; only the policy hides them.
	if date, _, found := earlierAs(t, store, a, b, nov(30)); found {
		t.Errorf("A reads B's entry before 30 Nov: %v", date)
	}
	if date, found := firstAs(t, store, a, b); found {
		t.Errorf("A reads B's first entry: %v", date)
	}

	// And B still sees her own, so the zero rows above are the policy's.
	if date, found := firstAs(t, store, b, b); !found || date != nov(1) {
		t.Errorf("B's first entry: found %v, %v; want 1 Nov", found, date)
	}
}

// TestCycleStartWrites: the switch's two writes. Turning a start on twice
// is one start; turning off a date that isn't one is not an error; each
// write touches its own date only.
func TestCycleStartWrites(t *testing.T) {
	pool := testPool(t)
	requireAppRole(t, t.Context(), db.New(pool))
	store := db.NewStore(pool)
	user := newStoredUser(t, store)
	oct1 := mustDate(t, 2026, time.October, 1)
	nov1 := mustDate(t, 2026, time.November, 1)
	dec1 := mustDate(t, 2026, time.December, 1)

	check := func(when string, want ...fam.Date) {
		t.Helper()
		if got := startsAs(t, store, user, user); !slices.Equal(got, want) {
			t.Errorf("%s: starts %v, want %v", when, got, want)
		}
	}

	for _, d := range []fam.Date{dec1, oct1, nov1} {
		if err := ensureAs(t, store, user, user, d); err != nil {
			t.Fatalf("EnsureCycleStart(%v): %v", d, err)
		}
	}
	check("after three starts", oct1, nov1, dec1)

	if err := ensureAs(t, store, user, user, nov1); err != nil {
		t.Errorf("EnsureCycleStart of a date that is already a start: err = %v, want none", err)
	}
	check("after making 1 Nov a start again", oct1, nov1, dec1)

	if err := deleteAs(t, store, user, user, nov1); err != nil {
		t.Fatalf("DeleteCycleStart(1 Nov): %v", err)
	}
	check("after deleting 1 Nov", oct1, dec1)

	if err := deleteAs(t, store, user, user, nov1); err != nil {
		t.Errorf("DeleteCycleStart of a date that isn't a start: err = %v, want none", err)
	}
	check("after deleting 1 Nov again", oct1, dec1)
}

// TestCycleStartWritesAreIsolated is AC-16 for the two writes. A and B
// both start a cycle on 1 November.
func TestCycleStartWritesAreIsolated(t *testing.T) {
	pool := testPool(t)
	requireAppRole(t, t.Context(), db.New(pool))
	store := db.NewStore(pool)
	a, b := newStoredUser(t, store), newStoredUser(t, store)
	nov1 := mustDate(t, 2026, time.November, 1)
	nov2 := mustDate(t, 2026, time.November, 2)

	if err := ensureAs(t, store, b, b, nov1); err != nil {
		t.Fatalf("B starts a cycle on 1 Nov: %v", err)
	}
	// B already has 1 Nov. A's own start on that date is a new row of A's,
	// not a conflict with B's.
	if err := ensureAs(t, store, a, a, nov1); err != nil {
		t.Fatalf("A starts a cycle on 1 Nov: %v", err)
	}
	if got := startsAs(t, store, a, a); !slices.Equal(got, []fam.Date{nov1}) {
		t.Errorf("A's starts: %v, want [1 Nov]", got)
	}

	// A names B. WITH CHECK refuses the row, both on a date B has, where
	// the conflict could have swallowed it as "already there", and on one
	// she hasn't.
	for _, d := range []fam.Date{nov1, nov2} {
		if err := ensureAs(t, store, a, b, d); sqlState(err) != "42501" {
			t.Errorf("A makes %v a start for B: err = %v, want SQLSTATE 42501 (row-level security)", d, err)
		}
	}

	// A deletes B's start, naming B: no error, and nothing goes. Not B's,
	// which the policy hides, and not A's own on the same date, which only
	// the query's user_id filter keeps out of reach.
	if err := deleteAs(t, store, a, b, nov1); err != nil {
		t.Errorf("A deletes B's start: err = %v, want none", err)
	}
	if got := startsAs(t, store, a, a); !slices.Equal(got, []fam.Date{nov1}) {
		t.Errorf("A's starts after deleting B's: %v, want [1 Nov]", got)
	}
	// A deletes her own: only hers goes.
	if err := deleteAs(t, store, a, a, nov1); err != nil {
		t.Fatalf("A deletes her own start: %v", err)
	}
	if got := startsAs(t, store, a, a); len(got) != 0 {
		t.Errorf("A's starts after deleting hers: %v, want none", got)
	}
	if got := startsAs(t, store, b, b); !slices.Equal(got, []fam.Date{nov1}) {
		t.Errorf("B's starts after A's two deletes: %v, want [1 Nov]", got)
	}
}
