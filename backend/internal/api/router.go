// Package api is the HTTP layer: routing, handlers and middleware.
// It translates HTTP to and from the rest of the app and holds no domain logic.
package api

import (
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
)

// NewRouter builds the application's HTTP handler. Everything under /api/ is
// the API; every other GET or HEAD goes to frontend, the embedded app
// (internal/web).
//
// db answers the health check, users is the way to user data, auth says
// which user a request is for, signUpHook answers Supabase Auth's "before
// user created" hook, and cfg is what the page is told about Supabase. In
// the server, db and users are the same *db.Store.
func NewRouter(db Pinger, users UserStore, auth Authenticator, signUpHook http.Handler, identities Identities, cfg PublicConfig, frontend http.Handler) http.Handler {
	return newRouter(db, users, auth, signUpHook, identities, cfg, frontend, time.Now)
}

// newRouter is NewRouter with the clock as an argument, so tests choose the
// instant: which dates count as future depends on it (docs/fam-rules.md
// §9.1). The server's clock is time.Now.
func newRouter(db Pinger, users UserStore, auth Authenticator, signUpHook http.Handler, identities Identities, cfg PublicConfig, frontend http.Handler, now func() time.Time) http.Handler {
	r := chi.NewRouter()

	r.Use(middleware.RequestID)
	r.Use(middleware.Recoverer)
	r.Use(securityHeaders(cfg.supabaseOrigin))

	r.Route("/api", func(r chi.Router) {
		r.Use(noStore)

		// An unknown API path is a 404 in the API's error shape, never the
		// app's page: a client expecting JSON must not get "200 text/html",
		// and a mistyped route must not look like success. chi gives a
		// mounted router its parent's NotFound handler when it has none of
		// its own, so this one is set explicitly, whatever the parent ever
		// does.
		//
		// A wrong method on a real path stays chi's own 405: it sets the
		// Allow header, which a handler of ours would have to work out.
		r.NotFound(func(w http.ResponseWriter, r *http.Request) {
			writeError(r.Context(), w, http.StatusNotFound, apiError{Code: codeNotFound, Message: "no such API path"})
		})

		// Not the conventional /healthz: Cloud Run reserves some paths ending
		// in "z" and never forwards them to the container.
		r.Get("/health", handleHealth(db, healthTimeout))

		// Public: the page asks before anyone is signed in.
		r.Get("/config", handleConfig(cfg))

		// Called by Supabase Auth, not by a browser, so it can't be behind
		// RequireUser: the handler checks Supabase's signature itself, before
		// anything else (hook.go). It touches no user data.
		r.Post("/hooks/before-user-created", signUpHook.ServeHTTP)

		// Every route that touches user data goes in this group, behind
		// RequireUser: without a valid token nothing in it runs.
		r.Group(func(r chi.Router) {
			r.Use(RequireUser(auth))

			r.Get("/me", handleMe(users, identities))
			// Her unit (Settings, Slice 9). The only setting on her row.
			r.Patch("/me", handlePatchMe(users))
			// Delete the account: her rows, then her login (Slice 9).
			r.Delete("/me", handleDeleteMe(users, identities))
			r.Post("/onboarding", handleOnboarding(users, identities, now))

			// A day is addressed by its date, YYYY-MM-DD. The user is
			// never in the path: it comes from the token.
			// The graph reads a range of days at once (days.go).
			r.Get("/days", handleGetRange(users, now))
			// Where every cycle begins and ends (cycles.go).
			r.Get("/cycles", handleGetCycles(users))
			r.Get("/days/{date}", handleGetDay(users, now))
			r.Put("/days/{date}", handlePutDay(users, now))
			r.Delete("/days/{date}/entry", handleDeleteEntry(users, now))
			// The fixed measurement time: its history, a change, and
			// undo of the latest change, named by its first date
			// (measurement_times.go).
			r.Get("/measurement-times", handleGetMeasurementTimes(users))
			r.Post("/measurement-times", handlePostMeasurementTime(users, now))
			r.Delete("/measurement-times/{from}", handleDeleteMeasurementTime(users))
		})
	})

	r.Get("/*", frontend.ServeHTTP)
	r.Head("/*", frontend.ServeHTTP)

	return r
}
