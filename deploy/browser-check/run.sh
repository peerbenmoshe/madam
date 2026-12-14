#!/bin/sh
# Runs the browser checks against a running server, from WSL, using the
# Chrome and Node installed on the Windows side. See README.md.
#
#   sh deploy/browser-check/run.sh                       # http://localhost:8080
#   sh deploy/browser-check/run.sh https://example.app   # another server
#   make browser-check                                   # also the real pass
#   sh deploy/browser-check/run.sh "" onboarding.mjs     # one script only
#
# Screenshots end up in deploy/browser-check/screenshots/ (gitignored).
set -eu

base=${1:-http://localhost:8080}
[ -n "$base" ] || base=http://localhost:8080
# One script only, by its file name; empty for all of them.
only=${2:-}
here=$(cd "$(dirname "$0")" && pwd)

# Chrome's debugging port listens on Windows' own localhost, which WSL can't
# reach, so the scripts must run under Windows' Node, from a Windows folder.
wintemp=$(cmd.exe /c "echo %TEMP%" 2>/dev/null | tr -d '\r')
work="$(wslpath -u "$wintemp")/madam-browser-check"
rm -rf "$work"
mkdir -p "$work"
cp "$here"/*.mjs "$work"/

status=0
for script in auth-screens.mjs auth-first-use.mjs onboarding.mjs day.mjs chart.mjs graph.mjs cycle.mjs stats.mjs settings.mjs; do
	[ -z "$only" ] || [ "$only" = "$script" ] || continue
	echo "=== $script"
	# cmd.exe needs a Windows folder as its working directory. Its exit
	# status doesn't survive the pipe, so the last line decides.
	out=$(cd "$work" && cmd.exe /c "node $script . $base" 2>&1 | tr -d '\r')
	printf '%s\n' "$out"
	printf '%s\n' "$out" | grep -q "ALL CHECKS PASSED" || status=1
done

# The real passes need a test account (README.md). Its email and password
# reach Windows' Node through the environment: WSLENV names the variables
# WSL hands to a Windows program. They are never put on a command line.
# onboarding-real.mjs needs an account that hasn't onboarded, which
# `make browser-check` gives it; day-real.mjs onboards one itself if
# needed, so it can also run alone. cycle-real.mjs, stats-real.mjs and
# settings-real.mjs each need an account with no rows at all, so they run
# only when named, as `make browser-check` does after deleting them a
# second, a third and a fourth time. delete-real.mjs deletes the account
# it logs in as, so it gets a throwaway's address and password instead,
# from delete-real.sh, which `make browser-check` runs last; it also gets
# the test account's address, to refuse it.
for script in onboarding-real.mjs day-real.mjs graph-real.mjs cycle-real.mjs stats-real.mjs settings-real.mjs delete-real.mjs; do
	[ -z "$only" ] || [ "$only" = "$script" ] || continue
	case $script in cycle-real.mjs | stats-real.mjs | settings-real.mjs | delete-real.mjs) [ "$only" = "$script" ] || continue ;; esac
	if [ "$script" = delete-real.mjs ]; then
		account="${MADAM_DELETE_EMAIL:-}" secret="${MADAM_DELETE_PASSWORD:-}"
		names=MADAM_DELETE_EMAIL:MADAM_DELETE_PASSWORD:MADAM_CHECK_EMAIL
	else
		account="${MADAM_CHECK_EMAIL:-}" secret="${MADAM_CHECK_PASSWORD:-}"
		names=MADAM_CHECK_EMAIL:MADAM_CHECK_PASSWORD
	fi
	if [ -z "$account" ] || [ -z "$secret" ]; then
		echo "=== $script: skipped (no account in the environment; see \"The test account\" in README.md)"
		continue
	fi
	echo "=== $script"
	out=$(cd "$work" && WSLENV="$names${WSLENV:+:$WSLENV}" \
		cmd.exe /c "node $script . $base" 2>&1 | tr -d '\r')
	printf '%s\n' "$out"
	printf '%s\n' "$out" | grep -q "ALL CHECKS PASSED" || status=1
done

mkdir -p "$here/screenshots"
cp "$work"/*.png "$here/screenshots"/ 2>/dev/null || true
# The scripts' Chrome profiles are left in the same Windows temp folder.
rm -rf "$work" "$(wslpath -u "$wintemp")"/madam-cdp-* 2>/dev/null || true
exit $status
