package api

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5/pgtype"

	"github.com/peerbenmoshe/madam/backend/internal/db"
)

// UserStore is the handlers' only way to user data: one transaction in which
// Row Level Security sees userID as the requesting user. *db.Store
// implements it.
type UserStore interface {
	InUserTx(ctx context.Context, userID pgtype.UUID, fn func(*db.Queries) error) error
}

// dbTimeout bounds a handler's database work. On a fresh instance it also
// covers opening the first connection. It is well under the server's 10 s
// write timeout, so a slow database becomes our error response, not a cut
// connection.
const dbTimeout = 5 * time.Second

// meResponse is the signed-in user's own account, as the page needs it to
// choose between onboarding and the app.
type meResponse struct {
	ID              string `json:"id"`
	TemperatureUnit string `json:"temperature_unit"`
	// OnboardedAt is null until onboarding is finished (POST /api/onboarding).
	OnboardedAt *time.Time `json:"onboarded_at"`
}

// errIdentityGone: the token is valid, but Supabase has no such login any
// more. errIdentityUnknown: Supabase couldn't say.
var (
	errIdentityGone    = errors.New("the token's login no longer exists")
	errIdentityUnknown = errors.New("could not ask Supabase whether the token's login exists")
)

// ensureUser creates the request's own users row if it has none. A row it
// creates is checked first (docs/tech-stack.md §4): a token outlives its
// login by up to an hour, and a deleted account's other phone must not
// create the account again. When Supabase says the login is gone, the
// error is errIdentityGone and the caller's transaction rolls back. An
// existing row is never checked, so this costs one request per account.
func ensureUser(ctx context.Context, q *db.Queries, id pgtype.UUID, identities Identities, r *http.Request) error {
	created, err := q.EnsureUser(ctx, id)
	if err != nil {
		return fmt.Errorf("ensure the user's row: %w", err)
	}
	if created == 0 {
		return nil
	}
	token, err := bearerToken(r)
	if err != nil {
		// RequireUser read this same header: our bug if it fails here.
		return fmt.Errorf("ensure the user's row: %w", err)
	}
	exists, err := identities.IdentityExists(ctx, token)
	if err != nil {
		return fmt.Errorf("%w: %w", errIdentityUnknown, err)
	}
	if !exists {
		return errIdentityGone
	}
	return nil
}

// writeIdentityFailure answers ensureUser's two refusals, and reports
// whether err was one. A login that is gone is a 401, as a token we refuse
// is, and the page signs out. A Supabase that can't say is a 503, as a
// token we can't check is.
func writeIdentityFailure(ctx context.Context, w http.ResponseWriter, err error) bool {
	switch {
	case errors.Is(err, errIdentityGone):
		slog.InfoContext(ctx, "request not authenticated", "err", err)
		writeError(ctx, w, http.StatusUnauthorized,
			apiError{Code: codeUnauthorized, Message: "a valid access token is required"})
		return true
	case errors.Is(err, errIdentityUnknown):
		slog.WarnContext(ctx, "request could not be authenticated", "err", err)
		writeError(ctx, w, http.StatusServiceUnavailable,
			apiError{Code: codeAuthUnavailable, Message: "the token could not be checked; try again"})
		return true
	}
	return false
}

// handleMe answers GET /api/me with the requesting user's own row, creating
// it first if this is the account's first request (docs/tech-stack.md §4).
// Supabase Auth holds the identity; this row is where our data hangs from.
//
// The id comes from the verified token and nowhere else: nothing in the
// request can name another user.
func handleMe(store UserStore, identities Identities) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), dbTimeout)
		defer cancel()

		id, ok := UserID(ctx)
		if !ok {
			// The route was mounted without RequireUser: our bug.
			slog.ErrorContext(ctx, "me: no user id in the request's context")
			writeInternalError(ctx, w)
			return
		}

		var user db.User
		err := store.InUserTx(ctx, id, func(q *db.Queries) error {
			if err := ensureUser(ctx, q, id, identities, r); err != nil {
				return err
			}
			var err error
			if user, err = q.GetUser(ctx, id); err != nil {
				return fmt.Errorf("read the user's row: %w", err)
			}
			return nil
		})
		if writeIdentityFailure(ctx, w, err) {
			return
		}
		if err != nil {
			// The cause goes to the log only.
			slog.ErrorContext(ctx, "me: database", "err", err)
			writeInternalError(ctx, w)
			return
		}

		writeJSON(ctx, w, http.StatusOK, meResponseFor(user))
	}
}

// meChangeMaxBytes caps PATCH /api/me's body. A valid one is under fifty
// bytes.
const meChangeMaxBytes = 4 << 10

// fieldTemperatureUnit is PATCH /api/me's one field, as errors name it.
const fieldTemperatureUnit = "temperature_unit"

// meChangeRequest is the body of PATCH /api/me. The unit is the only
// setting the account row holds that she may change; an unknown field is
// refused by readJSON.
type meChangeRequest struct {
	TemperatureUnit *string `json:"temperature_unit"`
}

// handlePatchMe answers PATCH /api/me (docs/tech-stack.md §3): it saves
// the unit she sees and types temperatures in, and answers what GET
// /api/me would. Before onboarding there is nothing to show in a unit, and
// this route creates no row, so it is 409 not_onboarded.
func handlePatchMe(store UserStore) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), dbTimeout)
		defer cancel()
		id, ok := UserID(ctx)
		if !ok {
			// The route was mounted without RequireUser: our bug.
			slog.ErrorContext(ctx, "me change: no user id in the request's context")
			writeInternalError(ctx, w)
			return
		}

		var req meChangeRequest
		if !readJSON(w, r, meChangeMaxBytes, &req) {
			return
		}
		if req.TemperatureUnit == nil {
			writeError(ctx, w, http.StatusUnprocessableEntity, apiError{Code: codeMissingField, Field: fieldTemperatureUnit,
				Message: "temperature_unit is required"})
			return
		}
		unit := db.TemperatureUnit(*req.TemperatureUnit)
		if !unit.Valid() {
			writeError(ctx, w, http.StatusUnprocessableEntity, apiError{Code: codeInvalidValue, Field: fieldTemperatureUnit,
				Message: "temperature_unit must be celsius or fahrenheit"})
			return
		}

		var user db.User
		err := store.InUserTx(ctx, id, func(q *db.Queries) error {
			if _, err := onboardedUser(ctx, q, id); err != nil {
				return err
			}
			if err := q.SetTemperatureUnit(ctx, db.SetTemperatureUnitParams{TemperatureUnit: unit, ID: id}); err != nil {
				return fmt.Errorf("set the unit: %w", err)
			}
			var err error
			if user, err = q.GetUser(ctx, id); err != nil {
				return fmt.Errorf("read the user's row: %w", err)
			}
			return nil
		})
		if errors.Is(err, errNotOnboarded) {
			writeError(ctx, w, http.StatusConflict,
				apiError{Code: codeNotOnboarded, Message: "the account hasn't onboarded; nothing was changed"})
			return
		}
		if err != nil {
			slog.ErrorContext(ctx, "me change: database", "err", err)
			writeInternalError(ctx, w)
			return
		}
		writeJSON(ctx, w, http.StatusOK, meResponseFor(user))
	}
}

// meResponseFor turns the user's row into what the page is told. It leaves
// cycle_start_unknown out on purpose: what that answer means for a cycle day
// ("?" or blank) is worked out here, in Go, never by the page
// (docs/tech-stack.md §1.3).
func meResponseFor(user db.User) meResponse {
	res := meResponse{ID: user.ID.String(), TemperatureUnit: string(user.TemperatureUnit)}
	if user.OnboardedAt.Valid {
		res.OnboardedAt = &user.OnboardedAt.Time
	}
	return res
}

// writeJSON sends v as the response body. A value that can't be encoded is
// our bug: it is logged and answered as a 500 in the API's error shape.
func writeJSON(ctx context.Context, w http.ResponseWriter, status int, v any) {
	body, err := json.Marshal(v)
	if err != nil {
		slog.ErrorContext(ctx, "encode response", "err", err)
		status, body = http.StatusInternalServerError, []byte(internalErrorJSON)
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_, _ = w.Write(body)
}

// deleteMeTimeout bounds all of DELETE /api/me: the database (dbTimeout)
// and Supabase (identityTimeout) together, under the server's 10 s write
// timeout, so a slow Supabase is our 502, not a cut connection.
const deleteMeTimeout = 8 * time.Second

// handleDeleteMe answers DELETE /api/me: it deletes the account, in the
// order docs/tech-stack.md §4 decides.
//
//  1. Her users row, in its own transaction, committed. The cascade takes
//     every row of hers in every table (docs/data-model.md §8.8). If this
//     fails nothing was deleted: 500.
//  2. Her identity at Supabase. If this fails her data is gone and her
//     login isn't: 502 identity_not_deleted. The same request again
//     deletes no row, which is fine, and then the identity.
//  3. 204.
//
// The other order could leave health data with no login to delete it
// with. The id is the verified token's: a request can only delete itself.
func handleDeleteMe(store UserStore, identities Identities) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), deleteMeTimeout)
		defer cancel()
		id, ok := UserID(ctx)
		if !ok {
			// The route was mounted without RequireUser: our bug.
			slog.ErrorContext(ctx, "me delete: no user id in the request's context")
			writeInternalError(ctx, w)
			return
		}

		dbCtx, dbCancel := context.WithTimeout(ctx, dbTimeout)
		err := store.InUserTx(dbCtx, id, func(q *db.Queries) error {
			if err := q.DeleteUser(dbCtx, id); err != nil {
				return fmt.Errorf("delete the user's row: %w", err)
			}
			return nil
		})
		dbCancel()
		if err != nil {
			slog.ErrorContext(ctx, "me delete: database", "err", err)
			writeInternalError(ctx, w)
			return
		}

		if err := identities.DeleteIdentity(ctx, id); err != nil {
			slog.ErrorContext(ctx, "me delete: identity", "err", err)
			writeError(ctx, w, http.StatusBadGateway, apiError{Code: codeIdentityNotDeleted,
				Message: "the account's data was deleted, but its login wasn't; send the same request again"})
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}
}
