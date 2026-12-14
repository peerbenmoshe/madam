#!/bin/sh
# Deletes an account for real, end to end (Slice 9, AC-29), on a throwaway
# account made for this run and nothing else. `make browser-check` runs it
# last; it needs `make docker-run` with the default DB=local, and make's
# environment (.env's madam-dev values):
#
#   make browser-check
#
# 1. Makes a user on madam-dev with the admin API: an @example.com
#    address and a random password of letters and digits, confirmed, so
#    no email is sent (tech-stack.md §4).
# 2. Logs in as it and gives it a row in every table through our API: an
#    onboarding with a cycle start, an entry, a time change. Then counts
#    its rows in the local database as the owner (rows-of-user.sql): each
#    table must hold some, so the count after can't be zero by mistake.
# 3. delete-real.mjs deletes it through the Settings screen.
# 4. Counts again: no row in any table. The admin API answers 404 for it.
#
# The secret key can delete anyone's login. It reaches curl through
# stdin, as a config line written by printf (a shell builtin), so it is
# never in any program's arguments, and nothing here prints it. Only the
# throwaway's address and password reach Windows' Node. If anything
# fails halfway, the trap deletes the login and the rows.
set -eu

: "${SUPABASE_URL:?run through make, which reads .env}"
: "${SUPABASE_PUBLISHABLE_KEY:?run through make, which reads .env}"
: "${SUPABASE_SECRET_KEY:?run through make, which reads .env}"
: "${LOCAL_MIGRATE_URL:?run through make}"
# Never production: its URL is in the Makefile, and no DB value points
# at it.
if [ "$SUPABASE_URL" = "${PROD_SUPABASE_URL:-}" ]; then
	echo "STOPPED: SUPABASE_URL is production's" >&2
	exit 1
fi
case $LOCAL_MIGRATE_URL in postgres://*@127.0.0.1:* | postgres://*@localhost:*) ;; *)
	echo "STOPPED: the row count runs on the local database only" >&2
	exit 1
	;;
esac

here=$(cd "$(dirname "$0")" && pwd)
APP=http://localhost:8080
AUTH="$SUPABASE_URL/auth/v1"
tmp=$(mktemp -d)
chmod 700 "$tmp"
user_id=""
gone=no
failed=0

check() { # check <name> <ok: 0 or 1> [detail]
	if [ "$2" = 1 ]; then
		echo "PASS  $1"
	else
		failed=$((failed + 1))
		echo "FAIL  $1${3:+
        got: $3}"
	fi
}
# A request with one secret header (the admin key, or a token), sent
# through curl's config on stdin. The answer's body lands in $tmp/body;
# the status is printed.
with_header() { # with_header <header line> <method> <url> [curl args...]
	h=$1 m=$2 u=$3
	shift 3
	printf 'header = "%s"\n' "$h" | curl -sS -K - -o "$tmp/body" -w '%{http_code}' --max-time 20 -X "$m" "$@" "$u"
}
admin() { with_header "apikey: $SUPABASE_SECRET_KEY" "$@"; }
as_her() { with_header "Authorization: Bearer $token" "$@"; }
# One JSON string field of the last answer, cut with sed (no jq here).
field() { tr -d '\n' <"$tmp/body" | grep -oE "\"$1\":\"[^\"]*\"" | head -1 | sed -E "s/^\"$1\":\"//; s/\"\$//"; }
rows() {
	psql "$LOCAL_MIGRATE_URL" --quiet --no-psqlrc -At -v ON_ERROR_STOP=1 -v id="$user_id" <"$here/rows-of-user.sql"
}

cleanup() {
	if [ -n "$user_id" ] && [ "$gone" != yes ]; then
		s=$(admin DELETE "$AUTH/admin/users/$user_id" || true)
		echo "delete-real.sh: cleanup: the throwaway's login: admin delete answered $s (404: already gone)"
		echo "DELETE FROM users WHERE id = :'id'::uuid;" |
			psql "$LOCAL_MIGRATE_URL" --quiet --no-psqlrc -v ON_ERROR_STOP=1 -v id="$user_id" &&
			echo "delete-real.sh: cleanup: its local rows are deleted"
	fi
	rm -rf "$tmp"
}
trap cleanup EXIT
trap 'exit 1' INT TERM

echo "=== delete-real.sh"
# ---- 1. the throwaway ----
random() { head -c 32 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | cut -c1-"$1"; }
email="delete-check-$(random 10 | tr 'A-Z' 'a-z')@example.com"
# A letter and a digit first, so it always passes the password rules.
password="Aa1$(random 20)"
printf '{"email":"%s","password":"%s","email_confirm":true}' "$email" "$password" >"$tmp/new-user.json"
s=$(admin POST "$AUTH/admin/users" -H 'Content-Type: application/json' --data @"$tmp/new-user.json")
rm -f "$tmp/new-user.json"
user_id=$(field id)
check "a throwaway @example.com user made with the admin API" "$([ "$s" = 200 ] && echo "$user_id" | grep -qE '^[0-9a-f-]{36}$' && echo 1 || echo 0)" "$s"
[ -n "$user_id" ] || exit 1

# ---- 2. its rows, through our API ----
printf '{"email":"%s","password":"%s"}' "$email" "$password" >"$tmp/log-in.json"
s=$(with_header "apikey: $SUPABASE_PUBLISHABLE_KEY" POST "$AUTH/token?grant_type=password" -H 'Content-Type: application/json' --data @"$tmp/log-in.json")
rm -f "$tmp/log-in.json"
token=$(field access_token)
check "it logs in" "$([ "$s" = 200 ] && [ -n "$token" ] && echo 1 || echo 0)" "$s"
J='Content-Type: application/json'
s1=$(as_her POST "$APP/api/onboarding" -H "$J" --data '{"cycle_start_unknown":false,"cycle_start_date":"2026-11-01","measurement_time":"07:00"}')
s2=$(as_her PUT "$APP/api/days/2026-11-10" -H "$J" --data '{"entry":{"temperature":{"hundredths":3662,"unit":"celsius"},"measured_at":"07:00","bleeding":"none","disturbances":[],"symptoms":[]}}')
s3=$(as_her POST "$APP/api/measurement-times" -H "$J" --data '{"last_date":"2026-11-05","time":"06:30"}')
check "onboarded with a start, an entry saved, the time changed: through our API" "$([ "$s1 $s2 $s3" = "200 200 201" ] && echo 1 || echo 0)" "$s1 $s2 $s3"
before=$(rows | tr '\n' ' ')
check "before: a row in every table, counted as the owner" \
	"$([ "$before" = "cycle_starts 1 entries 1 measurement_time_periods 2 users 1 " ] && echo 1 || echo 0)" "$before"

# ---- 3. the deletion, through the Settings screen ----
status=0
MADAM_DELETE_EMAIL=$email MADAM_DELETE_PASSWORD=$password sh "$here/run.sh" "" delete-real.mjs || status=1
check "delete-real.mjs passed" "$([ $status = 0 ] && echo 1 || echo 0)"

# ---- 4. nothing left ----
after=$(rows | tr '\n' ' ')
tables=$(echo "$after" | tr ' ' '\n' | grep -cE '^[a-z_]+$' || true)
check "after: no row in any of its $tables tables, counted as the owner" \
	"$(echo "$after" | grep -qE ' [1-9]' && echo 0 || { [ "$tables" -ge 4 ] && echo 1 || echo 0; })" "$after"
s=$(admin GET "$AUTH/admin/users/$user_id")
check "its login is gone: the admin API answers 404" "$([ "$s" = 404 ] && echo 1 || echo 0)" "$s"
[ "$s" = 404 ] && [ $status = 0 ] && gone=yes

if [ $failed = 0 ]; then echo "ALL CHECKS PASSED"; else echo "$failed CHECK(S) FAILED"; fi
[ $failed = 0 ]
