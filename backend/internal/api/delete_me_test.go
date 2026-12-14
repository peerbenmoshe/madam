package api

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"reflect"
	"testing"

	"github.com/jackc/pgx/v5/pgtype"

	"github.com/peerbenmoshe/madam/backend/internal/db"
)

// recordingIdentities stands in for Supabase. It records each id it is
// asked to delete and, at that moment, whether the user's row was still
// there: through its own transaction, so it sees only what was committed.
type recordingIdentities struct {
	t     *testing.T
	store *db.Store // nil: don't look
	err   error

	ids         []pgtype.UUID
	rowWasThere []bool
}

// Every login exists: the deletion tests create their users through the
// API.
func (r *recordingIdentities) IdentityExists(context.Context, string) (bool, error) {
	return true, nil
}

func (r *recordingIdentities) DeleteIdentity(_ context.Context, id pgtype.UUID) error {
	r.ids = append(r.ids, id)
	if r.store != nil {
		r.rowWasThere = append(r.rowWasThere, userExists(r.t, r.store, id))
	}
	return r.err
}

func deleteMe(t *testing.T, router http.Handler, token string) *httptest.ResponseRecorder {
	t.Helper()
	return sendDay(t, router, http.MethodDelete, "/api/me", token, "", nil)
}

func cycleStartsOf(t *testing.T, store *db.Store, id pgtype.UUID) []pgtype.Date {
	t.Helper()
	var starts []pgtype.Date
	if err := store.InUserTx(t.Context(), id, func(q *db.Queries) error {
		var err error
		starts, err = q.ListCycleStarts(t.Context(), id)
		return err
	}); err != nil {
		t.Fatalf("ListCycleStarts(%s): %v", id, err)
	}
	return starts
}

// withData onboards id with a cycle start, saves an entry and changes the
// measurement time, so it has a row in every table that holds user data.
func withData(t *testing.T, s onboardingSetup, id pgtype.UUID) {
	t.Helper()
	rec := postOnboarding(t, s.router, "/api/onboarding", s.token(id),
		`{"cycle_start_unknown":false,"cycle_start_date":"2026-11-01","measurement_time":"07:00"}`, nil)
	wantOnboarded(t, rec, id)
	if rec := sendDay(t, s.router, http.MethodPut, "/api/days/2026-11-10", s.token(id), entryBody(celsius("3662")), nil); rec.Code != http.StatusOK {
		t.Fatalf("PUT an entry: %d %s", rec.Code, rec.Body.String())
	}
	if rec := sendTimes(t, s.router, "POST", "/api/measurement-times", s.token(id), `{"last_date":"2026-11-05","time":"06:30"}`); rec.Code != http.StatusCreated {
		t.Fatalf("POST a measurement time: %d %s", rec.Code, rec.Body.String())
	}
	if _, found := storedEntry(t, s.store, id, "2026-11-10"); !found || len(cycleStartsOf(t, s.store, id)) != 1 || len(storedPeriods(t, s.store, id)) != 2 {
		t.Fatal("the setup didn't store a row in every table")
	}
}

// wantNothingOf checks that id has no row left in any table: AC-29 at the
// API. internal/db's cascade test covers every table in userTables.
func wantNothingOf(t *testing.T, s onboardingSetup, id pgtype.UUID) {
	t.Helper()
	if userExists(t, s.store, id) {
		t.Error("the users row is still there")
	}
	if _, found := storedEntry(t, s.store, id, "2026-11-10"); found {
		t.Error("the entry is still there")
	}
	if got := cycleStartsOf(t, s.store, id); len(got) != 0 {
		t.Errorf("cycle starts left: %v", got)
	}
	if got := storedPeriods(t, s.store, id); len(got) != 0 {
		t.Errorf("measurement-time periods left: %v", got)
	}
}

// TestDeleteMe is AC-29 at the API, and AC-16 for DELETE /api/me: A's
// request deletes A's rows, then A's identity, and nothing of B's.
func TestDeleteMe(t *testing.T) {
	store := testStore(t)
	ids := &recordingIdentities{t: t, store: store}
	s := newSetupWithIdentities(t, store, ids)
	a, b := newUser(t), newUser(t)
	withData(t, s, a)
	withData(t, s, b)
	bEntry, _ := storedEntry(t, store, b, "2026-11-10")
	bPeriods, bStarts := storedPeriods(t, store, b), cycleStartsOf(t, store, b)

	rec := deleteMe(t, s.router, s.token(a))
	if rec.Code != http.StatusNoContent || rec.Body.Len() != 0 {
		t.Fatalf("DELETE /api/me: %d %q, want 204 and no body", rec.Code, rec.Body.String())
	}
	wantNothingOf(t, s, a)

	if !reflect.DeepEqual(ids.ids, []pgtype.UUID{a}) {
		t.Errorf("identities deleted: %v, want A's only (%s)", ids.ids, a)
	}
	// The order (docs/tech-stack.md §4): her rows were gone, committed,
	// before Supabase was asked.
	if !reflect.DeepEqual(ids.rowWasThere, []bool{false}) {
		t.Errorf("A's row there when the identity was deleted: %v, want [false]", ids.rowWasThere)
	}

	if !userExists(t, store, b) {
		t.Error("B's row is gone")
	}
	if got, found := storedEntry(t, store, b, "2026-11-10"); !found || !reflect.DeepEqual(got, bEntry) {
		t.Errorf("B's entry changed: %+v", got)
	}
	if got := storedPeriods(t, store, b); !reflect.DeepEqual(got, bPeriods) {
		t.Errorf("B's periods changed: %+v", got)
	}
	if got := cycleStartsOf(t, store, b); !reflect.DeepEqual(got, bStarts) {
		t.Errorf("B's cycle starts changed: %v", got)
	}
}

// A login that never onboarded has no row at all; deleting it deletes its
// identity.
func TestDeleteMeBeforeOnboarding(t *testing.T) {
	store := testStore(t)
	ids := &recordingIdentities{t: t, store: store}
	s := newSetupWithIdentities(t, store, ids)
	a := newUser(t)
	if rec := deleteMe(t, s.router, s.token(a)); rec.Code != http.StatusNoContent {
		t.Fatalf("status %d, want 204", rec.Code)
	}
	if !reflect.DeepEqual(ids.ids, []pgtype.UUID{a}) || userExists(t, store, a) {
		t.Errorf("identities deleted %v, row there %v", ids.ids, userExists(t, store, a))
	}
}

// When Supabase fails, her data is already gone: 502, and the same request
// again finishes it.
func TestDeleteMeWhenTheIdentityFails(t *testing.T) {
	store := testStore(t)
	ids := &recordingIdentities{t: t, store: store, err: errors.New("Supabase answered 500")}
	s := newSetupWithIdentities(t, store, ids)
	a := newUser(t)
	withData(t, s, a)

	got := decodeAPIError(t, deleteMe(t, s.router, s.token(a)), http.StatusBadGateway)
	if got.Code != codeIdentityNotDeleted {
		t.Errorf("code %q, want %q", got.Code, codeIdentityNotDeleted)
	}
	wantNothingOf(t, s, a)

	ids.err = nil
	if rec := deleteMe(t, s.router, s.token(a)); rec.Code != http.StatusNoContent {
		t.Fatalf("again: status %d, want 204", rec.Code)
	}
	if !reflect.DeepEqual(ids.ids, []pgtype.UUID{a, a}) {
		t.Errorf("identities deleted: %v, want A twice", ids.ids)
	}
}

// When the database fails nothing was deleted, and Supabase is never asked.
func TestDeleteMeWhenTheDatabaseFails(t *testing.T) {
	ids := &recordingIdentities{t: t}
	router := newRouter(fakeDB{}, failingStore{}, stubAuthenticator{id: stubUserID}, noHook, ids, testConfig, fakeFrontend, fixedClock)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, httptest.NewRequest(http.MethodDelete, "/api/me", nil))
	if got := decodeAPIError(t, rec, http.StatusInternalServerError); got.Code != codeInternal {
		t.Errorf("code %q, want internal", got.Code)
	}
	if len(ids.ids) != 0 {
		t.Errorf("Supabase was asked to delete %v", ids.ids)
	}
}

// Without a token nothing is read, deleted or asked.
func TestDeleteMeNeedsAToken(t *testing.T) {
	ids := &recordingIdentities{t: t}
	router := newRouter(fakeDB{}, untouchedStore{t}, noAuth, noHook, ids, testConfig, fakeFrontend, fixedClock)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, httptest.NewRequest(http.MethodDelete, "/api/me", nil))
	if got := decodeAPIError(t, rec, http.StatusUnauthorized); got.Code != codeUnauthorized {
		t.Errorf("code %q, want unauthorized", got.Code)
	}
	if len(ids.ids) != 0 {
		t.Errorf("Supabase was asked to delete %v", ids.ids)
	}
}
