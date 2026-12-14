package api

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"regexp"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgtype"
)

// Identities is Supabase Auth's side of an account: the identity she logs
// in with, which our database doesn't hold (docs/tech-stack.md §4).
// *SupabaseAdmin implements it.
type Identities interface {
	// DeleteIdentity deletes the user's identity. One that is already
	// gone counts as deleted, so a retry after a lost answer succeeds.
	DeleteIdentity(ctx context.Context, id pgtype.UUID) error
}

// identityTimeout bounds one request to Supabase's admin API.
const identityTimeout = 5 * time.Second

// identityBodyMaxBytes caps how much of Supabase's answer is read: only
// its error code is wanted.
const identityBodyMaxBytes = 4 << 10

// secretKeyPattern is the shape of a Supabase secret key, the mirror of
// publishableKeyPattern.
var secretKeyPattern = regexp.MustCompile(`^sb_secret_[A-Za-z0-9_-]+$`)

// SupabaseAdmin calls Supabase Auth's admin API with the project's secret
// key. It is the first value the server holds that can do anything to
// anyone's account, so it is used for one request only (deleting the
// caller's own identity), and it is never logged, served or put in an
// error.
type SupabaseAdmin struct {
	origin    string // "https://<ref>.supabase.co"
	secretKey string
	client    *http.Client
	timeout   time.Duration // identityTimeout; shorter in tests
}

// NewSupabaseAdmin checks both values. It refuses anything that isn't a
// secret key, a publishable key above all: the two swapped would publish
// the secret key at /api/config, and NewPublicConfig refuses that half.
// The errors never repeat the key.
func NewSupabaseAdmin(supabaseURL, secretKey string, client *http.Client) (*SupabaseAdmin, error) {
	origin, err := supabaseOrigin(supabaseURL)
	if err != nil {
		return nil, err
	}
	switch {
	case secretKey == "":
		return nil, errors.New("secret key is empty")
	case strings.HasPrefix(secretKey, "sb_publishable_"):
		return nil, errors.New("secret key holds a publishable key: are SUPABASE_SECRET_KEY and SUPABASE_PUBLISHABLE_KEY swapped?")
	case !secretKeyPattern.MatchString(secretKey):
		return nil, errors.New(`secret key must start with "sb_secret_" and hold only letters, digits, "_" and "-"`)
	}
	return &SupabaseAdmin{origin: origin, secretKey: secretKey, client: client, timeout: identityTimeout}, nil
}

// DeleteIdentity sends DELETE /auth/v1/admin/users/{id}. As measured on
// madam-dev (docs/tech-stack.md §4, the admin-API spike): the key goes in
// the apikey header alone; a deletion answers 200; a user already gone,
// or one that never existed, answers 404 with error_code user_not_found,
// which counts as deleted. Any other 404 (validation_failed for an id
// that isn't a UUID) and anything else is an error.
func (a *SupabaseAdmin) DeleteIdentity(ctx context.Context, id pgtype.UUID) error {
	if !id.Valid {
		return errors.New("delete identity: no user id")
	}
	ctx, cancel := context.WithTimeout(ctx, a.timeout)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodDelete, a.origin+"/auth/v1/admin/users/"+id.String(), nil)
	if err != nil {
		return fmt.Errorf("delete identity: %w", err)
	}
	req.Header.Set("apikey", a.secretKey)
	resp, err := a.client.Do(req)
	if err != nil {
		// The error names the URL, which holds her id and not the key.
		return fmt.Errorf("delete identity: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()
	code := supabaseErrorCode(resp.Body)
	switch {
	case resp.StatusCode >= 200 && resp.StatusCode < 300:
		return nil
	case resp.StatusCode == http.StatusNotFound && code == "user_not_found":
		return nil
	default:
		return fmt.Errorf("delete identity: Supabase answered %d %q", resp.StatusCode, code)
	}
}

// supabaseErrorCode reads error_code from a Supabase Auth answer, or "" if
// it has none.
func supabaseErrorCode(body io.Reader) string {
	var b struct {
		ErrorCode string `json:"error_code"`
	}
	if err := json.NewDecoder(io.LimitReader(body, identityBodyMaxBytes)).Decode(&b); err != nil {
		return ""
	}
	return b.ErrorCode
}
