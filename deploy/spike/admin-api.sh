#!/bin/sh
# Spike (Slice 9, never merged): Supabase's admin API with an sb_secret_
# key, on madam-dev (docs/tech-stack.md §4, "Measured before the handler is
# built"). Run by `make spike-admin-api`, which takes the key from .env:
# this script never prints it, and redacts every token it gets.
#
# It answers:
#   1. which header the admin API reads an sb_secret_ key from;
#   2. what DELETE /auth/v1/admin/users/{id} answers for an existing user,
#      for one just deleted, and for an id that never existed;
#   3. what a deleted user's still-valid token gets from /auth/v1/user;
#   4. what its refresh token gets;
# and the access token's lifetime on madam-dev.
#
# It creates one throwaway user (an @example.com address, no email sent)
# and deletes it; a trap deletes it on any exit.
set -u
: "${SUPABASE_URL:?}" "${SUPABASE_PUBLISHABLE_KEY:?}" "${SUPABASE_SECRET_KEY:?}"
case "$SUPABASE_SECRET_KEY" in sb_secret_*) ;; *) echo "the secret key doesn't start with sb_secret_" >&2; exit 1 ;; esac

AUTH="$SUPABASE_URL/auth/v1"
tmp=$(mktemp -d)
user_id=""
deleted=no
cleanup() {
	if [ -n "$user_id" ] && [ "$deleted" = no ]; then
		curl -s -o /dev/null -X DELETE -H "apikey: $SUPABASE_SECRET_KEY" -H "Authorization: Bearer $SUPABASE_SECRET_KEY" "$AUTH/admin/users/$user_id"
		echo "(cleanup: deleted the throwaway user)"
	fi
	rm -rf "$tmp"
}
trap cleanup EXIT

# call METHOD URL [curl args...]: the status code; the body in $tmp/body.
call() {
	m=$1 u=$2
	shift 2
	curl -s -o "$tmp/body" -w '%{http_code} %{time_total}s' --max-time 15 -X "$m" "$@" "$u"
}
# The body with every token redacted, on one line, cut at 300 characters.
shown() { tr -d '\n' <"$tmp/body" | sed -E 's/"(access_token|refresh_token|provider_token)":"[^"]*"/"\1":"…"/g' | cut -c1-300; }
# The first value of a key in the body, a string or a number.
field() { tr -d '\n' <"$tmp/body" | grep -oE "\"$1\":(\"[^\"]*\"|[0-9]+)" | head -1 | sed -E "s/^\"$1\":\"?//; s/\"\$//"; }

echo "== 1. which header carries the secret key (a read; bodies not shown)"
echo "apikey only:                   $(call GET "$AUTH/admin/users?per_page=1" -H "apikey: $SUPABASE_SECRET_KEY")"
echo "Authorization: Bearer only:    $(call GET "$AUTH/admin/users?per_page=1" -H "Authorization: Bearer $SUPABASE_SECRET_KEY")"
echo "both:                          $(call GET "$AUTH/admin/users?per_page=1" -H "apikey: $SUPABASE_SECRET_KEY" -H "Authorization: Bearer $SUPABASE_SECRET_KEY")"
echo "publishable key as apikey:     $(call GET "$AUTH/admin/users?per_page=1" -H "apikey: $SUPABASE_PUBLISHABLE_KEY")  $(shown)"

echo "== creating the throwaway user"
email="spike-$(head -c 6 /dev/urandom | od -An -tx1 | tr -d ' \n')@example.com"
password="Aa1$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | cut -c1-20)"
echo "create (apikey only):          $(call POST "$AUTH/admin/users" -H "apikey: $SUPABASE_SECRET_KEY" -H 'Content-Type: application/json' \
	--data "{\"email\":\"$email\",\"password\":\"$password\",\"email_confirm\":true}")"
user_id=$(field id)
echo "user id: ${user_id:-(none)}"
[ -n "$user_id" ] || { shown; exit 1; }

echo "== logging in as it"
echo "password grant:                $(call POST "$AUTH/token?grant_type=password" -H "apikey: $SUPABASE_PUBLISHABLE_KEY" -H 'Content-Type: application/json' \
	--data "{\"email\":\"$email\",\"password\":\"$password\"}")"
access=$(field access_token)
refresh=$(field refresh_token)
echo "expires_in: $(field expires_in)  token_type: $(field token_type)"
[ -n "$access" ] || { shown; exit 1; }
echo "GET /user before deletion:     $(call GET "$AUTH/user" -H "apikey: $SUPABASE_PUBLISHABLE_KEY" -H "Authorization: Bearer $access")  id matches: $([ "$(field id)" = "$user_id" ] && echo yes || echo no)"

echo "== 2. deleting"
echo "DELETE (apikey only):          $(call DELETE "$AUTH/admin/users/$user_id" -H "apikey: $SUPABASE_SECRET_KEY")  $(shown)"
deleted=yes
echo "DELETE again:                  $(call DELETE "$AUTH/admin/users/$user_id" -H "apikey: $SUPABASE_SECRET_KEY")  $(shown)"
echo "DELETE, an id never used:      $(call DELETE "$AUTH/admin/users/00000000-0000-4000-8000-$(head -c 6 /dev/urandom | od -An -tx1 | tr -d ' \n')" -H "apikey: $SUPABASE_SECRET_KEY")  $(shown)"
echo "DELETE, not a uuid:            $(call DELETE "$AUTH/admin/users/not-a-uuid" -H "apikey: $SUPABASE_SECRET_KEY")  $(shown)"

echo "== 3. the deleted user's token"
echo "GET /user, old access token:   $(call GET "$AUTH/user" -H "apikey: $SUPABASE_PUBLISHABLE_KEY" -H "Authorization: Bearer $access")  $(shown)"
echo "== 4. its refresh token"
echo "refresh grant:                 $(call POST "$AUTH/token?grant_type=refresh_token" -H "apikey: $SUPABASE_PUBLISHABLE_KEY" -H 'Content-Type: application/json' \
	--data "{\"refresh_token\":\"$refresh\"}")  $(shown)"
echo "== done"
