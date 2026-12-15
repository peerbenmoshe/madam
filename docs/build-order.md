# Madam — Build Order

_Status: written at step 4. This is the plan for **what gets built, in what
order, and how you know each piece is done.** It is not a schedule — there are no
dates, because there is no deadline._

_Amended during setup: the repository is public from day one and already exists
before Phase 0 starts (§2, 0a), so Slice 10 is a final review pass rather than
the moment the repository goes public._

_Amended during Google Cloud setup (Oct 2026): 0b now deploys to `europe-west1`
(Belgium) and includes the cost guardrails — alert, spend cap, instance limits and
the Artifact Registry cleanup policy (`tech-stack.md` §7)._

_Amended at the end of setup (Oct 2026): the accounts and cloud resources now
exist. Both Supabase projects (Frankfurt) and both budgets were created during
setup, so 0b and 0c start from there. 0a gains four decisions surfaced while
installing the tools._

_Amended in Phase 0b (Oct 2026): the health endpoint is `/api/health`, because
Cloud Run reserves some paths ending in `z`; a new step, 0c′, adds deploy on
merge after 0c._

_Amended in Phase 0c (Nov 2026): 0c is done; 0d gains what 0c measured about
Supabase's roles; the `-infinity` spike is answered._

_Amended in Phase 0c′ (Nov 2026): 0c′ is done, so every merge deploys; a
schema change is now two PRs (`tech-stack.md` §6), and 0d gains how its secret
change reaches production._

_Amended in Phase 0d (Nov 2026): 0d is done. The transaction wrapper is a
function handlers call, not chi middleware, and the stub identity is test-only
(both below)._

_Amended in Phase 0e (Nov 2026): 0e is done. The graph spike gains what 0e
set up for it, and 0f a note on finding its runs (both below)._

_Amended in Phase 0f (Nov 2026): 0f is done, so Phase 0 is complete. The
keepalive runs four times a day, not "every few days", because Supabase asks
for "a few user requests to the database each day" (below)._

_Amended after the graph spike (Nov 2026): the graph spike is done and
Recharts stays; Slice 6 gains what the spike learned (both below)._

_Amended in the design step (8 November 2026): the design is done
(`design-brief.md`), so a small **design foundation** step comes before
Slice 3, and Slices 4–8 gain what the design decided. Slice 6's open
question about how the popup moves between days is answered (all below)._

_Amended in Slice 1 (8 November 2026): Slice 1 is done. Slice 3 gains a
migration for the stored onboarding answer, `users.cycle_start_unknown`
(below)._

_Amended in the Slice 2 plan (12 November 2026): Slice 2 is planned as
several PRs, and the design foundation moves ahead of its frontend PR
(below)._

_Amended in Slice 2 (13 November 2026): Slice 2 and the design foundation
are done. Slice 4 gains what Slice 2 learned about date pickers, and Slice 9
what it decided about deleting the identity (both below)._

_Amended in the Slice 3 plan (14 November 2026): Slice 3 is planned as eight
PRs. Its migration also creates `cycle_starts` and
`measurement_time_periods`, which didn't exist yet, and Slice 4's "whose
today?" is answered a slice early (both below)._

_Amended in Slice 3 (14 November 2026): Slice 3 is done. Slice 4 gains what
it built to reuse and what it learned (below)._

_Amended in Slice 4 (16 November 2026): Slice 4 is done. Slice 5 gains what
it built to reuse and what it left for it (below)._

_Amended in the Slice 5 plan (28 November 2026): Slice 5 is planned as nine
PRs, without a migration; Slice 8 gains the half of AC-8 that needs
statistics._

_Amended in Slice 5 (1 December 2026): Slice 5 is done. Slices 6 and 7
gain what it built to reuse (below)._

_Amended in the Slice 6 plan (3 December 2026): Slice 6 is planned as ten
PRs, without a migration, with a measurement stop for the rows under the
plot (below)._

_Amended in Slice 6 (12 December 2026): Slice 6 is done. Slice 7 gains
what it built to reuse (below)._

_Amended in the Slice 7 plan (12 December 2026): Slice 7 is planned as nine
PRs, without a migration, and gets acceptance criteria (below)._

_Amended in Slice 7 (12 December 2026): Slice 7 is done. Slice 8 gains what
it built to reuse (below)._

_Amended in the Slice 8 plan (13 December 2026): Slice 8 is planned as seven
PRs, without a migration, and gets acceptance criteria (below)._

_Amended in Slice 8 (13 December 2026): Slice 8 is done. Slice 9 gains what
it built to reuse (below)._

_Amended in the Slice 9 plan (13 December 2026): Slice 9 is planned as
fourteen PRs, one of them a spike that is never merged, with one migration,
and gets acceptance criteria (below)._

_Amended in the Slice 10 plan (15 December 2026): Slice 10 is planned as
eleven PRs, and `v1.0.0` waits until the first user relies on the app
(below)._

`docs/spec-v1.md` says what the app does. `docs/fam-rules.md` says how each rule
computes. This file says what to build next.

---

## 1. How work is shaped

**One slice, one branch, one pull request.** Each slice below is a single unit of
work with its own acceptance criteria. If a slice grows while you're in it, split
it rather than letting the diff get too big to review.

**Every slice is vertical where it can be.** Backend and frontend together, so
each merge leaves the deployed app working and slightly more useful than before.
The exceptions are Phase 0 (infrastructure, nothing to show) and Slice 1 (pure
domain logic, nothing to show yet) — both are deliberate.

**Plan before code.** Claude Code proposes an approach; Pe'er approves it; only
then does code get written. A wrong plan costs thirty seconds. Wrong code costs an
hour.

**Tests before implementation** for anything in `internal/fam`. The test vectors
in `docs/fam-rules.md` §12 already exist — they translate almost line for line.

**Definition of done, every slice:** CI green (build, test, lint), acceptance
criteria demonstrably met, merged to `main` by squashed PR, and deployed. `main`
is always deployable.

---

## 2. Phase 0 — the walking skeleton

The goal is **proof that the pipe connects end to end**, deployed to a real URL,
before a single feature exists. Deployment problems are a different species from
coding problems and they arrive in a swarm; meeting them one at a time against an
empty codebase means each one is the only suspect.

**The discipline is "thinnest possible."** `/api/health` returning `ok`. One table.
One query. Not a logging framework, not a metrics stack, not an abstraction for a
second database that will never exist. If a step starts growing, it has stopped
being a skeleton.

**Already in place from setup:** the tools in WSL (`tech-stack.md` §10), the
public repository with `main` protected, squash-merge only, secret scanning and
push protection on, `.claude/settings.json` denying reads of `.env`; both
Supabase projects; the Google Cloud project with the Cloud Run and Artifact
Registry APIs enabled, `gcloud` logged in, and both budgets created.

### 0a — Local skeleton

Go module, chi router, `GET /healthz` returning `ok` (renamed `/api/health` in 0b). `Makefile` with `dev`,
`test`, `lint`, `build`. GitHub Actions running build + test + lint on push.

Decisions to make in this step's plan, not by default:

- **The `go` line in `go.mod`.** Pin it to **1.27**, deliberately. Since Go 1.21
  the toolchain downloads a newer version automatically when `go.mod` asks for
  one, so this line is a real decision, not boilerplate.
- **Pin the dev tools.** `goose`, `sqlc` and `golangci-lint` were installed
  globally with `@latest` during setup, so the laptop and CI could drift apart.
  Go 1.24+ supports `tool` directives in `go.mod`, run as `go tool <name>`, which
  pins one version for everyone. Decide whether to use them.
- **Local Postgres.** Use the `postgres:17` image, matching Supabase's major
  version. The Makefile must **wait for readiness with `pg_isready`**, never a
  fixed `sleep` — a started container is not yet an accepting database.
- **Environment variables.** Name them here and add `.env.example` (committed,
  no real values). There are two development databases — the local container and
  the `madam-dev` Supabase project — so decide how each is selected.

Also decide whether to turn on **Dependabot** now that there will be dependencies.

Once CI exists, add its check to `main`'s protection as a **required status
check**.

*Done when:* `make test` passes locally and CI is green on a pull request.

**✅ Done (21 October 2026, PR #5).** The decisions are recorded in
`tech-stack.md` §9, §10 and §12 and in `CLAUDE.md`, and the story is in
`build-log.md`. `ci` is a required status check on `main`, and Dependabot is on.

### 0b — Deployed

- Dockerfile. The image is **built by us** (locally or in GitHub Actions) and
  pushed to Artifact Registry — not `gcloud run deploy --source`, which goes
  through Cloud Build and is billed separately.
- An Artifact Registry repository in `europe-west1` with a **cleanup policy that
  keeps only the last few images**. Free storage is 0.5 GB, and every deploy adds
  an image.
- `gcloud run deploy` to **`europe-west1` (Belgium)**, request-based billing (the
  default), **min instances 0, max instances 2**.
- **Cost guardrails: already created during setup.** An alerts-only budget of
  ₪15 on the billing account, and a spend cap budget of ₪15 on Cloud Run in the
  project, status **Configured** (`tech-stack.md` §7). Nothing to create here;
  just don't remove them.

*Done when:* a public HTTPS URL returns `ok`, and the spend cap still shows
**Configured**.
*Verification items:* measure the cold-start time and write the number into
`CLAUDE.md`. After the first full month, check the billing report.

**✅ Done (22 October 2026, PR #8).** `/api/health` answers `ok` at the public
URL. The health endpoint moved there from `/healthz`, because Cloud Run reserves
some paths ending in `z`. The spend cap was confirmed **Configured** before the
first deploy. The settings are in `tech-stack.md` §7 (As built), the cold start
is in `CLAUDE.md`, and the story is in `build-log.md`. Still open: the first
month's billing report (November 2026).

### 0c — Database connected

**The two Supabase projects already exist** (`madam-dev` and `madam-prod`,
Frankfurt, Data API off, automatic RLS off — `tech-stack.md` §5). Connection
strings and passwords are in Pe'er's password manager, not in the repository.

goose migration `00001` creating the `users` table only. `sqlc.yaml`, one
generated query, called from the health endpoint.

**Decide how Cloud Run connects** (`tech-stack.md` §5, Connecting): the session
pooler, the transaction pooler with prepared statements turned off in pgx, or the
direct connection if Cloud Run's outbound traffic has IPv6. The laptop has no
IPv6, so it always uses the session pooler.

**Decide how migrations reach production** — from the laptop, or from CI. The
production URL must never sit in a local `.env`.

*Done when:* the deployed URL reads a row from Supabase.
*Verification items:* pgx/sqlc mappings for `INTEGER`, `DATE`, `TIME`, `TEXT[]`;
who owns tables created by goose on Supabase; query latency between Belgium and
Frankfurt.

**✅ Done (4 November 2026, PR #9).** `/api/health` at the public URL runs a
query on madam-prod. Cloud Run connects through the session pooler with
`verify-full` against Supabase's own CA. The URL comes from Secret Manager, and
migrations run from the laptop with `make migrate-prod`. The decisions are in
`tech-stack.md` §5–§7 and §12. The measurements are in `data-model.md` §9–§10
(type mappings, ownership, roles) and `tech-stack.md` §5 and §7 (latency, cold
start). The story is in `build-log.md`.

### 0c′ — Deploy on merge

_Added in 0b, which deploys from the laptop with `make deploy`._

A GitHub Actions workflow that runs on every push to `main`: build, push, and
`gcloud run deploy` with the same flags as `make deploy`, so `main` and the live
app can't drift apart.

It authenticates with **Workload Identity Federation**, never a JSON key: a
workload identity pool and provider whose condition accepts only this
repository (by numeric id, which survives renames) on `refs/heads/main`, and a
deployer service account with only Artifact Registry writer on the `madam`
repository, Cloud Run developer on the `madam` service, and permission to act
as `madam-run`.

It comes after 0c because it then also carries the database configuration, and
it stays a separate step because IAM problems are a different species from
deploy problems (§2). Mind the Actions flakiness noted in `build-log.md`: a run
that never starts is a deploy that never happens.

*Done when:* a merged PR is live without anyone running `make deploy`, and the
live revision's image tag is the merge commit.

**✅ Done (5 November 2026, PRs #11 and #12).** Three merges in a row (#11,
#10, #12) each went live in about 2 minutes, with the image tag equal to the
merge commit, deployed by `madam-deployer` according to the audit log. A probe
confirmed that the condition refuses a branch push and a PR. `make deploy`
stays as the fallback, and it and `make migrate-prod` refuse anything but the
latest `main`. `migrate-prod` also checks for `verify-full`. The setup is in
`tech-stack.md` §7 (As built in Phase 0c′), with §6 for migrations and §12 for
CI; the story is in `build-log.md`.

### 0d — Isolation plumbing

The non-owner application role, `FORCE ROW LEVEL SECURITY`, one policy on `users`
with both `USING` and `WITH CHECK`, and the chi transaction wrapper that sets the
per-request user id.

**This step needs an identity, and auth doesn't exist yet.** Use a **dev-only stub
middleware** returning a hardcoded UUID, behind the same interface the real auth
middleware will implement. Swapping it in Slice 2 is then a contained change,
because everything downstream only asks "who is this request for?"

*Done when:* test case I3 from `fam-rules.md` §12.7 passes — a query run as the
application role with the wrong user id set returns **zero rows**. Until that test
passes, RLS is not proven to be doing anything.

*Learned in 0c, to act on here* (`data-model.md` §9):
- Supabase's `postgres` role has **`BYPASSRLS`**, so the app role must be a new
  role created `NOBYPASSRLS`, not `postgres` with `FORCE`.
- Supabase's default privileges grant `anon`, `authenticated` and
  `service_role` full access to every new table in `public`. Revoke them, and
  change the default privileges.
- The app role's URL becomes a new version of `madam-database-url`, and the
  Makefile's pinned version moves with it. `madam-migrate-url` stays the owner.
- CI already has a migrated Postgres for the I3 test (`tech-stack.md` §12).

*Learned in 0c′, to act on here:*
- Every merge deploys. So the order is: the role's migration as its own PR;
  `make migrate-prod`; Pe'er adds the app role's URL as a new version of
  `madam-database-url`; then the PR that moves the Makefile's pin, whose merge
  deploys it. `madam-run`'s access is bound on the secret, so it already covers
  the new version, and the deployer needs nothing new.
- A role's password can't go in a migration: the repository is public.

**✅ Done (5 November 2026, PRs #14, #15 and #16).** Production connects as
`madam_app`, and I3 passes as that role locally, in CI and on madam-dev,
after it was seen failing under three wrong setups. Two decisions differ from
this section's wording, chosen by Pe'er:
- **The transaction wrapper is a function,** `Store.InUserTx`, which the
  handler calls and which commits before the response is written. It's not chi
  middleware, which would commit after the response may already have been sent.
- **The stub identity lives only in a test file.** 0d adds no user-data route,
  and real auth (Slice 2) arrives before the first one (Slice 3), so nothing
  at runtime needs a fake identity, and Go never compiles test files into a
  binary. Slice 2 implements the `Authenticator` interface and passes it in
  from `main.go`.

The decisions are in `data-model.md` §9 (As built in Phase 0d) and
`tech-stack.md` §1.4, §5 (Database roles) and §7; the story is in
`build-log.md`.

### 0e — Frontend shell

Vite + React + TypeScript + Tailwind. A page that fetches `/api/health` and displays
the result. `go:embed` in `backend/internal/web`, and the Makefile step that
copies `frontend/dist/` into `backend/internal/web/assets/` before `go build`.

**`go:embed` cannot reach outside its own directory** — no `../`. The copy step is
not optional, and the copied assets are build output: gitignored, never committed.

*Done when:* the deployed binary serves the React page at the same URL as the API.

**✅ Done (6 November 2026, PRs #18 and #19).** The React page and
`/api/health` are served from one binary at the public URL. A deep link
reloads correctly, on Pe'er's phone too. `deploy/smoke-test.sh` passed 14/14
there, and it runs against the image on every PR, so nothing under `/api/`
can reach the page unnoticed. Node 26.13.0 is pinned exactly in `.nvmrc` and
the Dockerfile. The image is 5.41 MB and still distroless. Two decisions are
worth knowing before later work: TypeScript is 6, because typescript-eslint
doesn't support 7 yet, and the `/api` subrouter has its own 404, because chi
would otherwise give it the page's fallback. The decisions are in
`tech-stack.md` §8.4 (with §7, §8.2, §10 and §12); the story is in
`build-log.md`.

### 0f — Keepalive

A GitHub Actions workflow pinging **both** Supabase projects every few days. The
free plan pauses a project after a week of inactivity, and a paused project is a
broken app on the morning she tries to log a temperature.

*Done when:* the workflow has run green on schedule at least once.

*Learned in 0e, to act on here:* Dependabot's runs share `main` with ours,
so find a workflow's runs with `gh run list --workflow <file>`. The deploy
condition refuses any workflow but `ci.yml` (`tech-stack.md` §7), so a
keepalive workflow can't deploy even by mistake.

**✅ Done (7 November 2026, PRs #21 and #22).**
`.github/workflows/keepalive.yml` runs at :41 past 02, 08, 14 and 20 UTC
and ran green on schedule the same day.
- **Production** is pinged through the public `/api/health`, with no
  credential in GitHub.
- **madam-dev** gets `psql` as `madam_app`, from one repository secret.
- **Measured:** one run adds one recorded query on madam-dev, and the
  workflow has no `id-token`, so it can't deploy.
- Four a day, not "every few days", because Supabase counts "user database
  activity" and asks for "a few user requests to the database each day".
- GitHub disables a public repository's schedules after 60 days without
  activity; during the build, merges prevent that.

The decisions are in `tech-stack.md` §5 (Mitigation), §9 and §12, and the
story is in `build-log.md`.

---

## 3. Spikes

Short, throwaway investigations. Not slices, not merged as features — the output
is an answer written into `CLAUDE.md` or the relevant document.

- **Invite code hook** *(do this early, before Slice 2 is planned)*. Does the
  user-typed code actually reach Supabase's "before user created" hook? An hour of
  poking. If the answer is no, Slice 2 needs a different design, and it is much
  cheaper to learn that now.

  **✅ Done (11 November 2026, branch `spike/invite-hook`, never merged).**
  **Yes:** the code arrives as `user.user_metadata.invite_code`, and a
  refusal stops the sign-up with no row left behind. Measured on madam-dev
  through a Cloudflare quick tunnel to the laptop, with a signed Supabase
  request verified in Go. The answer and the decision (an HTTP hook calling
  the Go API) are in `tech-stack.md` §4 (As built in the invite-code spike).
  The story is in `build-log.md`.
- ~~**`-infinity` round-tripping** through pgx into Go.~~ **Answered in 0c:** it
  round-trips as `pgtype.Date{InfinityModifier: pgtype.NegativeInfinity}`, so
  no sentinel date is needed (`data-model.md` §10).
- **The graph** *(after Phase 0, before Slice 1)*. Recharts with fake data:
  hollow rings, ghost dots, a `ReferenceLine`, a custom X-axis tick, tappable
  dots, and — the actual unknown — the line drawn as **separate segments** so a
  disturbed day is stepped over while a missing day breaks the line. This is the
  only known sharp edge in the project. Meet it while the codebase is small, when
  swapping to visx would still be cheap.
  *Set up by 0e:* Recharts is not installed yet. Add it (React 19 is in its
  peer range) as a dependency to approve. The CSP allows no inline styles,
  so check the browser console: if Recharts writes `style` attributes as
  markup, the CSP needs loosening (`tech-stack.md` §8.4). Colours come from
  the `@theme` tokens (§8.2), never Tailwind's palette, which is switched
  off.

  **✅ Done (8 November 2026, branch `spike/graph`, never merged).**
  **Recharts 3.10.1 stays.** It passed all six visx criteria fixed before
  looking:
  - the line as one `<Line connectNulls>` per run;
  - no CSP loosening, with 0 violations on three browsers;
  - edge cases E1–E18 drawn correctly;
  - taps at least 9/10 on Android and iPhone;
  - +106.7 KB gzipped;
  - tokens only.

  `react-is` 19.3.1 comes with it as a peer. The answer is in `tech-stack.md`
  §8.3 (As built in the graph spike), and the story is in `build-log.md`.
- **The design** *(after the graph spike, before Slice 3)*. Not in the
  original plan: design was "post-v1" (`tech-stack.md` §11). Decide the
  look, layout and interaction of every v1 screen before the first one is
  built.

  **✅ Done (8 November 2026, PR #25).** Pe'er approved a clickable phone
  mock after four rounds. The decisions are in `design-brief.md`, and the
  mock is `docs/design/mock.html`. The spec changes it brought are in
  `spec-v1.md` (its header lists them), and the story is in `build-log.md`.

---

## 4. The slices

### Slice 1 — Domain logic (`internal/fam`)

Pure Go. No HTTP, no SQL, no network. Temperature adjustment, the adjusted/raw
comparison, Fahrenheit conversion both ways, cycle day, cycle length, cycle
numbering, the suggestion and bleeding-stop conditions, and the statistics.

Tests come from `fam-rules.md` §12 and are written **first**: T1–T6, F1–F2,
C1–C10, S1–S5, B1–B6, A1–A7.

*Acceptance criteria:* AC-1, AC-2, AC-3, and the arithmetic underneath AC-5 to
AC-8 and AC-12.

*Why first:* zero dependencies means a feedback loop measured in milliseconds, and
it's the one slice in the project that offers that. Every later slice gets easier
because this one is solid. Nothing is user-visible at the end of it, which is the
accepted cost.

**✅ Done (8 November 2026, PR #26).** `backend/internal/fam` passes every
§12 vector: T1–T6, F1–F3, C1–C14, M1–M5, S1–S5, B1–B6, A1–A7. F3, C11–C14
and M1–M5 were added to `fam-rules.md` first, in the same PR. A depguard rule
keeps the package on the standard library. Reading the rules first found two
ambiguities, which Pe'er settled:
- "adjusted?" is decided in °C, whatever the display unit;
- the "I don't know" onboarding answer is stored.

§3.5 also gained its exact °F arithmetic. The story is in `build-log.md`.

### Slice 2 — Auth

Supabase Auth wiring, JWT verification middleware replacing the 0d stub, the
invite code on sign-up, email verification, password reset, log out.

*Acceptance criteria:* AC-16 part one (no API request from user A reaches user B's
data). Part two already passed in 0d.

*From the invite-code spike* (`tech-stack.md` §4):
- **The hook always answers 200.** It sends `{}` to allow and
  `{"error":{"http_code":400,"message":…}}` to refuse. A 4xx from the hook
  reaches the user as a 500 with Supabase's message, not ours.
- **The signature is checked first:** Standard Webhooks, stdlib only. The
  spike's handler and its OpenSSL-computed test vector are on
  `spike/invite-hook`.
- **Two secrets,** `madam-invite-code` and `madam-auth-hook-secret`, pinned,
  with `madam-run` reading each. The production dashboard settings are listed
  in §4.
- **Tokens are ES256 with a `kid`,** so verification uses the project's JWKS.
  How (a library or not) is a dependency decision.
- **The code persists** in `user_metadata` and in every token. Decide whether
  to clear it. Never trust `user_metadata`: its own user can edit it.

*Planned (12 November 2026).* The decisions are in `tech-stack.md` §4
(Decided in the Slice 2 plan). One concern per PR, in this order:
1. these documents;
2. the JWT verifier (adds `golang-jwt/jwt/v5`), not wired in yet;
3. `GET /api/me`, which creates the `users` row, the wiring in `main.go`,
   and the AC-16 test;
4. the hook handler, after Pe'er has added the two secrets;
5. the design foundation (below);
6. the frontend: `@supabase/auth-js`, `/api/config`, the CSP, the screens;
7. the record: measurements, `build-log.md`, `CLAUDE.md`.

No migration is needed. Production email needs custom SMTP before PR 6:
Supabase's built-in sender only reaches team members.

**PRs 1–4 are done (12 November 2026, #28–#31).** The verifier,
`GET /api/me` and the hook are live, and **AC-16 part one passes**
(`TestIsolationThroughTheAPI`). On production, a sign-up with a wrong code
is refused with our message, 2.35 s on a cold instance. What was built and
measured is in `tech-stack.md` §4 (As built in Slice 2: the backend). Left:
the design foundation, the frontend, and the final record with the
`build-log.md` entry.

**✅ Done (13 November 2026, PRs #28–#43).** A person with the invite code
can create an account, confirm the address, log in, reset a password and log
out, and stays logged in between visits. Pe'er did all of it on production,
on two phones and a computer.
- **AC-16 part one passes** (`TestIsolationThroughTheAPI`), and production
  has verified real Supabase tokens (`GET /api/me`, 200).
- **Two dependencies:** `golang-jwt/jwt/v5` in Go, `@supabase/auth-js` in
  the page (+26 KB gzipped).
- **Changed from the plan after real use:** sign-up names an address that
  already has an account; a new password must be typed on an English
  keyboard, 8 or more characters, with a letter and a digit.
- **How the screens are checked:** `deploy/browser-check/`, a real browser
  at phone width, by hand.

What was built and measured is in `tech-stack.md` §4 (three sections: the
backend, the frontend, and "After the first real use"); the story, with what
went wrong, is in `build-log.md`.

*The screens* (not in the mock, `design-brief.md` §10), one column, built
from the foundation's components:
- **Log in:** email, password, "Log in"; links to "Create account" and
  "Forgot password?".
- **Create account:** email, password, invite code, "Create account"; then
  "Check your email".
- **Forgot password:** email, "Send reset link"; the same answer whether or
  not the address exists.
- **Set new password** (`/reset-password`): new password, "Save password".
- **Signed in:** a placeholder with "Log out", until Slice 3.

### Design foundation *(before Slice 2's frontend PR)*

*Moved in the Slice 2 plan:* it was "before Slice 3". Slice 2 has screens of
its own, and building them first would mean styling them twice.

A small PR, so Slice 3 is about onboarding and not about restyling. It builds
the shared parts of `design-brief.md` that every screen uses:
- the eleven tokens in the `@theme` block (§3);
- the self-hosted font (§4). Decide first where the files come from: an npm
  package is a dependency to approve, or `.woff2` files are committed with
  their licence. Measure their size;
- the components in §5: segmented control, option buttons, chips, primary
  and secondary buttons, switch, date box (dd/mm/yyyy over a native picker,
  §9), and the in-place question that replaces Save;
- the app bar and the dd/mm/yyyy date formatting helper.

*Done when:* the shell page uses the new tokens and font, the CSP still
reports no violation, and the components render on Pe'er's phone.

**✅ Done (12 November 2026, PRs #33, #34 and the date-box fix after them).**
The tokens, the font (an npm package, one 34 KB variable file) and the
components are live, with a gallery at `/design` that Pe'er checked on an
Android phone, an iPhone and a computer: no CSP violation, one font file
fetched, every control behaving. One surprise came out of that check: **a
phone's date picker ignores `min` and `max`**, so the date box enforces them
itself (`design-brief.md` §9). The decisions are in `design-brief.md` §5, §9
and §10. Frontend tests now exist (`npm test`, Node's built-in runner).

### Slice 3 — Onboarding

Current cycle start or "I don't know", fixed measurement time written as the
`-infinity` row in `measurement_time_periods`, `onboarded_at` set.

*From Slice 1* (`fam-rules.md` §5.2): the answer itself is stored, in
`users.cycle_start_unknown` (`data-model.md` §4.1). That column is a
migration, so it is its own PR first, migrated to production before the code
that writes it (`tech-stack.md` §6).

*Acceptance criteria:* the setup half of AC-12, and AC-16 for every new table
and endpoint.

*Planned (14 November 2026).* Two things the lines above didn't say:
- **Only `users` exists.** The migration must create `cycle_starts` and
  `measurement_time_periods` too, each with the new-table checklist.
- **"Today or earlier" needs a today,** so Slice 4's question is answered
  here (below).

The decisions are in `tech-stack.md` (§3: the API's conventions, whose
"today", the endpoint; §6: types at the boundary, the migration; §8: the
screen's routing and its browser checks), `data-model.md` (§4.3, §4.4, §10)
and `design-brief.md` (§5, §10). One concern per PR, merged one at a time,
in this order:
1. these documents;
2. migration `00003`, with the queries for the two tables, the type
   conversions and the isolation, grants and cascade tests. No handler uses
   them yet. Then `make migrate-prod`;
3. `internal/fam`: "today", the floor, and parsing dates and times, with
   `fam-rules.md` §9 and its new vectors first;
4. the API's errors as JSON;
5. `POST /api/onboarding`, only once production has `00003`;
6. the time box, shown on `/design` and checked on both phones;
7. the screen, its words, and its browser checks;
8. the record: what was built and measured, `build-log.md`, `CLAUDE.md`.

No new dependency. The two accounts already in production have
`onboarded_at` `NULL`, so they see onboarding on their first visit after
PR 7, and nothing needs doing for them.

**✅ Done (14 November 2026, PRs #44–#51).** A signed-in person who hasn't
onboarded sees only the onboarding screen. Her answers are stored once, in
one transaction, and a second submit changes nothing. Pe'er onboarded on
production, on an Android phone, with a date.
- **The setup half of AC-12 passes** (`TestOnboardingWithAnUnknownStart`):
  after "I don't know", the stored facts give "?" and "Not enough data yet"
  in `internal/fam`.
- **AC-16 holds for both new tables and the new endpoint**
  (`TestIsolationOfUserTables`, `TestOnboardingIsolation`), and
  `TestSchemaChecklist` now fails for any table that arrives without its
  policy, cascade or exact grants.
- **Built in the planned order**, except that the time box (#48) came
  before the endpoint (#49), which had to wait for `make migrate-prod`.
- **No dependency added.**
- **Still open:** the time box on an iPhone.

What was built and measured is in `tech-stack.md` (§3, §6 and §8, each "As
built in Slice 3") and `data-model.md` §9; the story, with what went wrong,
is in `build-log.md`.

### Slice 4 — Daily entry

The full day screen: quick section, "show all fields", save, edit, delete. All
validation — no future dates, the 35–39 °C question, the 20–50 °C rejection, the
no-temperature confirmation, one entry per date.

*Acceptance criteria:* AC-4, AC-13, AC-14, AC-17.

*From Slice 2 and the design foundation:*
- **A phone's date picker ignores `min` and `max`** (measured on Android and
  iPhone). The date box enforces its own limits and says why
  (`design-brief.md` §9), and the server must refuse a future date whatever
  the page does.
- ~~**Whose "today"?** The no-future-dates rule needs one answer before this
  slice starts: the server's UTC date or the user's date in Israel. They
  differ for two or three hours every night.~~ **Answered in the Slice 3
  plan** (`tech-stack.md` §3): the page uses the device's date, and the
  server refuses only a date that hasn't begun anywhere on Earth
  (`fam.LatestToday`), or one before 1 January 2000. This slice reuses both
  unchanged. One thing is left for it: a day screen left open overnight must
  work out today again, not keep yesterday's.
- **The `entries` table doesn't exist yet.** It is its own migration PR
  first, migrated to production before the code that needs it
  (`tech-stack.md` §6), with the new-table checklist.
- **Entries need an onboarded user:** the fixed time comes from the
  `-infinity` row that onboarding writes. Decide what the entry endpoints
  answer for an account that hasn't onboarded (a 409, by §3's conventions).

*From Slice 3, as built* (`tech-stack.md` §3, §6, §8):
- **Reuse, don't rewrite:** `readJSON` and `writeError` for every endpoint;
  `fam.ParseDate`, `fam.CheckDate` and `fam.ParseMinutes` for every date
  and time; `db.ScheduleFromRows` for the fixed time in effect; `TimeBox`,
  `DateBox` (with its `error` line), `todayISO` and `isTimeOfDay` on the
  page; a tested words module per screen, like `onboardingText.ts`.
- **The new table goes into two lists in the tests:** `userTables` and
  `tableGrants` (`internal/db/user_tables_test.go`). `TestSchemaChecklist`
  fails until it does.
- **`entries` has nullable columns,** which onboarding's tables didn't. A
  nullable `INTEGER` is `pgtype.Int4`; the decision to keep `pgtype.*`
  stands (`data-model.md` §10), so `convert.go` grows.
- **A table gaining a column changes the Go type of queries that name only
  some of its columns** (`GetUser` became `GetUserRow` for one PR). A
  migration's PR must never read what production doesn't have yet.
- **The browser checks' real account is onboarded by the real pass.** A
  real pass for the day screen starts from there, or the reset in `make
  browser-check` must put it back.
- **The time box hasn't been seen on an iPhone.** This slice puts it on the
  screen she uses every morning.

*From the design step* (`design-brief.md` §6.3): the field order puts the
"cycle starts on this day" switch directly under the temperature card. The
card shows live what a late or early reading will count as. The questions
replace the Save button in place, never a browser dialog.

*Planned (15 November 2026).* Things the lines above didn't say:
- **Six of the seven enum types don't exist either,** and `updated_at`'s
  trigger is the schema's first. The migration creates all of it.
- **The live line and "the frontend computes nothing" can't both hold.**
  Pe'er chose a TypeScript copy of the one formula, the way out that
  `tech-stack.md` §1.3 already named.
- **The server decides the questions, and had no way to say "ask her
  first".** It is now a 409 whose code is the question.
- **A day screen needs an address,** and until the graph exists (Slice 6)
  something must lead to it: one button on the placeholder.
- **The cycle-start switch is in the layout but its rules are Slice 5.** It
  is shown disabled (Pe'er).
- **`measured_at` had no rule holding it to a whole minute.** It gets a
  `CHECK`, as the fixed time has (Pe'er).
- **Fahrenheit:** the API accepts both units now; the page stays Celsius
  until Settings can change the unit (Pe'er).

The decisions are in `tech-stack.md` (§1.3: the live line; §3: the day
endpoints, the questions, temperatures on the wire; §6: the migration and
the types at the boundary; §8: the screen, its address and its browser
checks), `data-model.md` (§4.2, §7) and `design-brief.md` (§5, §6.3). One
concern per PR, merged one at a time, in this order:
1. these documents;
2. migration `00004`, with the queries for `entries`, the conversions and
   the isolation, grants, cascade and constraint tests. No handler uses
   them yet. Then madam-dev as the rehearsal, then `make migrate-prod`;
3. `internal/fam`: Celsius input, the usual range, the two tag lists and
   the text limits, with `fam-rules.md` §9 and its new vectors first;
4. `GET` and `PUT /api/days/{date}`, only once production has `00004`;
5. `DELETE /api/days/{date}/entry`;
6. the new components, shown on `/design`;
7. the page's two rule modules, typed temperatures and the copy of the
   formula, with their tests;
8. the day screen, part one: its address, the quick section, the live
   line, Save and its questions, the placeholder's button, and the browser
   checks, staged and real;
9. the day screen, part two: "Show all fields" and Delete;
10. the record: what was built and measured, `build-log.md`, `CLAUDE.md`.

No new dependency. Not in this slice: anything of Slice 5 (the switch's
behaviour, the suggestion, "Did bleeding stop?", the second write, the
cycle text under the title), a list or range of entries, adjusted values in
an API answer, and the unit switch.

**✅ Done (15–16 November 2026, PRs #52–#61).** The day screen is live on
production: a day's entry is saved, edited and deleted, every field
included, from "Today's entry" or any date up to today. Pe'er checked it
on an Android phone, on production.
- **AC-4, AC-13, AC-14 and AC-17 pass** at the API (`day_test.go`), in the
  staged browser checks and against the real server with a real token
  (`day-real.mjs`).
- **AC-16 holds for `entries` and all three endpoints** (I1, I2, and A's
  delete leaving B's entry), as `madam_app`, locally and in CI; the
  table's own isolation tests also on madam-dev.
- **Built in the planned order,** except that the page's two rule modules
  (7) and the components (6) came before `DELETE` (5), because they waited
  on nothing.
- **No dependency added.**
- **Still open:** the screen on an iPhone (the time box, the home bar under
  Save), and a phone set to a 12-hour clock.

### Slice 5 — Cycle rules

The new-cycle suggestion, the manual "cycle starts on this day" toggle, and the
"Did bleeding stop?" check. Both lookbacks use **the most recent earlier entry,
whatever its date** (`fam-rules.md` §6.3 explains why they must match).

Saving a day may now be two writes — `entries` and `cycle_starts` — in one
transaction.

*Acceptance criteria:* AC-5, AC-6, AC-7, AC-8.

*From the design step* (`design-brief.md` §6.3): the suggestion is the
switch itself, highlighted, not a separate button. The switch's message
follows its state: "Cycle N will start on …" when turned on, "… will no
longer start a cycle" when turned off on an existing start, and the question
when bleeding qualifies.

*From Slice 4, as built* (`tech-stack.md` §3, §6, §8):
- **The switch is on the screen, disabled,** with "Cycle starts can't be
  changed here yet." under it (`DayPage.tsx`). This slice makes it live and
  removes that line.
- **"Did bleeding stop?" joins the existing mechanism:** a 409 whose code
  is the question, answered by naming it in `confirmed`
  (`bleeding_stopped`, planned in `tech-stack.md` §3). The page's
  `QuestionName`, `questionFor` and `dayFailure` take one more case.
- **A change forgets earlier answers** (`DayPage.tsx`, `change`). It
  couldn't be seen failing in Slice 4, because no two questions could arise
  for one entry. Once "Did bleeding stop?" can follow another, a browser
  check can see it.
- **`DELETE /api/days/{date}/entry` deletes only the entry,** by design: a
  cycle start on that day stays. Decide what the screen says when an entry
  is deleted from a day that starts a cycle.
- **`PUT` replaces the whole entry and sends every field.** The cycle start
  is not an entry field; it is the second write (`cycle_starts`).
- **The grants are already there:** `madam_app` holds `SELECT`, `INSERT`
  and `DELETE` on `cycle_starts` (`user_tables_test.go`). There is a query
  to create and to list a start, none yet to delete one.
- **The title has no cycle text yet** ("Cycle 4, day 8" in the mock). It
  needs this slice's rules.

*Planned (28 November 2026).* Things the lines above didn't say:
- **No migration.** The grants and both tables' primary keys already serve
  the four new queries, so there is no production round
  (`data-model.md` §4.3).
- **The suggestion must show before saving, and the server decides it.**
  GET answers what choosing Bleeding would mean (`suggest_if_bleeding`)
  and the number a start would have (`start_number`), so the page picks
  a sentence without holding a rule (`tech-stack.md` §1.3).
- **A start can sit on a day with no entry** (onboarding writes one; a
  deleted entry leaves one), and `PUT` required an entry. `entry` and
  `cycle_start` are now each optional, at least one of them (Pe'er).
- **The unknown-start line** is "Cycle ? (start unknown), day ?" (Pe'er).
- **"No" to a question keeps the earlier answers;** only a change forgets
  them.
- **AC-8's "stats update" can't be seen before Slice 8,** which has the
  first stats endpoint. Here it is checked where the stats come from
  (`fam`'s cycle lengths, C10) and on the title line; Slice 8 carries the
  rest.
- **The vectors gain `start_number` and starts marked inside the
  unknown-start cycle or before her first entry** (C15–C17,
  `fam-rules.md` §12.3).

The decisions are in `tech-stack.md` (§1.3; §3: GET's `cycle`, `PUT`'s
body, `bleeding_stopped`; §8: the screen and its browser checks),
`fam-rules.md` (§5.1, §6.2, §12.3), `data-model.md` (§4.3) and
`design-brief.md` (§6.3). One concern per PR, merged one at a time, in this
order:
1. these documents;
2. `internal/fam`: `Cycles.StartNumber`, with C15–C17 first;
3. the four queries (`GetMostRecentEarlierEntry`, `GetFirstEntryDate`,
   `EnsureCycleStart`, `DeleteCycleStart`), with their isolation tests and
   a test that `InUserTx` rolls back. No handler uses them yet;
4. `GET`'s `cycle`, built in one place that `PUT` will share;
5. the page's rule module: the cycle line, the switch's message, the third
   question's words, the delete sentence, the toasts. The body it sends is
   unchanged, so the live server still accepts it, and the live page can
   word `bleeding_stopped` before the server asks it;
6. the framed switch, shown on `/design`;
7. `PUT`: optional `entry`, `cycle_start`, `bleeding_stopped`;
8. the day screen: the live switch, the title line, a start saved alone,
   "No" to the bleeding field, the delete sentence, and the browser checks,
   staged and real;
9. the record: what was built and measured, `build-log.md`, `CLAUDE.md`.

No new dependency. Not in this slice: a list or range of entries (Slice 6),
a control that moves a start in one step, statistics (Slice 8), and the
unit switch (Slice 9).

**✅ Done (28 November – 1 December 2026, PRs #66–#74).** The cycle-start
switch is live on production. The day screen says where a day falls ("Cycle
4, day 8"), suggests a new cycle when Bleeding qualifies, saves a start with
the entry or alone, and asks "Did bleeding stop?".
- **AC-5, AC-6 and AC-7 pass** at the API (`day_cycle_test.go`), in the
  staged browser check and against the real
  server (`day-real.mjs`). **AC-8 passes except its statistics half,**
  which Slice 8 carries: the renumbering is checked in `fam` (C10), at the
  API and on the real screen's title line.
- **AC-16 holds** for the four new queries and for `PUT`'s start: A's
  `true` and `false` on B's start date never touch B's, and B's bleeding is
  never A's lookback. As `madam_app`, locally and in CI.
- **Built in the planned order,** with no migration, so no production
  round. The order kept every deployed in-between state working: the page
  could word `bleeding_stopped` before the server asked it, and the server
  accepted `cycle_start` before the page sent it.
- **No dependency added.**
- **One planned check was changed:** the real pass doesn't onboard as "I
  don't know", because `onboarding-real.mjs` always onboards the account
  first with a known start. "?" is checked at the API and in the staged
  check.
- **Still open:** the screen on an iPhone (the time box, the home bar under
  Save), and a phone set to a 12-hour clock; GET's time on production (8.6–11.9
  ms median locally, six queries).

### Slice 6 — The graph, on real data

Take the spike's result and connect it to the API. Date view, presets, custom
range, ghost toggle, legend, day popup, "Show day".

*Acceptance criteria:* AC-10, AC-11, AC-15, plus the visible halves of AC-3 and
AC-13.

*Learned in the graph spike, to act on here* (`tech-stack.md` §8.3):
- Look up Recharts' version again and approve it; the spike's is 3.10.1, with
  `react-is` matching React. The branch `spike/graph` has working code to
  read, not to merge.
- **Taps:** use per-dot hit circles under the visible marks. Never read
  Recharts' active index in a click handler: on touch it's one tap behind.
- **Density:** at 30 and 90 days, dots must shrink, and a tap can only mean
  "nearest day". *Decided in the design step* (`design-brief.md` §6.1–§6.2):
  from 17px per day a tap opens exactly that day, narrower it snaps to the
  nearest reading. The popup has ‹ › and a swipe that step one calendar day
  at a time and page the graph when they leave it.

*From the design step* (`design-brief.md` §6.1–§6.2), also in this slice:
- the chart paper, and the bleeding and secretion rows under the plot. How
  to align them with Recharts' plot is *unverified*; measure it with
  screenshots at 14 and 90 days;
- ‹ › paging by the whole range, and Custom as a sixth preset;
- the popup's fixed height, with locked top and bottom and a scrolling
  middle that includes the notes.
- Decide whether the line enters from the window's edge, and whether to
  animate. Any screenshot test needs the animation off.
- Two **readings** need confirming or writing into `fam-rules.md` §7:
  - normal, disturbed, missing, normal doesn't connect;
  - a tag on a day without a temperature is a gap.

*From Slice 5, as built* (`tech-stack.md` §3, §8):
- **No endpoint returns a range yet.** `GET /api/days/{date}` answers one
  day, with six queries in one transaction (8.6–11.9 ms median, locally).
  The graph must not call it once per day.
- **The cycle answer is already split for a range:** `readCycle`
  (`internal/api/day_cycle.go`) reads the stored facts, and `cycleFor` needs
  no database. A range builds `fam.NewCycles` once and asks `DayOf` per
  day; `cycleDayFor` already gives the JSON's three kinds.
- **The day popup's "Show day" lands on a screen that changes cycles:**
  saving a start there renumbers the graph's days. The graph must read
  again when it comes back, not keep what it had.
- **The two bleeding rules share one lookback,** `readEarlier`: the most
  recent earlier entry, whatever its date. The graph only shows bleeding;
  it must not grow a second reading of "previous day".

*Planned (3 December 2026).* What the lines above didn't say:
- **Recharts 3.10.1, as the spike measured** (Pe'er), not 3.11, whose
  first release changed the dots layer the spike relied on.
- **One range endpoint, `GET /api/days?from&to`,** every day of at most 90,
  built with five queries whatever the length. The plotted value, the
  raw value, "adjusted?", the timing flag and the cycle day all come from
  Go. No migration (`tech-stack.md` §3).
- **The window and the open popup are in the address,** so Back returns to
  them, read again, and a phone's Back closes the popup (Pe'er).
- **The rows under the plot are measured three ways** before one is
  picked (Pe'er), between PRs 5 and 7.
- **The two readings are rules now** (`fam-rules.md` §7), with vectors
  L1–L9 tested in the page; the range cap has R1–R8.
- **"Show raw readings" is per device; Dates/Cycle is hidden** until
  Slice 7 (Pe'er). No animation; the line never enters from the edge.

The decisions are in `tech-stack.md` (§3: the range; §8: the screen),
`fam-rules.md` (§7, §9.1, §12.9, §12.14), `design-brief.md` (§6.1, §6.2,
§9) and `spec-v1.md` (§9.3). One concern per PR, merged one at a time, in
this order:
1. these documents;
2. `internal/fam`: `CheckRange`, with R1–R8 first;
3. the query `ListEntriesInRange`, with its isolation tests, as
   `madam_app`; no handler uses it yet;
4. `GET /api/days`, built from `readCycleFacts`, split out of
   `readCycle`;
5. Recharts and `react-is`, alone; then the rows' measurement and Pe'er's
   pick;
6. the page's library, without React: the line's runs, the window and its
   paging, taps and density, the address, the words;
7. the chart on `/design`, with made-up data. Once merged, it is what the
   first user looks at on her phone (§6);
8. the home screen's graph, its controls and browser checks, staged and
   real. Taps open the day screen until 9. **Merged only after both
   first-user checks of §6;**
9. the day popup;
10. the record: what was built and measured, `build-log.md`, `CLAUDE.md`.

No new dependency beyond Recharts and `react-is`. Not in this slice: the
cycle view (Slice 7), statistics (Slice 8), the unit switch (Slice 9).

**✅ Done (3–12 December 2026, PRs #77–#95, and this record).** The graph
is the home screen on production, over real data: the date view, presets
and Custom, ‹ › paging, the bleeding and secretion rows, the legend with
"Show raw readings", and the read-only day popup with "Show day".
- **AC-10, AC-11, AC-15 and the visible halves of AC-3 and AC-13 pass,**
  in the staged browser checks (`chart.mjs`, `graph.mjs`) and against the
  real server (`graph-real.mjs`). At the API, `TestRangeFor` checks AC-3's
  on-time reading, AC-10's `disturbed` and AC-13's `reading: null`.
- **AC-16 holds** for `ListEntriesInRange` (A naming B gets nothing, not
  even A's own rows) and through `GET /api/days`: B's days on the same
  dates leave A's answer byte for byte unchanged. As `madam_app`, locally
  and in CI.
- **Built in the planned order,** with no migration, so no production
  round. Two PRs joined between the planned ones, both Pe'er's decisions
  after the first user looked at `/design`: sticky secretion became grey
  (#87), and a fever became a marker at the axis's edge (#94). PR 6 was
  split in two (#84, #85) to keep each review small.
- **One dependency added, as planned:** Recharts 3.10.1 with `react-is`
  19.3.1 (#82), held back from Dependabot since #92.
- **Changed from the plan:** the popup only shows a day and never edits
  (Pe'er, 9 December, `design-brief.md` §6.2); its Timing row shows only
  on an adjusted reading. The rows are option C, one SVG (Pe'er,
  6 December).
- **Still open:** the 90-day `GET /api/days` on production (a median of
  4.4–7.5 ms over five local runs, five queries); the graph and popup on
  an iPhone. On Android, Pe'er checked the popup and the phone's Back
  (11 December).

### Slice 7 — Cycle view

The second view on the graph: one cycle at a time, with previous/next navigation.
Cycle day on the X axis, `?` inside an unknown-start cycle, blank outside any
cycle. When the day popup steps out of the cycle shown, the view moves to the
cycle holding that day (`design-brief.md` §6.2).

*From Slice 5, as built:* the day screen's `cycleLine` (`lib/dayText.ts`)
already words `in_cycle`, `unknown` ("?") and `outside` (blank); the view's
X axis should take its kinds from the same JSON, not from its own reading
of the dates.

*From Slice 6, as built* (`tech-stack.md` §3, §8):
- **Every day of `GET /api/days` carries `cycle`** (`kind`, `number`,
  `day`) and `is_start`, from `fam`. The cycle view's X axis reads the
  same JSON.
- **The popup steps through `stepDay`** (`lib/graph.ts`), which takes a
  window and returns the next one. "Moves to the cycle holding that day"
  is a second kind of window there.
- **The address** (`lib/routes.ts`) ignores parameters it doesn't know,
  so a `view=` can join it without breaking a saved `/`.
- **A range is at most 90 days** (`fam-rules.md` §9.1), and a cycle has
  no maximum length (§5.1). The cycle view must decide what a longer
  cycle reads.
- **The Dates/Cycle toggle has its place:** ⓘ is alone on the controls'
  first row, waiting for it (`design-brief.md` §6.1).

*Acceptance criteria:* AC-18 to AC-23 (`spec-v1.md` §12), AC-12's graph half
(in AC-20), and AC-16 for the new endpoint.

*Planned (12 December 2026), approved by Pe'er.* What the lines above
didn't say:
- **Neither the spec nor this file named any criteria,** so AC-18 to AC-23
  are new.
- **The list of cycles is its own endpoint,** `GET /api/cycles`. Slice 8
  adds its statistics to it.
- **A cycle over 90 days is shown in parts,** counted back from its last
  day. The cap stays.
- **The address names a date,** read as "the cycle holding this day", so
  neither renumbering nor a deleted start breaks a saved one, and the
  unknown-start cycle needs no word of its own.
- **The days before a known first start are a page too,** "Before cycle 1"
  with blank cycle days. The spec said "one cycle" and this slice said
  "blank outside any cycle"; hiding them would have hidden what she logged.
- **The view isn't remembered:** `/` is always Dates.
- **At least 14 columns,** so a new cycle fills up from the left.

The decisions are in `tech-stack.md` (§3: the endpoint; §8: the view, with
the order of the nine PRs), `fam-rules.md` (§5.4, §12.3), `design-brief.md`
(§6.1, §6.2) and `spec-v1.md` (§9.1, §9.3, §12). No new dependency. Not in
this slice: statistics and the cycles screen (Slice 8), the unit switch
(Slice 9).

**✅ Done (12 December 2026, PRs #97–#105, and this record).** Cycle view is
on production: the Dates/Cycle toggle, one cycle at a time with ‹ ›, the
days before the first start, long cycles in parts, and the popup stepping
from one cycle into the next.
- **AC-18 to AC-23 pass,** AC-12's graph half in AC-20 included, staged
  (`cycle.mjs`) and against the real server (`cycle-real.mjs`, with an
  account that answered "I don't know"). The real pass also sees AC-8's
  renumbering in `GET /api/cycles`. "Before cycle 1" is checked staged and
  in Go, not in the real pass, whose account has an unknown start.
- **AC-16 holds** for `GET /api/cycles`: B's starts and entries leave A's
  answer byte for byte unchanged. As `madam_app`, locally and in CI.
- **Built in the planned order,** with no migration, no new query, no new
  dependency and no production round. One PR joined: from day 100 the Day
  row's labels ran together (#103), seen in a screenshot of PR 7's screen.
  It was true of Dates view since Slice 6.
- **Merged by Claude,** one at a time, as Pe'er allowed for this slice.
- **Still open:** `GET /api/cycles` on production (a median of 7.1 ms
  locally, three queries); Cycle view on a real phone.

### Slice 8 — Cycles and stats

The stats screen: current cycle, the four statistics with "based on N cycles"
shown once under them, the bar chart with the ongoing cycle faded, and the
cycle list (`design-brief.md` §6.4).

*Acceptance criteria:* AC-12 in full, AC-24 to AC-26, and AC-16 for what
`GET /api/cycles` gains.

*From the Slice 5 plan:* **AC-8's last half.** Marking an earlier start must
change the statistics shown, and Slice 5 could check that only in `fam`
(C10's lengths) and on the day screen's title. Check it here through the
stats endpoint and screen.

*From Slice 7, as built* (`tech-stack.md` §3, §8):
- **`GET /api/cycles`** already answers every cycle's number, start, end
  and length, and the days before the first one. The statistics join it as
  one more field; the cycle list needs nothing new.
- **A cycle opens on the graph** at `/?view=cycle&cycle=<its start>`
  (`graphPath` in `lib/routes.ts`). The page finds the cycle holding that
  date, so a link outlives a renumbering.
- **The current cycle has no `end` and no `length`:** the server doesn't
  know her today. The page counts its days so far from the device's date.
- **The cycles' words** are in `lib/graphText.ts` (`cycleTitle`,
  `cycleDates`), written for one page of the graph, a part included.
- **`cycle-real.mjs`** starts from an account with no rows, and
  `make browser-check` deletes them just before it. A real pass for the
  statistics needs the same.

*Planned (13 December 2026), approved by Pe'er.* What the lines above
didn't say:
- **The screen gets criteria of its own,** AC-24 to AC-26 (`spec-v1.md`
  §12), and AC-8's statistics have numbers, A9 (`fam-rules.md` §12.6).
- **`stats` is one field of `GET /api/cycles`,** the average in whole
  tenths, `null` with no completed cycle.
- **The words are the design's:** "Cycle 4, day 8" and the longer note.
- **The mock's bar chart breaks from the fifth cycle,** so the plan decides
  it for any number of cycles and for one far over 35 days: every bar, the
  labels thinned, the axis at most 49 days with a long bar cut. Our own
  SVG, not Recharts.
- **Days before a known first start are not in the list.**
- **The screen is `/cycles`,** and a row pushes Cycle view, so Back returns
  to the list.
- **A real pass of its own,** `stats-real.mjs`, after a third delete.
- **Claude merges this slice's PRs,** and stops for Pe'er before the bar
  chart's.

The decisions are in `tech-stack.md` (§3: the field; §8: the screen, with
the order of the seven PRs), `fam-rules.md` (§8, §12.6), `design-brief.md`
(§6.4) and `spec-v1.md` (§10, §12). No new dependency.

**✅ Done (13 December 2026, PRs #108–#114, and this record).** The Cycles
screen is on production at `/cycles`: the current cycle, the four
statistics and their note, a bar for every cycle, and a row for each that
opens it in Cycle view.
- **AC-24 to AC-26 pass,** staged (`stats.mjs`) and against the real server
  (`stats-real.mjs`). **AC-12 passes in full:** its screen half from "I
  don't know" until a known cycle completes, for real. **AC-8's statistics
  half passes** at the endpoint (A9, in Go) and on the screen, with a start
  marked on the day screen.
- **AC-16 holds** for what `GET /api/cycles` gained: B's starts between A's
  leave A's `stats` unchanged, byte for byte, as `madam_app`.
- **Built in the planned order,** with no migration, no new query, no new
  dependency and no production round. One PR joined: `cycle-real.mjs` had
  compared the whole answer of `GET /api/cycles` and failed from #109 on
  (#112).
- **Pe'er looked at the bar chart** before it merged (#111), and Claude
  merged the rest, as allowed for this slice.
- **Still open:** `GET /api/cycles` on production (a median of 3.0–6.3 ms
  locally, the same three queries); the Cycles screen on a real phone.

### Slice 9 — Settings and account

Units, the measurement-time change flow with its guardrails and history, log out,
and account deletion (our data cascades, then the Supabase identity is deleted).

*Decided in the Slice 2 plan* (`tech-stack.md` §4): the identity is deleted
with a Supabase **secret key** kept in Secret Manager, used by one handler.
It is the fifth active secret version of the six that are free. Our row
goes first, then the identity. The sign-in screens' own "Log out" exists
since Slice 2; this slice moves it into Settings.

*From Slice 8, as built* (`tech-stack.md` §8):
- **The graph's app bar holds "Cycles" and "Log out".** Settings takes "Log
  out"'s place; "Cycles" stays.
- **A screen reached from the graph** pushes with `fromGraph`, and its
  "‹ Graph" is `leave(HOME)`: `components/BackButton.tsx` draws it, and
  `CyclesPage.tsx` is the example. A screen that reads data again when the
  tab comes back uses `lib/useReadAgain.ts`.
- **The Cycles screen shows no temperature,** so the unit switch leaves it
  alone.
- **Each real pass that needs an account with no rows** costs one more
  delete in `make browser-check` (three now). Deleting the account itself
  ends every later pass, so account deletion's real pass must run last, or
  on an account of its own.

*Acceptance criteria:* AC-9.

*Planned (13 December 2026), approved by Pe'er.* What the lines above
didn't say:
- **The screen is `/settings`,** "Cycles  Settings" in the graph's app
  bar, "‹ Graph" as on Cycles, and "Log out" in its Account group.
- **The unit is `PATCH /api/me`,** saved on tap. Everything that shows a
  temperature follows it, **the day screen's input included**, which needs
  the °F conversions copied into the page's live line, with the shared
  checksum grown to match.
- **The measurement time** is `GET` and `POST /api/measurement-times`, under
  a lock on her `users` row so two changes can't pass the guardrails
  against the same period. A third guardrail refuses the time already in
  effect.
- **The latest change can be undone** (`DELETE
  /api/measurement-times/{from}`). Without it, a mistyped time could never
  be corrected for the dates it covers. It needs migration `00005`
  (`DELETE` on the periods), the slice's one migration.
- **Account deletion** is our row, then the identity, as decided in Slice
  2; a failed second step is a "Try again". A token that outlives its
  identity can't create the account again: Supabase is asked once, when
  a `users` row would be created.
- **The secret key** is `SUPABASE_SECRET_KEY`, required at start-up and
  checked for `sb_secret_`, from `madam-supabase-secret-key:1` in
  production. A spike on madam-dev measures the admin API first.
- **Deletion is checked for real on a throwaway account,** made with the
  admin API by `run.sh` and checked from the shell (no row in any table,
  no identity), last in `make browser-check`. `settings-real.mjs` checks
  AC-9 after a fourth delete.
- **The toast lets taps through.**
- **New criteria:** AC-27 (the change and undo), AC-28 (°F), AC-29
  (deletion), with vectors MC1–MC9, U1–U4 and H1–H2.
- **Claude merges this slice's PRs,** and stops for Pe'er before the
  Settings screen's, before "Delete account"'s, and before any PR waiting
  on a manual step: the production secret, and `make migrate-prod`.

The decisions are in `tech-stack.md` (§3: the routes; §4: deletion and the
key; §8: the screen, the checks and the order of the fourteen PRs),
`fam-rules.md` (§4, §12.8), `data-model.md` (§4.4, §8.8), `design-brief.md`
(§5, §6.1, §6.5) and `spec-v1.md` (§2, §7, §11, §12). No new dependency.

**✅ Done (14 December 2026, PRs #116–#131, and this record).** Settings is
on production at `/settings`: the unit, saved on tap and followed by every
screen that shows a temperature, the day screen's input included; the
measurement time with its history, its change and the latest change's undo;
Log out; and Delete account, which erases her rows and then her login.
- **AC-9 and AC-27 to AC-29 pass,** staged (`settings.mjs`, `day.mjs`,
  `graph.mjs`) and against the real server (`settings-real.mjs`), and
  AC-29 end to end on a throwaway account (`delete-real.sh`): no row of it
  in any table with a `user_id` column, nor in `users`, and the admin API
  answers 404 for its login.
- **Every guardrail of `spec-v1.md` §7 holds** in `fam` (MC1–MC9, U1–U4,
  H1–H2), at the API and in the form, and the real server refuses each.
- **AC-16 holds** for every new endpoint, through the API and as
  `madam_app`, the caller's own rows included.
- **Built as planned, in seventeen PRs where thirteen were planned** (the
  plan's fourteen steps include the spike, a branch that was never
  merged, `spike/admin-api`). Not quite in its order: the undo route (PR
  5, #120) waited for `make migrate-prod`, and the °F screens (PR 10,
  #122) were ready, and merged, before deletion (PR 8, #124). The four
  more: `.claude/worktrees/` ignored so `make migrate-prod` would run
  (#123), a smoke-test fix found on production (#125), a corrected comment
  about logging out offline (#129), and PR 13 split in two (#130, #131).
- **Pe'er's manual steps:** `make migrate-prod` for `00005`, and the
  production secret `madam-supabase-secret-key:1`, each before the PR that
  needed it.
- **Pe'er looked at the Settings screen (#127) and Delete account (#128)**
  before they merged. His look changed both delete questions: keeping is
  the pink answer. He also deleted an account through the screen on
  madam-dev. Claude merged the rest, as allowed for this slice.
- **Still open:** the new routes' timings on production; Settings, °F and
  deletion on a real phone; whether Supabase's logs or backups keep
  anything after a deletion (§5, the legal check).

### Slice 10 — v1 review pass

The repository has been public since day one (`tech-stack.md` §12), so this is a
final sweep, not the moment it goes public.

Scan the Git history for secrets. Remove the `/design` component gallery
(`frontend/src/pages/DesignPage.tsx`, added in the design foundation for
checking components on a phone). Confirm every `.sql` query filters by `user_id`.
Confirm every table has an RLS policy and `FORCE` set. Write the portfolio README
with screenshots and the live URL. Add the `LICENSE` (MIT). Then tag `v1.0.0`.

*Planned (15 December 2026), approved by Pe'er.* What the lines above
didn't say:
- **The history scan is our own search,** of a mirror with every pull
  request's commits, which GitHub keeps after a squash merge. It is
  committed so it can run again before sign-up opens.
- **The browser checks leave `/design` first,** then the page goes: the
  staged scripts open an unknown `/api/` path to set their session, the
  gallery's checks move to the screens that use each component, and
  `chart.mjs` measures the real screens over a staged server.
- **The `user_id` filter gets a lasting test,** with no database, beside
  `TestSchemaChecklist`, which already covers RLS and `FORCE`.
- **`v1.0.0` waits until she relies on the app** (`tech-stack.md` §12).
  She doesn't yet, and she uses an iPhone, so the iPhone checks come
  before the tag. Everything else in this slice can be done without it.
- **The CLAUDE.md trim is its own PR, last.**
- **Claude merges** the plan, the scan, the test, the licence and the
  record, and stops for Pe'er before the rest.

The decisions and the order of the eleven PRs are in `tech-stack.md` §12.
No new dependency.

---

## 5. Post-v1, in rough order of value

- **Nightly `pg_dump`** to encrypted storage. Free, and turns "lose the database,
  lose everything" into "lose a day". The single highest-value thing on this list.
- The legal and privacy check, **before** sign-up is opened to anyone beyond the
  invite code. It includes a question Slice 9 left open: whether Supabase's
  logs or backups keep anything of an account after it is deleted (our rows
  and the login are gone; `tech-stack.md` §4).
- Paper-chart-style export (v2).
- The WhatsApp bot (v3) — another client of the same API.
- Everything in `spec-v1.md` §14.

---

## 6. Open items this plan depends on

Two needed the first user, not us. Both were answered through Pe'er before
Slice 6's graph shipped (7 December 2026):

- ~~**The direction of the correction**~~ — early adds, late subtracts:
  confirmed, with the rate (`fam-rules.md` §3.2).
- ~~**The design on her phone**~~ — she looked at `/design`'s chart. The
  90-day view's dots are close, which is fine for a view meant for trends;
  milky and sticky were too alike, so sticky became `muted` at 35% (#87).
  Pe'er approves the design (`design-brief.md`); her check was about
  readability, not taste.

The rest are in `CLAUDE.md`'s verification list and are attached to the steps
above where they get answered.
