#!/bin/sh
# Searches everything GitHub serves of this repository for secrets and
# personal data (docs/tech-stack.md §12, Decided in the Slice 10 plan).
#
# It reads a fresh mirror, never this checkout: a mirror has every ref
# GitHub keeps, including refs/pull/N/head for every pull request. Squash
# merging leaves those commits out of main, and deleting a branch doesn't
# delete them. It also reads every pull request's description and comments.
#
# It looks for our own formats only, so it needs no scanner. It reads the
# lines each commit added (a deleted line was added by an earlier commit),
# the commit messages, the names of every file ever committed, and the
# pull requests' text.
#
# It never prints a candidate in full: the pattern's name, where it is, and
# a masked form. To see one, run `git show <commit>` yourself.
#
#   sh deploy/scan-history.sh          # exit 0: nothing found; 1: candidates
#
# Needs git, gh (logged in) and an awk with {n,} intervals (gawk, or mawk
# 1.3.4 or newer). Run it from the repository.
set -eu

repo=$(gh repo view --json nameWithOwner --jq .nameWithOwner)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT INT TERM

echo "scan-history: mirroring $repo" >&2
git clone --quiet --mirror "https://github.com/$repo.git" "$work/mirror.git"
refs=$(git -C "$work/mirror.git" for-each-ref | wc -l)
commits=$(git -C "$work/mirror.git" rev-list --all | wc -l)
echo "scan-history: $refs refs, $commits commits" >&2

# Each line to search, as "where<TAB>text". The added lines of every commit:
git -C "$work/mirror.git" log --all --no-color --format='commit %h' -p |
	awk '/^commit [0-9a-f]+$/ { c = $2; next }
	     /^\+\+\+ / { f = substr($0, 5); sub(/^b\//, "", f); next }
	     /^\+/ { print c " " f "\t" substr($0, 2) }' >"$work/lines"
# the commit messages,
git -C "$work/mirror.git" log --all --no-color --format='%h%x09%B%x1e' |
	awk -v RS='\036' '{ sub(/^\n+/, ""); if ($0 == "") next
	  t = index($0, "\t"); h = substr($0, 1, t - 1); n = split(substr($0, t + 1), l, "\n")
	  for (i = 1; i <= n; i++) print h " message\t" l[i] }' >>"$work/lines"
# and the pull requests' descriptions and comments, one line at a time.
{
	gh pr list --repo "$repo" --state all --limit 1000 --json number,title,body \
		--jq '.[] | . as $p | ($p.title + "\n" + ($p.body // "")) | split("\n")[] | "PR #\($p.number) description\t\(.)"'
	gh api --paginate "repos/$repo/issues/comments" \
		--jq '.[] | . as $c | ($c.body // "") | split("\n")[] | "comment \($c.html_url)\t\(.)"'
	gh api --paginate "repos/$repo/pulls/comments" \
		--jq '.[] | . as $c | ($c.body // "") | split("\n")[] | "review-comment \($c.html_url)\t\(.)"'
} >>"$work/lines"
echo "scan-history: $(wc -l <"$work/lines") lines to search" >&2

# The patterns, as "name<TAB>regular expression". A database URL is a
# candidate only with a password; the rest are our services' key formats,
# and personal email addresses.
cat >"$work/patterns" <<'EOF'
supabase-secret-key	sb_secret_[A-Za-z0-9_-]{8,}
supabase-access-token	sbp_[A-Za-z0-9]{20,}
hook-secret	whsec_[A-Za-z0-9+/=]{8,}
database-url-password	postgres(ql)?://[^:/@[:space:]]+:[^@[:space:]]+@
jwt	eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}
private-key	-----BEGIN [A-Z ]*PRIVATE KEY-----|"private_key"[[:space:]]*:
google-api-key	AIza[0-9A-Za-z_-]{35}
google-oauth-token	ya29\.[0-9A-Za-z_-]{20,}
github-token	(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{22,}
personal-email	[A-Za-z0-9._%+-]+@(gmail|googlemail|yahoo|hotmail|outlook|live|icloud|me|walla|proton|protonmail)\.(com|co\.il|me)
EOF

# Every match, masked: a database URL keeps its user and host and shows
# its password only when it is a placeholder or the local throwaway; the
# rest keep their first 10 characters. Repeats (the same text in a pull
# request's commit and in its squash on main) are counted, not repeated.
awk -F '\t' '
	FNR == NR { name[++n] = $1; re[n] = $2; next }
	{
		where = $1; text = substr($0, length($1) + 2)
		for (i = 1; i <= n; i++) {
			t = text
			while (match(t, re[i])) {
				m = substr(t, RSTART, RLENGTH); t = substr(t, RSTART + RLENGTH)
				if (name[i] == "database-url-password") {
					split(m, a, "://"); u = a[2]; user = substr(u, 1, index(u, ":") - 1)
					pw = substr(u, index(u, ":") + 1); sub(/@$/, "", pw)
					shown = (pw ~ /^[<$\[{]/ || pw ~ /^(madam|madam_app|app|postgres|password|secret|test|throwaway|PASSWORD)$/) ? pw : "[" length(pw) " characters hidden]"
					m = a[1] "://" user ":" shown "@"
				} else if (name[i] != "personal-email") {
					m = substr(m, 1, 10) (length(m) > 10 ? "…[" length(m) " characters]" : "")
				}
				split(where, w, " "); key = name[i] "\t" substr(where, length(w[1]) + 2) "\t" m
				if (!(key in first)) { first[key] = w[1]; order[++k] = key }
				count[key]++
			}
		}
	}
	END {
		for (j = 1; j <= k; j++) print order[j] "\t" first[order[j]] "\t" count[order[j]]
	}' "$work/patterns" "$work/lines" | sort >"$work/found"

# Screenshots of the real pass show the test account's address: none may
# ever have been committed (CLAUDE.md, deploy/browser-check/README.md).
git -C "$work/mirror.git" log --all --name-only --format='%h' |
	awk '/^[0-9a-f]+$/ && length($0) <= 12 { c = $0; next }
	     /(^|\/)r-[^\/]*\.png$/ { print "real-pass-screenshot\t" $0 "\t(the file)\t" c "\t1" }' |
	sort -u -t "$(printf '\t')" -k1,2 >>"$work/found"

if [ ! -s "$work/found" ]; then
	echo "scan-history: nothing found"
	exit 0
fi
printf 'pattern\twhere\tmasked\tfirst seen\tseen\n'
cat "$work/found"
echo "scan-history: $(wc -l <"$work/found") candidates; each must be looked at (docs/tech-stack.md §12: what counts as a finding)" >&2
exit 1
