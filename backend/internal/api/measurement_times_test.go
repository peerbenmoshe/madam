package api

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgtype"

	"github.com/peerbenmoshe/madam/backend/internal/db"
)

// The measurement-time routes (docs/tech-stack.md §3, docs/fam-rules.md §4,
// AC-27). The clock is onboardingNow: 22:30 UTC on 13 November 2026, so the
// latest date begun anywhere is 14 November.

// The histories these tests expect, as the API writes them (H1, H2).
const (
	onlyOnboarding = `{"periods":[{"from":null,"to":null,"time":"07:00"}]}`
	aprilChange    = `{"periods":[{"from":null,"to":"2026-03-31","time":"07:00"},{"from":"2026-04-01","to":null,"time":"06:30"}]}`
)

// sendTimes sends a request to the measurement-time routes.
func sendTimes(t *testing.T, router http.Handler, method, path, token, body string) *httptest.ResponseRecorder {
	t.Helper()
	return sendDay(t, router, method, path, token, body, nil)
}

// wantPeriods checks an answer's status and that its body is exactly
// wantJSON.
func wantPeriods(t *testing.T, rec *httptest.ResponseRecorder, wantStatus int, wantJSON string) {
	t.Helper()
	if rec.Code != wantStatus {
		t.Fatalf("status = %d, body %s; want %d", rec.Code, rec.Body.String(), wantStatus)
	}
	if cc := rec.Header().Get("Cache-Control"); cc != "no-store" {
		t.Errorf("Cache-Control = %q, want no-store", cc)
	}
	sameJSON(t, rec.Body.Bytes(), wantJSON)
}

// wantRefusal checks an error answer's status, code and field.
func wantRefusal(t *testing.T, rec *httptest.ResponseRecorder, status int, code, field string) {
	t.Helper()
	got := decodeAPIError(t, rec, status)
	if got.Code != code || got.Field != field {
		t.Errorf("got code %q field %q, want code %q field %q", got.Code, got.Field, code, field)
	}
}

// storedPeriods is id's rows, read straight from the database as her.
func storedPeriods(t *testing.T, store *db.Store, id pgtype.UUID) []db.ListMeasurementTimePeriodsRow {
	t.Helper()
	return readStored(t, store, id).periods
}

// TestMeasurementTimeRefuses is every refusal that needs no account, each
// before the database. It needs no database, so plain `make test` runs it.
func TestMeasurementTimeRefuses(t *testing.T) {
	tests := []struct {
		name         string
		method, path string
		body         string
		status       int
		code, field  string
	}{
		{"not JSON", "POST", "/api/measurement-times", `06:30 from tomorrow`, 400, codeBadRequest, ""},
		{"an unknown field", "POST", "/api/measurement-times", `{"last_date":"2026-11-13","time":"06:30","user_id":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"}`, 400, codeBadRequest, ""},
		{"the time as a number", "POST", "/api/measurement-times", `{"last_date":"2026-11-13","time":630}`, 400, codeBadRequest, ""},
		{"no last date", "POST", "/api/measurement-times", `{"time":"06:30"}`, 422, codeMissingField, fieldLastDate},
		{"no time", "POST", "/api/measurement-times", `{"last_date":"2026-11-13"}`, 422, codeMissingField, fieldTime},
		{"a date written otherwise", "POST", "/api/measurement-times", `{"last_date":"13/11/2026","time":"06:30"}`, 422, codeInvalidDate, fieldLastDate},
		{"no such date", "POST", "/api/measurement-times", `{"last_date":"2026-02-30","time":"06:30"}`, 422, codeInvalidDate, fieldLastDate},
		{"before 2000 (MC9)", "POST", "/api/measurement-times", `{"last_date":"1999-12-31","time":"06:30"}`, 422, codeDateTooEarly, fieldLastDate},
		{"not begun anywhere (MC5)", "POST", "/api/measurement-times", `{"last_date":"2026-11-15","time":"06:30"}`, 422, codeDateInFuture, fieldLastDate},
		{"a time written otherwise", "POST", "/api/measurement-times", `{"last_date":"2026-11-13","time":"6:30"}`, 422, codeInvalidTime, fieldTime},
		{"24:00", "POST", "/api/measurement-times", `{"last_date":"2026-11-13","time":"24:00"}`, 422, codeInvalidTime, fieldTime},
		// The dates come first (fam-rules §4).
		{"a bad date and a bad time", "POST", "/api/measurement-times", `{"last_date":"2026-11-15","time":"6:30"}`, 422, codeDateInFuture, fieldLastDate},
		{"an undo of no date", "DELETE", "/api/measurement-times/latest", ``, 422, codeInvalidDate, fieldFrom},
		{"an undo of no such date", "DELETE", "/api/measurement-times/2026-02-30", ``, 422, codeInvalidDate, fieldFrom},
	}
	router := newRouter(fakeDB{}, untouchedStore{t}, stubAuthenticator{id: stubUserID}, noHook, liveIdentities, testConfig, fakeFrontend, fixedClock)
	for _, tc := range tests {
		t.Run(tc.name, func(t *testing.T) {
			wantRefusal(t, sendTimes(t, router, tc.method, tc.path, "", tc.body), tc.status, tc.code, tc.field)
		})
	}
}

// TestMeasurementTimes is AC-27 through the API: the history, each refusal
// her rows decide, changes, and undo, with what is stored after each.
func TestMeasurementTimes(t *testing.T) {
	s := newOnboardingSetup(t)
	a := newUser(t)
	token := s.token(a)
	onboard(t, s, a, "07:00")

	post := func(body string) *httptest.ResponseRecorder {
		return sendTimes(t, s.router, "POST", "/api/measurement-times", token, body)
	}
	undo := func(from string) *httptest.ResponseRecorder {
		return sendTimes(t, s.router, "DELETE", "/api/measurement-times/"+from, token, "")
	}
	wantStored := func(t *testing.T, wantJSON string) {
		t.Helper()
		wantPeriods(t, sendTimes(t, s.router, "GET", "/api/measurement-times", token, ""), http.StatusOK, wantJSON)
	}

	t.Run("H1: only onboarding's time", func(t *testing.T) {
		wantStored(t, onlyOnboarding)
	})
	t.Run("the same time as onboarding's is refused", func(t *testing.T) {
		wantRefusal(t, post(`{"last_date":"2026-11-13","time":"07:00"}`), http.StatusConflict, codeSameTime, fieldTime)
		wantStored(t, onlyOnboarding)
	})
	t.Run("a change, answered with the history (H2)", func(t *testing.T) {
		wantPeriods(t, post(`{"last_date":"2026-03-31","time":"06:30"}`), http.StatusCreated, aprilChange)
		wantStored(t, aprilChange)
	})
	t.Run("MC1: before the current period", func(t *testing.T) {
		wantRefusal(t, post(`{"last_date":"2026-03-30","time":"07:15"}`), http.StatusConflict, codeBeforeCurrentPeriod, fieldLastDate)
	})
	t.Run("MC6: the time already in effect", func(t *testing.T) {
		wantRefusal(t, post(`{"last_date":"2026-11-13","time":"06:30"}`), http.StatusConflict, codeSameTime, fieldTime)
	})
	t.Run("MC7: the dates come first", func(t *testing.T) {
		wantRefusal(t, post(`{"last_date":"2026-03-30","time":"06:30"}`), http.StatusConflict, codeBeforeCurrentPeriod, fieldLastDate)
		wantStored(t, aprilChange)
	})
	t.Run("MC2: 06:30 for 1 April only", func(t *testing.T) {
		wantPeriods(t, post(`{"last_date":"2026-04-01","time":"07:15"}`), http.StatusCreated,
			`{"periods":[{"from":null,"to":"2026-03-31","time":"07:00"},{"from":"2026-04-01","to":"2026-04-01","time":"06:30"},{"from":"2026-04-02","to":null,"time":"07:15"}]}`)
	})
	t.Run("U2: an earlier change can't be undone", func(t *testing.T) {
		wantRefusal(t, undo("2026-04-01"), http.StatusConflict, codeNotLatest, fieldFrom)
	})
	t.Run("the latest is undone, once", func(t *testing.T) {
		wantPeriods(t, undo("2026-04-02"), http.StatusOK, aprilChange)
		wantRefusal(t, undo("2026-04-02"), http.StatusNotFound, codeNotFound, fieldFrom)
		wantStored(t, aprilChange)
	})
	t.Run("U1, then U4: back to onboarding's, and nothing left to undo", func(t *testing.T) {
		wantPeriods(t, undo("2026-04-01"), http.StatusOK, onlyOnboarding)
		wantRefusal(t, undo("2026-04-01"), http.StatusNotFound, codeNotFound, fieldFrom)
		if got := storedPeriods(t, s.store, a); len(got) != 1 || got[0].ValidFrom.InfinityModifier != pgtype.NegativeInfinity {
			t.Errorf("stored: %+v, want onboarding's -infinity row only", got)
		}
	})
	t.Run("MC4: a last date begun only at UTC+14", func(t *testing.T) {
		wantPeriods(t, post(`{"last_date":"2026-11-14","time":"06:30"}`), http.StatusCreated,
			`{"periods":[{"from":null,"to":"2026-11-14","time":"07:00"},{"from":"2026-11-15","to":null,"time":"06:30"}]}`)
	})
}

// TestMeasurementTimeChangesTheDays is AC-9 at the API: a change applies
// from the day after the last date, and never to the dates before it.
func TestMeasurementTimeChangesTheDays(t *testing.T) {
	s := newOnboardingSetup(t)
	a := newUser(t)
	token := s.token(a)
	onboard(t, s, a, "07:00")
	wantPeriods(t, sendTimes(t, s.router, "POST", "/api/measurement-times", token, `{"last_date":"2026-03-31","time":"06:30"}`),
		http.StatusCreated, aprilChange)

	for _, c := range []struct{ date, want string }{
		{"2026-03-15", "07:00"}, // M1, AC-9
		{"2026-03-31", "07:00"}, // M2
		{"2026-04-01", "06:30"}, // M3
		{"2020-01-01", "07:00"}, // M4
	} {
		rec := sendDay(t, s.router, "GET", "/api/days/"+c.date, token, "", nil)
		if rec.Code != http.StatusOK {
			t.Fatalf("GET %s: status %d, body %s", c.date, rec.Code, rec.Body.String())
		}
		var day struct {
			FixedTime string `json:"fixed_time"`
		}
		if err := json.Unmarshal(rec.Body.Bytes(), &day); err != nil {
			t.Fatalf("GET %s: %v", c.date, err)
		}
		if day.FixedTime != c.want {
			t.Errorf("%s: fixed_time %s, want %s", c.date, day.FixedTime, c.want)
		}
	}
}

// Before onboarding there is no time at all: every route answers 409 and
// writes nothing, with or without a users row.
func TestMeasurementTimesNeedOnboarding(t *testing.T) {
	s := newOnboardingSetup(t)
	a := newUser(t)
	token := s.token(a)
	check := func(t *testing.T) {
		t.Helper()
		for _, rec := range []*httptest.ResponseRecorder{
			sendTimes(t, s.router, "GET", "/api/measurement-times", token, ""),
			sendTimes(t, s.router, "POST", "/api/measurement-times", token, `{"last_date":"2026-11-13","time":"06:30"}`),
			sendTimes(t, s.router, "DELETE", "/api/measurement-times/2026-04-01", token, ""),
		} {
			wantRefusal(t, rec, http.StatusConflict, codeNotOnboarded, "")
		}
		if got := readStored(t, s.store, a); len(got.periods) != 0 {
			t.Errorf("%d periods were written", len(got.periods))
		}
	}
	t.Run("no users row", func(t *testing.T) {
		check(t)
		if userExists(t, s.store, a) {
			t.Errorf("a users row was created")
		}
	})
	t.Run("a users row, not onboarded", func(t *testing.T) {
		if status, _ := getMe(t, s.router, "/api/me", token, nil); status != http.StatusOK {
			t.Fatalf("GET /api/me: %d", status)
		}
		check(t)
	})
}

// TestMeasurementTimeIsolation is AC-16 for the three routes: A and B each
// have a change starting 1 April. Nothing A sends reaches B's rows, and
// nothing about B's rows changes what A's requests do to A's own.
func TestMeasurementTimeIsolation(t *testing.T) {
	s := newOnboardingSetup(t)
	a, b := newUser(t), newUser(t)
	tokenA, tokenB := s.token(a), s.token(b)
	onboard(t, s, a, "07:00")
	onboard(t, s, b, "08:00")
	wantPeriods(t, sendTimes(t, s.router, "POST", "/api/measurement-times", tokenB, `{"last_date":"2026-03-31","time":"06:30"}`),
		http.StatusCreated, `{"periods":[{"from":null,"to":"2026-03-31","time":"08:00"},{"from":"2026-04-01","to":null,"time":"06:30"}]}`)
	bBefore := storedPeriods(t, s.store, b)
	wantBUntouched := func(t *testing.T) {
		t.Helper()
		if got := storedPeriods(t, s.store, b); !reflect.DeepEqual(got, bBefore) {
			t.Errorf("B's periods changed:\n got %+v\nwant %+v", got, bBefore)
		}
	}

	t.Run("A sees only A's", func(t *testing.T) {
		wantPeriods(t, sendTimes(t, s.router, "GET", "/api/measurement-times?user_id="+b.String(), tokenA, ""), http.StatusOK, onlyOnboarding)
	})
	t.Run("A can't undo B's change", func(t *testing.T) {
		wantRefusal(t, sendTimes(t, s.router, "DELETE", "/api/measurement-times/2026-04-01", tokenA, ""), http.StatusNotFound, codeNotFound, fieldFrom)
		wantBUntouched(t)
	})
	t.Run("B's later change doesn't block A's, nor B's time A's", func(t *testing.T) {
		// A's current period is still onboarding's: a last date before 1
		// April is A's to choose, and 06:30 is not A's time.
		wantPeriods(t, sendTimes(t, s.router, "POST", "/api/measurement-times", tokenA, `{"last_date":"2026-03-15","time":"06:30"}`),
			http.StatusCreated, `{"periods":[{"from":null,"to":"2026-03-15","time":"07:00"},{"from":"2026-03-16","to":null,"time":"06:30"}]}`)
		wantBUntouched(t)
	})
	t.Run("B undoes B's, and A's own row on 1 April stays", func(t *testing.T) {
		wantPeriods(t, sendTimes(t, s.router, "POST", "/api/measurement-times", tokenA, `{"last_date":"2026-03-31","time":"07:30"}`),
			http.StatusCreated, `{"periods":[{"from":null,"to":"2026-03-15","time":"07:00"},{"from":"2026-03-16","to":"2026-03-31","time":"06:30"},{"from":"2026-04-01","to":null,"time":"07:30"}]}`)
		aBefore := storedPeriods(t, s.store, a)
		wantPeriods(t, sendTimes(t, s.router, "DELETE", "/api/measurement-times/2026-04-01", tokenB, ""), http.StatusOK,
			`{"periods":[{"from":null,"to":null,"time":"08:00"}]}`)
		if got := storedPeriods(t, s.store, a); !reflect.DeepEqual(got, aBefore) {
			t.Errorf("A's periods changed when B undid hers:\n got %+v\nwant %+v", got, aBefore)
		}
	})
}

// TestMeasurementTimeChangesWaitForEachOther is the lock
// (docs/tech-stack.md §3). A transaction holds A's row and adds 06:30 from
// 1 April, as a first request would. A second request, for a last date of
// 15 March, must wait for it, then see its row: before the current period.
// Without the lock it would read only onboarding's row, pass, and write
// 16 March after 1 April.
func TestMeasurementTimeChangesWaitForEachOther(t *testing.T) {
	s := newOnboardingSetup(t)
	a := newUser(t)
	token := s.token(a)
	onboard(t, s, a, "07:00")

	locked, release, firstDone := make(chan struct{}), make(chan struct{}), make(chan error, 1)
	go func() {
		firstDone <- s.store.InUserTx(t.Context(), a, func(q *db.Queries) error {
			if _, err := q.LockUser(t.Context(), a); err != nil {
				return err
			}
			err := q.AddMeasurementTime(t.Context(), db.AddMeasurementTimeParams{
				UserID:          a,
				ValidFrom:       db.DateToPg(mustFamDate(t, "2026-04-01")),
				MeasurementTime: db.MinutesToPg(6*60 + 30),
			})
			close(locked)
			<-release
			return err
		})
	}()
	<-locked

	second := make(chan *httptest.ResponseRecorder, 1)
	go func() {
		second <- sendTimes(t, s.router, "POST", "/api/measurement-times", token, `{"last_date":"2026-03-15","time":"06:45"}`)
	}()
	select {
	case rec := <-second:
		t.Fatalf("the second change didn't wait for the first: status %d, body %s", rec.Code, rec.Body.String())
	case <-time.After(300 * time.Millisecond):
	}
	close(release)
	if err := <-firstDone; err != nil {
		t.Fatalf("the first change: %v", err)
	}
	wantRefusal(t, <-second, http.StatusConflict, codeBeforeCurrentPeriod, fieldLastDate)
	wantPeriods(t, sendTimes(t, s.router, "GET", "/api/measurement-times", token, ""), http.StatusOK, aprilChange)
}
