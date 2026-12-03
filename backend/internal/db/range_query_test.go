package db_test

import (
	"slices"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgtype"

	"github.com/peerbenmoshe/madam/backend/internal/db"
	"github.com/peerbenmoshe/madam/backend/internal/fam"
)

// ListEntriesInRange, the graph's one read of entries (Slice 6,
// docs/tech-stack.md §3): both ends included, in date order, only its own
// columns, and AC-16 both ways. It runs as the application role.

// saveValues saves an entry for date as owner.
func saveValues(t *testing.T, store *db.Store, owner pgtype.UUID, date fam.Date, v db.EntryValues) {
	t.Helper()
	params, err := v.UpsertParams(owner, date)
	if err != nil {
		t.Fatalf("UpsertParams: %v", err)
	}
	if _, err := upsertAs(t.Context(), store, owner, params); err != nil {
		t.Fatalf("save %v for %s: %v", date, owner, err)
	}
}

// reading is an entry with a temperature at 07:00 and nothing else.
func reading(milliC fam.MilliC) db.EntryValues {
	return db.EntryValues{
		Reading:  &db.Reading{Temperature: milliC, MeasuredAt: 7 * 60},
		Bleeding: db.BleedingLevelNone,
	}
}

// rangeAs runs ListEntriesInRange for owner, from to to, as the user `as`.
func rangeAs(t *testing.T, store *db.Store, as, owner pgtype.UUID, from, to fam.Date) []db.ListEntriesInRangeRow {
	t.Helper()
	var rows []db.ListEntriesInRangeRow
	err := store.InUserTx(t.Context(), as, func(q *db.Queries) error {
		var err error
		rows, err = q.ListEntriesInRange(t.Context(), db.ListEntriesInRangeParams{
			UserID:   owner,
			FromDate: db.DateToPg(from),
			ToDate:   db.DateToPg(to),
		})
		return err
	})
	if err != nil {
		t.Fatalf("ListEntriesInRange(%s, %v, %v) as %s: %v", owner, from, to, as, err)
	}
	return rows
}

// datesOf returns the rows' dates, in the order the rows came.
func datesOf(t *testing.T, rows []db.ListEntriesInRangeRow) []fam.Date {
	t.Helper()
	dates := make([]fam.Date, len(rows))
	for i, row := range rows {
		var err error
		if dates[i], err = db.DateFromPg(row.EntryDate); err != nil {
			t.Fatalf("DateFromPg: %v", err)
		}
	}
	return dates
}

// TestEntriesInRange: one user with entries on 31 October and 1, 3, 5, 7
// and 8 November, saved out of order so the order of saving can't stand in
// for the date. 3 November has no temperature (AC-13's gap) and 5 November
// has every column the range returns.
func TestEntriesInRange(t *testing.T) {
	pool := testPool(t)
	requireAppRole(t, t.Context(), db.New(pool))
	store := db.NewStore(pool)
	user := newStoredUser(t, store)
	nov := func(day int) fam.Date { return mustDate(t, 2026, time.November, day) }
	oct31 := mustDate(t, 2026, time.October, 31)

	milky := db.SecretionCategoryMilky
	note := "slept badly"
	full := reading(36620)
	full.Bleeding = db.BleedingLevelSpotting
	full.SecretionCategory = &milky
	full.Disturbances = []string{"poor_sleep"}
	full.Notes = &note

	saveValues(t, store, user, nov(8), reading(36500))
	saveValues(t, store, user, nov(5), full)
	saveValues(t, store, user, oct31, reading(36400))
	saveValues(t, store, user, nov(1), reading(36300))
	saveValues(t, store, user, nov(7), reading(36700))
	saveValues(t, store, user, nov(3), db.EntryValues{Bleeding: db.BleedingLevelBleeding})

	for _, tc := range []struct {
		name     string
		from, to fam.Date
		want     []fam.Date
	}{
		// 31 October and 8 November sit one day outside each end.
		{"both ends included, nothing past them", nov(1), nov(7), []fam.Date{nov(1), nov(3), nov(5), nov(7)}},
		{"in date order, not saving order", oct31, nov(8), []fam.Date{oct31, nov(1), nov(3), nov(5), nov(7), nov(8)}},
		{"a one-day range", nov(3), nov(3), []fam.Date{nov(3)}},
		{"a range with no entries is empty, not an error", nov(9), nov(30), []fam.Date{}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			if got := datesOf(t, rangeAs(t, store, user, user, tc.from, tc.to)); !slices.Equal(got, tc.want) {
				t.Errorf("%v to %v: %v, want %v", tc.from, tc.to, got, tc.want)
			}
		})
	}

	rows := rangeAs(t, store, user, user, nov(3), nov(5))
	if len(rows) != 2 {
		t.Fatalf("3 to 5 Nov: %d rows, want 2", len(rows))
	}

	t.Run("a day without a temperature is a row with no reading", func(t *testing.T) {
		got := rows[0]
		if got.TemperatureMilliC.Valid || got.MeasuredAt.Valid {
			t.Errorf("3 Nov: temperature %+v, measured at %+v; want both NULL", got.TemperatureMilliC, got.MeasuredAt)
		}
		if got.Bleeding != db.BleedingLevelBleeding {
			t.Errorf("3 Nov: bleeding %q, want %q", got.Bleeding, db.BleedingLevelBleeding)
		}
		if got.Disturbances == nil || len(got.Disturbances) != 0 {
			t.Errorf("3 Nov: disturbances %#v, want an empty list", got.Disturbances)
		}
	})

	t.Run("every column the graph shows comes back", func(t *testing.T) {
		got := rows[1]
		at, err := db.MinutesFromPg(got.MeasuredAt)
		switch {
		case err != nil:
			t.Errorf("5 Nov: measured at %+v: %v", got.MeasuredAt, err)
		case at != 7*60:
			t.Errorf("5 Nov: measured at %v, want 07:00", at)
		}
		if !got.TemperatureMilliC.Valid || got.TemperatureMilliC.Int32 != 36620 {
			t.Errorf("5 Nov: temperature %+v, want 36620", got.TemperatureMilliC)
		}
		if got.Bleeding != db.BleedingLevelSpotting {
			t.Errorf("5 Nov: bleeding %q, want %q", got.Bleeding, db.BleedingLevelSpotting)
		}
		if !got.SecretionCategory.Valid || got.SecretionCategory.SecretionCategory != milky {
			t.Errorf("5 Nov: secretion %+v, want %q", got.SecretionCategory, milky)
		}
		if !slices.Equal(got.Disturbances, []string{"poor_sleep"}) {
			t.Errorf("5 Nov: disturbances %v, want [poor_sleep]", got.Disturbances)
		}
		if !got.Notes.Valid || got.Notes.String != note {
			t.Errorf("5 Nov: notes %+v, want %q", got.Notes, note)
		}
	})
}

// TestEntriesInRangeAreIsolated is AC-16 for the range. A and B both have
// entries on 1 and 5 November, with different temperatures, and B also
// has the 3rd.
func TestEntriesInRangeAreIsolated(t *testing.T) {
	pool := testPool(t)
	requireAppRole(t, t.Context(), db.New(pool))
	store := db.NewStore(pool)
	a, b := newStoredUser(t, store), newStoredUser(t, store)
	nov := func(day int) fam.Date { return mustDate(t, 2026, time.November, day) }

	for _, d := range []fam.Date{nov(1), nov(5)} {
		saveValues(t, store, a, d, reading(36500))
	}
	for _, d := range []fam.Date{nov(1), nov(3), nov(5)} {
		saveValues(t, store, b, d, reading(37000))
	}

	// A asks for her own range: her two days, with her own temperatures,
	// though B has rows on the same dates and one between them.
	own := rangeAs(t, store, a, a, nov(1), nov(7))
	if got := datesOf(t, own); !slices.Equal(got, []fam.Date{nov(1), nov(5)}) {
		t.Errorf("A's range: %v, want [1 Nov, 5 Nov]", got)
	}
	for _, row := range own {
		if row.TemperatureMilliC.Int32 != 36500 {
			t.Errorf("A's range holds %d on %+v, want 36500: B's row", row.TemperatureMilliC.Int32, row.EntryDate)
		}
	}

	// A names B. The WHERE matches B's rows; only the policy hides them.
	// And none of A's own: they are on the same dates, and only the
	// query's user_id filter keeps them out of an answer about B.
	if got := rangeAs(t, store, a, b, nov(1), nov(7)); len(got) != 0 {
		t.Errorf("A reads B's range: %v, want nothing", datesOf(t, got))
	}

	// And B still sees her own, so the empty answer above is the policy's.
	if got := datesOf(t, rangeAs(t, store, b, b, nov(1), nov(7))); !slices.Equal(got, []fam.Date{nov(1), nov(3), nov(5)}) {
		t.Errorf("B's range: %v, want [1 Nov, 3 Nov, 5 Nov]", got)
	}
}
