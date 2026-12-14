package api

import (
	"context"
	"errors"
	"net/http"
	"testing"

	"github.com/jackc/pgx/v5/pgtype"
)

// checkingIdentities answers IdentityExists as set, and counts the
// questions. Deleting always succeeds.
type checkingIdentities struct {
	exists bool
	err    error
	checks int
}

func (c *checkingIdentities) IdentityExists(context.Context, string) (bool, error) {
	c.checks++
	return c.exists, c.err
}

func (c *checkingIdentities) DeleteIdentity(context.Context, pgtype.UUID) error { return nil }

// A token outlives its login (docs/tech-stack.md §4): when a request would
// create the caller's row, Supabase is asked first. GET /api/me and POST
// /api/onboarding are the two that create one.
func TestFirstRequestChecksTheLogin(t *testing.T) {
	store := testStore(t)
	onboardBody := `{"cycle_start_unknown":true,"measurement_time":"07:00"}`
	for _, route := range []struct {
		name string
		send func(s onboardingSetup, token string) int
	}{
		{"GET /api/me", func(s onboardingSetup, token string) int {
			status, _ := getMe(t, s.router, "/api/me", token, nil)
			return status
		}},
		{"POST /api/onboarding", func(s onboardingSetup, token string) int {
			return postOnboarding(t, s.router, "/api/onboarding", token, onboardBody, nil).Code
		}},
	} {
		t.Run(route.name+": a login that is gone creates nothing, 401", func(t *testing.T) {
			ids := &checkingIdentities{exists: false}
			s := newSetupWithIdentities(t, store, ids)
			a := newUser(t)
			if got := route.send(s, s.token(a)); got != http.StatusUnauthorized {
				t.Errorf("status %d, want 401", got)
			}
			if userExists(t, store, a) || ids.checks != 1 {
				t.Errorf("row created: %v; Supabase asked %d times, want once", userExists(t, store, a), ids.checks)
			}
		})
		t.Run(route.name+": Supabase can't say, creates nothing, 503", func(t *testing.T) {
			ids := &checkingIdentities{err: errors.New("unreachable")}
			s := newSetupWithIdentities(t, store, ids)
			a := newUser(t)
			if got := route.send(s, s.token(a)); got != http.StatusServiceUnavailable {
				t.Errorf("status %d, want 503", got)
			}
			if userExists(t, store, a) {
				t.Error("the row was created")
			}
		})
		t.Run(route.name+": a login that exists creates the row, asked once", func(t *testing.T) {
			ids := &checkingIdentities{exists: true}
			s := newSetupWithIdentities(t, store, ids)
			a := newUser(t)
			if got := route.send(s, s.token(a)); got != http.StatusOK {
				t.Errorf("status %d, want 200", got)
			}
			if !userExists(t, store, a) || ids.checks != 1 {
				t.Errorf("row created: %v; asked %d times, want once", userExists(t, store, a), ids.checks)
			}
			// An existing row is never checked again: one question per
			// account.
			ids.exists = false
			if status, _ := getMe(t, s.router, "/api/me", s.token(a), nil); status != http.StatusOK || ids.checks != 1 {
				t.Errorf("with a row: status %d after %d questions, want 200 and still one", status, ids.checks)
			}
		})
	}
}

// AC-29's other phone: after DELETE /api/me, the same still-valid token
// can't create the account again.
func TestDeletedAccountStaysDeleted(t *testing.T) {
	store := testStore(t)
	ids := &checkingIdentities{exists: true}
	s := newSetupWithIdentities(t, store, ids)
	a := newUser(t)
	token := s.token(a)
	onboard(t, s, a, "07:00")
	if rec := deleteMe(t, s.router, token); rec.Code != http.StatusNoContent {
		t.Fatalf("DELETE /api/me: %d", rec.Code)
	}
	ids.exists = false // what Supabase now says of her token
	if status, _ := getMe(t, s.router, "/api/me", token, nil); status != http.StatusUnauthorized {
		t.Errorf("GET /api/me with her old token: %d, want 401", status)
	}
	if userExists(t, store, a) {
		t.Error("her row was created again")
	}
}
