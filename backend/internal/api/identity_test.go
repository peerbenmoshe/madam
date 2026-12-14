package api

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

const (
	testSecretKey      = "sb_secret_test-KEY_1"
	testPublishableKey = "sb_publishable_test-KEY_2"
)

func TestNewSupabaseAdminRefuses(t *testing.T) {
	for _, tc := range []struct {
		name, url, key, want string
	}{
		{"no key", testSupabaseURL, "", "empty"},
		{"the publishable key", testSupabaseURL, "sb_publishable_abc123", "swapped"},
		{"a legacy JWT key", testSupabaseURL, "eyJhbGciOiJIUzI1NiJ9.e30.sig", `"sb_secret_"`},
		{"a space in it", testSupabaseURL, "sb_secret_abc def", `"sb_secret_"`},
		{"the prefix alone", testSupabaseURL, "sb_secret_", `"sb_secret_"`},
		{"not https", "http://project.example", testSecretKey, "supabase url"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			_, err := NewSupabaseAdmin(tc.url, tc.key, "sb_publishable_x", http.DefaultClient)
			if err == nil || !strings.Contains(err.Error(), tc.want) {
				t.Fatalf("err = %v, want one saying %s", err, tc.want)
			}
			// The message may name the prefix; never a key's own characters.
			if len(tc.key) > len("sb_secret_") && strings.Contains(err.Error(), tc.key) {
				t.Errorf("the error repeats the key: %v", err)
			}
		})
	}
	if _, err := NewSupabaseAdmin(testSupabaseURL, testSecretKey, "sb_publishable_x", http.DefaultClient); err != nil {
		t.Errorf("a secret key: %v", err)
	}
}

// supabaseStub answers the admin API's delete as the spike measured
// Supabase answering, and records what it was sent.
type supabaseStub struct {
	status int
	body   string
	wait   bool // answer only once the request is given up

	calls                               int
	method, path, apikey, authorization string
}

func newSupabaseStub(t *testing.T, stub *supabaseStub) *SupabaseAdmin {
	t.Helper()
	srv := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		stub.calls++
		stub.method, stub.path = r.Method, r.URL.Path
		stub.apikey, stub.authorization = r.Header.Get("apikey"), r.Header.Get("Authorization")
		if stub.wait {
			<-r.Context().Done()
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(stub.status)
		_, _ = io.WriteString(w, stub.body)
	}))
	t.Cleanup(srv.Close)
	a, err := NewSupabaseAdmin(srv.URL, testSecretKey, testPublishableKey, srv.Client())
	if err != nil {
		t.Fatalf("NewSupabaseAdmin: %v", err)
	}
	return a
}

func TestDeleteIdentity(t *testing.T) {
	for _, tc := range []struct {
		name   string
		status int
		body   string
		ok     bool
	}{
		{"deleted: 200 {}", 200, `{}`, true},
		{"deleted: any 2xx", 204, ``, true},
		{"already gone: 404 user_not_found", 404, `{"code":404,"error_code":"user_not_found","msg":"User not found"}`, true},
		{"404 for another reason", 404, `{"code":404,"error_code":"validation_failed","msg":"user_id must be an UUID"}`, false},
		{"404 without a code", 404, `not json`, false},
		{"the key refused", 401, `{"code":401,"error_code":"no_authorization"}`, false},
		{"Supabase failing", 500, `{"code":500}`, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			stub := &supabaseStub{status: tc.status, body: tc.body}
			err := newSupabaseStub(t, stub).DeleteIdentity(t.Context(), stubUserID)
			if (err == nil) != tc.ok {
				t.Fatalf("err = %v, want ok = %v", err, tc.ok)
			}
			if err != nil && strings.Contains(err.Error(), testSecretKey) {
				t.Errorf("the error repeats the key: %v", err)
			}
			if stub.calls != 1 || stub.method != http.MethodDelete || stub.path != "/auth/v1/admin/users/"+stubUserID.String() {
				t.Errorf("sent %d × %s %s, want one DELETE /auth/v1/admin/users/%s", stub.calls, stub.method, stub.path, stubUserID)
			}
			// The spike: the key goes in apikey alone.
			if stub.apikey != testSecretKey || stub.authorization != "" {
				t.Errorf("apikey %q, Authorization %q; want the key in apikey only", stub.apikey, stub.authorization)
			}
		})
	}
}

func TestDeleteIdentityGivesUp(t *testing.T) {
	t.Run("after its own timeout", func(t *testing.T) {
		stub := &supabaseStub{wait: true}
		a := newSupabaseStub(t, stub)
		a.timeout = 50 * time.Millisecond
		start := time.Now()
		if err := a.DeleteIdentity(context.Background(), stubUserID); err == nil {
			t.Fatal("no error from a Supabase that never answers")
		}
		if d := time.Since(start); d > 2*time.Second {
			t.Errorf("gave up after %v, want about 50ms", d)
		}
	})
	t.Run("when Supabase can't be reached", func(t *testing.T) {
		srv := httptest.NewTLSServer(http.NotFoundHandler())
		a, err := NewSupabaseAdmin(srv.URL, testSecretKey, testPublishableKey, srv.Client())
		if err != nil {
			t.Fatal(err)
		}
		srv.Close()
		if err := a.DeleteIdentity(t.Context(), stubUserID); err == nil || strings.Contains(err.Error(), testSecretKey) {
			t.Errorf("err = %v, want an error without the key", err)
		}
	})
	t.Run("without a user id, nothing is sent", func(t *testing.T) {
		stub := &supabaseStub{status: 200, body: `{}`}
		a := newSupabaseStub(t, stub)
		var none = stubUserID
		none.Valid = false
		if err := a.DeleteIdentity(t.Context(), none); err == nil || stub.calls != 0 {
			t.Errorf("err = %v after %d calls, want an error and none", err, stub.calls)
		}
	})
}

func TestIdentityExists(t *testing.T) {
	for _, tc := range []struct {
		name   string
		status int
		body   string
		exists bool
		ok     bool
	}{
		{"the login exists: 200", 200, `{"id":"11111111-1111-1111-1111-111111111111"}`, true, true},
		{"deleted: 403 user_not_found", 403, `{"code":403,"error_code":"user_not_found","msg":"User from sub claim in JWT does not exist"}`, false, true},
		{"its session ended: 403 session_not_found", 403, `{"code":403,"error_code":"session_not_found"}`, false, true},
		{"the token refused: 401", 401, `{"code":401,"error_code":"bad_jwt"}`, false, true},
		{"Supabase failing", 500, `{"code":500}`, false, false},
		{"an answer we don't know", 404, `{}`, false, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			stub := &supabaseStub{status: tc.status, body: tc.body}
			exists, err := newSupabaseStub(t, stub).IdentityExists(t.Context(), "the-callers-token")
			if exists != tc.exists || (err == nil) != tc.ok {
				t.Fatalf("got %v, %v; want %v, ok = %v", exists, err, tc.exists, tc.ok)
			}
			if stub.calls != 1 || stub.method != http.MethodGet || stub.path != "/auth/v1/user" {
				t.Errorf("sent %d × %s %s, want one GET /auth/v1/user", stub.calls, stub.method, stub.path)
			}
			// About oneself: the caller's token, and the publishable key,
			// never the secret one.
			if stub.apikey != testPublishableKey || stub.authorization != "Bearer the-callers-token" {
				t.Errorf("apikey %q, Authorization %q; want the publishable key and the caller's token", stub.apikey, stub.authorization)
			}
			if err != nil && strings.Contains(err.Error(), testSecretKey) {
				t.Errorf("the error repeats the key: %v", err)
			}
		})
	}
}

func TestIdentityExistsGivesUp(t *testing.T) {
	stub := &supabaseStub{wait: true}
	a := newSupabaseStub(t, stub)
	a.checkTimeout = 50 * time.Millisecond
	start := time.Now()
	if exists, err := a.IdentityExists(context.Background(), "t"); exists || err == nil {
		t.Fatalf("got %v, %v from a Supabase that never answers; want false and an error", exists, err)
	}
	if d := time.Since(start); d > 2*time.Second {
		t.Errorf("gave up after %v, want about 50ms", d)
	}
	if identityCheckTimeout >= dbTimeout {
		t.Errorf("identityCheckTimeout %v must be shorter than dbTimeout %v, so the rollback has time", identityCheckTimeout, dbTimeout)
	}
}
