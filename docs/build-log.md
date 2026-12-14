# Madam — Build Log

A retrospective of how the project is actually being built: decisions, the
reasons behind them, and what was learned. One entry per phase, slice or
significant event, newest at the bottom.

This is the *story*. The decisions themselves live in the other documents
(`tech-stack.md`, `data-model.md`, `build-order.md`); this file links to them
rather than repeating them. It leaves out routine steps and small errors.

---

## Before the build: planning and setup (up to October 2026)

**What happened.** Six planning documents were written before any code:
`project-brief.md`, `tech-stack.md`, `data-model.md`, `fam-rules.md` (with the
test vectors that will become the first unit tests), `spec-v1.md`, and
`build-order.md`. Then the machine, the repository and the cloud accounts were
set up.

**Decisions worth remembering, with the reason in one line each:**

- **Public repository from day one.** On GitHub's free plan, branch protection
  only exists on public repos. Defences: `.gitignore` for `.env`, secret scanning
  and push protection, and Claude Code denied from reading `.env`.
- **Cloud Run in Belgium (`europe-west1`), not Frankfurt.** Belgium is in the
  cheaper pricing tier.
- **A spend cap, not just a budget alert.** An alert doesn't stop spending; a cap
  does.
- **Supabase in Frankfurt, two free projects** (`madam-dev`, `madam-prod`). The
  free plan pauses inactive projects, so a keepalive job is required, not
  optional.

**Learned from the machine.** The laptop has no IPv6, so Supabase's direct
connection is unreachable and the session pooler is used. Outgoing SSH is reset,
so Git uses HTTPS. Both cost time to discover, which is why they're in
`CLAUDE.md`.

---

## Phase 0a — Local skeleton (21 October 2026, PR #5)

**Goal.** The thinnest possible working backend: a Go module, `GET /healthz`
returning `ok`, a Makefile, and CI that runs build, test and lint on every PR.

**How it was done.** Claude proposed a plan, listing each open decision with
its options and trade-offs. Pe'er chose (all the recommended options in this
case), and only then was code written. That pattern, *plan, choose, then
code*, is the working method for every slice.

**Decisions** (details in `tech-stack.md` §10 and `CLAUDE.md`):

| Decision | Choice | Why |
|---|---|---|
| `go` line in `go.mod` | `go 1.27` | It's a minimum, not an exact version. Any 1.27.x works and nothing auto-downloads. `go mod init` wrote `1.27.1`; changed on purpose. |
| Pinning tools | golangci-lint as a pinned binary. goose and sqlc in a separate `tools/go.mod` (from 0c) | golangci-lint's own docs advise against `go tool`. A separate module keeps big tool dependency trees out of the app. |
| Local Postgres | Docker Compose, waiting on a `pg_isready` healthcheck | A started container isn't a ready database. The check uses TCP because of a socket-check false positive during first start. |
| Choosing a database | `make <target> DB=local\|dev` | The app only knows `DATABASE_URL`. The Makefile decides, and there's no option that points at production. |
| Dependabot | Weekly grouped updates, plus security alerts and fixes | Small dependency surface, so start the habit while it's cheap. |

**After CI existed,** `ci` became a **required status check** on `main`, tied to
the GitHub Actions app so no other tool can post a fake `ci` result.

**Verified rather than assumed:**
- `setup-go` turns `go 1.27` into the newest patch: CI ran **go1.27.3** while the
  laptop had 1.27.1. The laptop was then updated to match.
- The Postgres readiness wait is reliable: three runs from an empty database were
  ready in about 3.5–4.2 seconds.

**Surprise: GitHub Actions dropped events.** Opening the PR triggered no CI run.
Closing and reopening the PR did. Later, the check stayed "in progress" for
minutes after the job had finished, which blocked the merge until it caught up.
The merge to `main` also triggered no run. GitHub's status page said everything
was fine, and the cause is unknown.

On the next PR (#6) the run *did* start, but it was shown as "in progress" for
about 30 minutes. The step timestamps showed the job itself had finished in 45
seconds; only GitHub's reporting of the result was late.

**Lessons:**
- When CI doesn't appear, check GitHub's side (`gh run list`, the check runs)
  before suspecting the workflow file.
- When CI looks slow, compare the job's step timestamps with when the run was
  marked complete. That tells a slow pipeline apart from slow reporting.

**Decision:** add a manual "Run workflow" button (`workflow_dispatch`) only if a
run ever fails to *start* again. It wouldn't help with slow reporting, which is
what PR #6 showed.

**The laptop's Go was updated** from 1.27.1 to 1.27.3 to match CI. Claude
downloaded the official file and verified its checksum. Pe'er ran the two `sudo`
commands in a separate terminal, because replacing `/usr/local/go` needs
administrator rights, which deliberately need a password.

**Process changes that came out of this phase:**
- Pe'er asked that every command be explained (what it does, why, what the flags
  mean), and that this log be kept. Both are now in `CLAUDE.md`.
- **One session per phase.** Each bigger phase starts in a fresh Claude Code
  session with a prompt written at the end of the previous one. Before closing a
  phase, the decisions are checked against the documents that own them, so the
  next session can rely on the documents rather than on memory.

---

## Phase 0b — Deployed (22 October 2026, PR #8)

**Goal.** The 0a server in a container, on Cloud Run in Belgium, at a public
HTTPS URL, inside the cost guardrails.

**Surprise before any code: `/healthz` can't work on Cloud Run.** Pe'er
remembered that Cloud Run reserves some paths ending in `z`. Google's known
issues page confirmed it ("some paths ending with `z`", and advice to avoid them
all), and after deploying, a test confirmed it too: `/healthz` returns Google's
own HTML 404 and never reaches the app. The endpoint became `/api/health`.
Starting the `/api/` prefix now gives 0e a one-line rule for the embedded
frontend: anything not under `/api/` is the React app. The rename went into
the 0b PR as its own first commit, because it exists only to make the deploy
work.

**Decisions** (details in `tech-stack.md` §7, As built):

| Decision | Choice | Why |
|---|---|---|
| Runtime image | distroless static, `nonroot` | No shell or package manager, but it has the CA certificates 0c needs for TLS. 4.2 MB compressed |
| Build context | repository root, `.dockerignore` as an allowlist | `.env` can't enter the build, so it can't end up in a pushed image |
| Where deploys come from | the laptop, `make deploy`, refusing a dirty tree | No keys exist anywhere. Deploy on merge with Workload Identity Federation became its own step, 0c′, because IAM problems are a separate species from deploy problems |
| Runtime identity | a new `madam-run` service account with no roles | The default compute account has `roles/editor` on the project |
| Image cleanup | keep the 5 newest, delete the rest after a day, enforced from the start | Free storage is 0.5 GB. Google documents that a serving revision keeps its own copy of the image, so cleanup can't break the live app. A dry run with one image would have logged nothing, so it was skipped |
| Startup CPU boost | explicitly off | gcloud turns it on by default for new services, and it's billed. Found in `gcloud run deploy --help`, not in our docs |

**Verified rather than assumed:**
- The base image tags and Action versions were looked up in the registries on
  the day: `golang:1.27.3` was the newest 1.27, matching the laptop.
- The spend cap showed **Configured** before the first deploy.
- `gcloud run services describe` showed the deployed settings matching the plan.
- The server's `shut down cleanly` log line, written on SIGTERM, doubled as the
  proof that an instance had scaled to zero before each cold-start sample.
- **Cold start: under a second**, against an assumed "second or two": a median
  of 0.81 s end to end from Israel, with about 0.2 s of that being the container
  start. A background script waited each time for the instance to scale to zero
  (15 minutes, consistently), then timed one cold and three warm requests. The
  laptop's view, the request logs and Cloud Run's startup metric agreed.

**Worth remembering:** the server logs plain text (slog's text handler), so on
Cloud Run its lines are in `textPayload`, not `jsonPayload`. Log queries have
to match that.

**Lesson:** read the platform's known-issues page before naming anything public.
The conventional name (`/healthz`, a Kubernetes habit) was exactly the one the
platform reserves.

---

## Phase 0c — Database connected (4 November 2026, PR #9)

**Goal.** Migration `00001` (`users`), one sqlc query, and `/api/health`
reading a row from Supabase at the public URL. Along the way, answer the
verification items on types, table ownership and latency.

**Decisions** (details in `tech-stack.md` §5–§7 and §12):

| Decision | Choice | Why |
|---|---|---|
| How Cloud Run connects | Session pooler, like the laptop | The transaction pooler solves a scale problem we don't have. IPv6 to the direct connection would need a VPC, a subnet and a new IAM role |
| TLS | `verify-full` against Supabase's own root CA, committed | `require` accepts any certificate. The server refuses to start otherwise |
| Where the URL lives | Secret Manager, version pinned in the Makefile; `madam-run` may read that one secret | Never on the laptop, never readable in revision settings, and 0c′ needs no database credential |
| Migrations to production | `make migrate-prod` from the laptop, own secret, typed confirmation | CI would hold an owner credential in GitHub. Revisit in 0c′ |
| The health query | `SELECT 1`, touching no table | A query on `users` would break under 0d's RLS and leak the user count. `CLAUDE.md`'s `user_id` rule was reworded to "tables holding user data" |
| Startup | Fail on bad config, not on an unreachable database | A bad deploy fails safely; a paused Supabase doesn't crash-loop instances |
| CI | Postgres service, migrations applied, integration tests, generated-code check | Broken SQL fails the PR instead of reaching dev or prod |

**Surprise: Supabase's certificates come from a private CA.** A TLS handshake
with the pooler, before any code, showed a chain ending in "Supabase Root 2021
CA", which no system trust store contains. So "TLS on" had to mean
`verify-full` plus our own copy of the root. That copy came from the dashboard,
and its fingerprint was checked against the one the server sent, because a
root the server supplies itself proves nothing.

**Surprise: pgx's quiet fallbacks.** Two of them, each found by a failure:
- pgx reads the `PGSSLROOTCERT` file **even with `sslmode=disable`**. Exported
  globally, it broke the local database before the file existed.
- The first `.env` line held only `?sslmode=verify-full`, because the
  instruction said "append" to a line that didn't exist yet. pgx read it as
  `key=value` text and fell back to a local Unix socket as the OS user: a 503
  that looked like a network problem. The server now refuses anything that
  isn't a `postgres://` URL.

**The startup check paid for itself on the first deploy.** Secret version 1
lacked `?sslmode=verify-full`. The new revision refused to start, Cloud Run's
startup probe failed, and traffic stayed on the old revision. The fix was
version 2, a one-line pin change and destroying version 1. One cost remained:
`make migrate-prod` has no such check, so migration `00001` ran over encrypted
but unverified TLS.

**Verified rather than assumed:**
- **Type mappings** with a scratch table and a round trip through Postgres. The
  one that would have bitten later: a `nil` Go slice is written as `NULL`, so
  it fails on the `NOT NULL` arrays. **`-infinity` round-trips**, so that spike
  is answered (`data-model.md` §10).
- **Supabase's roles.** `postgres` owns goose's tables and **has `BYPASSRLS`**,
  so 0d's separate role is required, not a precaution. Supabase also grants its
  API roles full access to new tables despite "expose new tables: off"
  (`data-model.md` §9).
- **Latency:** about 11 ms per Belgium → Frankfurt round trip, inside Google.
  pgx's ping on connections idle for more than 1 s showed up as exactly a
  second round trip.
- **Cold start** with a database: median 0.87 s end to end (0b: 0.81 s). The
  container starts just as fast, because the pool connects on first use; the
  first query adds ~0.05–0.1 s for the connection to Frankfurt. One instance
  was shut down 7 s after its last request, so Cloud Run's 15-minute idle
  time is typical, not guaranteed. Every sample was checked as a genuinely new
  instance by its instance ID in the logs.
- CI's integration test really ran. The Test step's logged environment showed
  the database URL, and the test skips only without it.

**Lessons:**
- **Measure the transport before choosing a setting.** One `openssl` handshake
  changed the TLS decision before any code depended on it.
- **When a library falls back quietly, make the app refuse loudly.** Both of
  this phase's confusing failures came from pgx doing something reasonable
  with input it should never have accepted.
- **Instructions about secret files must say the whole thing.** "Append X to
  the line" assumed a line existed. Claude can't see `.env`, so instructions
  for it have to describe the complete, finished line.

---

## Phase 0c′ — Deploy on merge (5 November 2026, PRs #11 and #12)

**Goal.** Every merge to `main` deploys itself, with no key anywhere, so `main`
and the live app can't drift apart.

**Why it mattered, measured on the first morning.** The live revision ran
`93c33e9`, a 0c *branch* commit. `make deploy` had run from the branch, and a
squash merge gives the merged commit a new hash. So the live tag named a
commit that `main` didn't contain.

**Decisions** (details in `tech-stack.md` §6, §7 and §12):

| Decision | Choice | Why |
|---|---|---|
| Authentication | Workload Identity Federation through a service account, `madam-deployer` | No key exists anywhere. One identity to inspect or disable |
| The condition | Repository by numeric ID, `main`, push or "Run workflow", `ci.yml` only, GitHub's runners | Refuses forks, PRs, other branches and other workflows, and `pull_request_target`, which runs with `ref` set to `main` |
| Roles | Four, each bound on one resource, none on the project | The narrowest that a deploy needs |
| Gate | A `deploy` job in `ci.yml` after `ci` | The merged commit itself is tested, because the required check isn't strict |
| Flags | CI runs `make deploy` | One copy, so CI and the laptop can't drift |
| Public access | `--allow-unauthenticated` removed; the `allUsers` binding stays, set once | With the flag, gcloud re-sets the IAM policy on every deploy, which the deployer may not do |
| Missing runs | A "Run workflow" button now | Changed 0a's "only if it happens again": a missing run is now a missing deploy |
| Migrations | Still from the laptop, as two PRs | The owner credential stays out of GitHub's reach, and production only runs migrations that are on `main` |
| Guards | `deploy` and `migrate-prod` accept only a clean, latest `main`; `migrate-prod` also requires `verify-full` | Prevents another `93c33e9`, and closes 0c's unverified-TLS gap |

Pe'er accepted all the recommended options, and asked for documentation solid
and concise enough to learn from. §7 now opens with the flow in six steps, a
glossary and "When something goes wrong". That's the shape for later
infrastructure, too.

**Verified rather than assumed:**
- **The condition refuses a non-main ref.** A temporary job asked for a token
  from a push to the PR's branch, identical to a real deploy except for the
  branch, and from the PR itself. Both were refused: "The given credential is
  rejected by the attribute condition." Google doesn't say which clause failed,
  so only a test that changes one thing shows which rule fired.
- **The roles were enough, and the deployer needs no secret access.**
  `run.developer` bound on the service alone can deploy, and `--set-secrets`
  works without Secret Manager access for the deployer. Only `madam-run`
  needs it.
- **Three deploys in a row** (#11, #10, #12): each live within about 2 minutes,
  with the image tag equal to the merge commit and `madam-deployer` as the
  deployer in the audit log.
- `madam-migrate-url` passes the new `verify-full` check. It was piped in,
  never printed.

**Surprises:**
- Google's docs couldn't be fetched in the session, so gcloud's own source
  and `gcloud iam roles describe` answered instead. The source showed that
  `--allow-unauthenticated` calls `SetIamPolicy` on every deploy, even when
  nothing changes.
- The first audit-log search found deploys with no caller. It had matched
  Cloud Run's `system_event` log; who asked is in **Admin Activity**.
- The GitHub identity in that log uses GitHub's newer ID-based subject
  (`repo:peerbenmoshe@100029602/madam@1425598027:…`), which applies to
  repositories created after July 2026.
- Dependabot's `cel-go` PR waited until the first automatic deploy had been
  verified on its own, so that deploy carried one change. The PR then became the
  second test, and its security alert closed by itself once the fix reached
  `main`.

**Lessons:**
- **A deploy credential is data access.** The deployer can run any image as
  `madam-run`, which can read the database URL. What protects the data is the
  condition and branch protection, not the roles' names.
- **Test a security rule by changing one thing.** A refusal for several
  reasons at once proves less than it seems.
- **When the docs are out of reach, the tool's source and the role
  definitions are authoritative.** Both are on the laptop already.

---

## Phase 0d — Isolation plumbing (5 November 2026, PRs #14, #15 and #16)

**Goal.** The app connects as a role that Row Level Security actually applies
to, and a test proves it: I3, a query as that role with the wrong user id set
returns zero rows.

**Decisions** (details in `data-model.md` §9 and `tech-stack.md` §1.4, §5, §7):

| Decision | Choice | Why |
|---|---|---|
| The role | `madam_app`, created in migration `00002`, `NOBYPASSRLS`, owning nothing | `postgres` has `BYPASSRLS`, so it was required, not a precaution |
| Its password | None in Git: `\password` on Supabase, a throwaway one set by the Makefile locally and in CI | The repository is public. psql hashes the password before sending it |
| Privileges | `SELECT, INSERT, UPDATE, DELETE` on `users`; no default privileges | `TRUNCATE` ignores RLS. A forgotten grant fails loudly instead of granting on a table that forgot its policy |
| Supabase's API-role grants | Revoked in `00002`, in a block that runs only where those roles exist | Nothing uses them (Data API off, Auth uses its own role), and they included `TRUNCATE` |
| The setting | `set_config('madam.user_id', $1, true)`, read with `NULLIF(…, '')` | Takes a parameter, unlike `SET LOCAL`; dies with the transaction, so a pooled connection can't carry it over |
| The wrapper | `Store.InUserTx`, a function the handler calls | It commits before the response, so a failed commit can't hide behind a 200. Chosen by Pe'er over the documented middleware |
| The stub identity | Only in a `_test.go` file | Every merge deploys, and Go never compiles test files into a binary |
| PRs | Four: migration, code, the pin alone, docs | The deploy that changed the app's identity carried nothing else, so a 503 would have had one suspect |

**Surprise: `''` is not `NULL`.** `current_setting(name, true)` returns `NULL`
on a connection that never set the value, but `''` on one where an earlier
transaction set it. `''::uuid` is an error. So without `NULLIF`, a query that
skipped the wrapper would have returned nothing on a fresh connection and
failed on a reused one, depending on how pooled connections happened to be
reused. A test case built for this caught it: `22P02 invalid input syntax for
type uuid: ""`.

**Verified rather than assumed:**
- **I3 failed first, three ways, then passed.** As the owner, the test's guard
  refused to run. As `madam_app` with RLS off, I3, `WITH CHECK` and both
  no-setting cases failed, while "a user sees their own row" passed, which is
  why seeing the app work proves nothing. Without `NULLIF`, the
  reused-connection case errored.
- **madam-dev before madam-prod.** Its grants were inspected first. `anon`,
  `authenticated` and `service_role` held every privilege on our tables,
  `TRUNCATE` included; after `00002` only `postgres` and `madam_app` held any.
  `postgres` got ADMIN on the role it created, so `\password` worked. A
  custom role logs in through the pooler as `madam_app.<project-ref>`, and the
  whole suite passed there.
- **Production.** Version 3 was checked with psql before the pin moved. After
  the deploy: health `ok`, the revision references version 3, and
  `pg_stat_activity` shows `madam_app` as the only client besides the checking
  session. Version 2, the `postgres` URL, was then destroyed.
- **The stub is not in the binary** (`go tool nm`). The one symbol matching
  "stub" was `reflect.embeddedIfaceMethStub`, Go's own.

**Surprises:**
- Supabase has its own `auth.users` next to our `users`, so `00002` writes
  `public.users`. Supabase also already uses `app.settings.*`, which made
  `madam.` the safer prefix.
- The pooler replaces `application_name`: every client shows as `Supavisor`.
  So the app's connections are found by role, one more use for having a role of
  its own.
- A second `postgres` row in `pg_stat_activity` looked like a leftover
  connection. Pe'er stopped before destroying version 2 and asked. Its
  `backend_type` showed it was `pg_net`'s background worker, running since the
  database started.
- #14's deploy took 9 minutes instead of 2. The runner sat silent for 6½ minutes
  in `gcloud auth configure-docker` and was slow in `gcloud run deploy` too.
  The next two deploys were back to normal (about 1½ minutes). The cause is
  unknown and outside our code. The deploy job's 15-minute timeout would have
  stopped it without harm.
- The laptop's psql is version 14, and its `\dp` fails on a version-17 server.
  Querying the catalog with `aclexplode` works with any version.

**Lessons:**
- **Make the test refuse to prove nothing.** I3's guard (not a superuser, not
  `BYPASSRLS`, exactly `madam_app`) means a wrong connection can't make it
  pass, and its "own row is visible" case means zero rows can't be an
  accident.
- **When a credential changes, check it before anything depends on it.** The
  pool connects lazily, so a wrong password would have started fine and failed
  on the first request. psql against version 3, while the app was still
  pinned to version 2, was the check.
- **Before destroying something, account for every row.** "Looks like
  `postgres` twice" was worth a second query: `backend_type` and `client_addr`
  tell a process inside the database apart from a connection to it.

---

## Phase 0e — Frontend shell (6 November 2026, PRs #18 and #19)

**Goal.** The React page and the API from one binary at one URL: Vite +
React + TypeScript + Tailwind, built into the image and embedded with
`go:embed`, showing what `/api/health` says.

**How it was done.** Pe'er accepted every recommended option in the plan.
There were two code PRs, Go first: #18 taught the server to serve embedded
files and briefly put `503 frontend not built` live. #19 added the frontend,
so the deploy that changed the page carried nothing else.

**Decisions** (details in `tech-stack.md` §8.4, with §7, §8.2, §10 and §12):

| Decision | Choice | Why |
|---|---|---|
| Node | 26.13.0, exactly, in `.nvmrc` and the Dockerfile; CI checks they agree | Active LTS for 9 days; 24 had just gone to maintenance, and the laptop's 24.21.0 had missed a security release |
| TypeScript | 6.0.3, not `latest` 7.0.2 | typescript-eslint still requires `<6.1`. Vite's own template had moved to TS 7 with oxlint, which would have lost type-aware lint |
| Packages | npm, exact versions, no install scripts, Dependabot with a 7-day cooldown | Nothing extra to pin; the worm route closed; a week for bad releases to be pulled |
| No build yet | A committed `.gitkeep`; pages answer 503 | A fresh clone compiles, and the image can't ship that state: the smoke test would fail |
| `/api` | Its own 404, `no-store`; everything else is the app, with `index.html` for client-side routes | An unknown API path must never look like success |
| Headers | A strict CSP and the usual protections, now | Easiest to keep strict while nothing needs loosening |
| Recharts | Left for the graph spike | 0e has no chart |

**Surprise: chi's inheritance.** chi hands a mounted subrouter its parent's
NotFound handler when it has none (read in its source, `mux.go`). A
page-as-fallback at the top level, the obvious way to write a single-page app
server, would have answered `/api/typo` with `200` and the page. The `/api`
subrouter now has its own 404. Breaking it on purpose made seven router tests
fail, which is how we know the tests guard it.

**Surprise: "latest" wasn't compatible.** Looking every version up on the
day, instead of from memory, found TypeScript 7 as `latest` and the linter
not ready for it. It also found Node 26 newly LTS and the laptop behind on
security. `npm audit` then reported ten "vulnerabilities", which were one
advisory: `minimatch` inside ESLint, fixed only in a major that ESLint
doesn't accept yet. npm's suggested fix was a downgrade. Pe'er chose to
accept and record it; Dependabot independently reached "update not
possible".

**Verified rather than assumed:**
- **Nothing under `/api/` reaches the page**: unit tests, a smoke test on the
  built image in every PR's CI, and the same script at the public URL
  (14/14).
- **A deep link reloads**, at the public URL and on Pe'er's phone.
- **Distroless needs no MIME table**: the script comes back as
  `text/javascript` from the image (Go's built-in table).
- **`ignore-scripts=true` costs nothing**: install and build work.
- **The type-aware lint does something**: removing a `void` produced
  `no-floating-promises`.
- **`make dev` stops cleanly** on Ctrl+C and when Vite dies alone. The first
  design, `trap 'kill 0'`, would have killed `make` too; the server is now
  run as a binary so `$!` is the server, not `go run`.
- **The build is reproducible**: the script's content hash was the same on
  the laptop and in CI.
- **Size and speed**: the image is 5.41 MB compressed (+124 KB for all of
  0e), still distroless. The `ci` job takes about 3 minutes instead of 1½, and
  merge to live about 4½ instead of 2, mostly the uncached `npm ci` inside the
  image build, which runs in both jobs.
- **Cold start is unchanged by the frontend**: container start 20–249 ms (0c:
  28–303 ms). A cold `/api/health` took 0.87–1.33 s, median 1.03 s (0c: median
  0.87 s, overlapping range); the extra was after the container started,
  probably the first Supabase connection. A cold page, with no database, took
  0.88–1.00 s, and its script 0.28 s more (`docs/tech-stack.md` §7).

**Surprises:**
- The merge's CI run looked missing. It wasn't: the merge changed
  `dependabot.yml`, Dependabot started four runs on `main`, and they filled
  `gh run list --limit 4`. Pe'er spotted the real run on the web page. The
  checks now use `--workflow ci.yml`.
- The tool shell still had Node 24 after installing 26: its environment was
  captured when the session started. `make check-node` caught it with a
  clear message, which is what it's for.

**Lessons:**
- **Read the library before trusting the pattern.** The idiomatic
  single-page-app fallback was exactly the bug. Fifteen lines of chi's
  source settled it before any code depended on it.
- **"Latest" is a claim to check, not a default.** The compatible set was
  one major behind on one package, and only a peer-dependency range said so.
- **A count isn't a finding.** Ten audit entries were one advisory in a dev
  tool; reading each one is what turned alarm into a decision.
- **Filter before concluding something is missing.** A busier branch made a
  healthy run invisible in a short list.

---

## Phase 0f — Keepalive (7 November 2026, PRs #21 and #22)

**Goal.** Neither Supabase project may pause. The free plan pauses after a
week of too little activity, and a paused madam-prod is a broken app on the
morning she tries to log a temperature.

**How it was done.** The plan was approved with two choices put to Pe'er
(below). #21 added the workflow. Its first manual run failed on madam-dev, and
#22 fixed that. The first scheduled run passed the same evening.

**Decisions** (details in `tech-stack.md` §5, Mitigation, and §12):

| Decision | Choice | Why |
|---|---|---|
| Production | `curl` of the public `/api/health` | It already queries madam-prod as `madam_app`, so **no production credential is in GitHub**. §9 had assumed one |
| madam-dev | `psql` as `madam_app`, with the repository secret `MADAM_DEV_DATABASE_URL` | Nothing public reaches it. Pe'er chose this over a new no-privilege role: a leak reaches only fake data, and the role would have cost a migration and an extra PR |
| What counts | A database query | Supabase's docs say "user database activity". So Auth's health endpoint (probably no query) and REST (Data API off) were out |
| Schedule | `41 2,8,14,20 * * *` | Supabase asks for "a few user requests to the database each day". GitHub delays and drops runs at the top of the hour. Pe'er chose four a day over 0f's "every few days" |
| Workflow | A separate file, two jobs, `permissions: {}`, no `id-token`, no `pull_request` trigger | It can't deploy, can't become a required check, and a failure names the project |
| 60 days | No automation | During the build, merges keep the repository active. `main` is protected with no bypass, so a commit-based keepalive couldn't push anyway. Supabase's warning email is the backstop |

**Surprise: my guard was stricter than the server it copied.** The `dev` job
refuses a secret that isn't a `postgres://` URL with `verify-full`, the
server's rule. But the server accepts `postgresql://` too, the scheme
Supabase's dashboard gives, and the guard was written from memory. The first
run failed at the guard, in a fraction of a second, with a readable message
and before any connection. That was the right kind of failure, but for the
wrong reason. #22 matched the server.

**Surprise: `SELECT 1` has no row in `pg_stat_statements`.** After a green
run, madam-dev's statistics showed no `SELECT 1` from any role. A test with
three variants (`SELECT 1`, `SELECT 1::integer AS ok`, `SELECT 1 AS
keepalive`) showed why. Postgres groups statements by a fingerprint that
ignores constants and column aliases, so all of them were counted under the
app's own `-- name: Ping`, the text it saw first. The query was there all
along; the filter was looking for the wrong text.

**Surprise: the first scheduled run came at no scheduled time.**
- Nothing ran at 14:41 UTC, the first slot after the merge. A scheduled run
  started at **19:00 UTC**, which isn't a slot at all.
- GitHub's run record doesn't say which cron line fired. The likeliest
  reading is the 14:41 slot delayed by 4 h 19 min, but that's unverified.
- Either way, this is what four slots a day are for. A pause needs a week of
  silence, about 28 missed slots.

**Verified rather than assumed:**
- **The ping registers on madam-dev.** With counters read before and after,
  one run added exactly one call to `madam_app`'s `Ping` entry and one
  `DISCARD ALL`, the pooler ending the session.
- **Production:** Cloud Run logged a `200` from a GitHub runner, and the
  handler answers `200` only after its query succeeds. Whether Supabase's
  pause counter reads the same numbers stays unverified; its docs don't say.
- **It can't deploy.** The run log's token permissions are `Metadata: read`
  (always granted), plus `Contents: read` for `dev`, with no `IdToken`. The
  deploy condition, re-read with `gcloud`, still names `ci.yml` only.
- **It can't become required.** `main`'s required checks are still only `ci`.
- **Nothing secret in the logs.** The URL appears only as `***`. The only
  `postgres` strings are the script's own text.
- **Manual runs green,** both jobs (after #22), and then the first
  **scheduled** run (run 42404050371). It had the same permissions, a `1`
  from madam-dev, `ok` from production, and nothing secret in its log.

**Lessons:**
- **Copy a rule from its code, not from memory.** A guard meant to match
  another check must be checked against it, with the edge cases that check
  allows.
- **Before concluding something is missing, check how it would be filed.**
  The query was recorded, under another name. A baseline taken before the
  change, plus a test that varies one thing, is what showed it.
- **Read what the provider counts.** "Any request keeps it awake" had become
  this project's belief. Supabase's own words, "user database activity", ruled
  out two options and set the schedule.

---

## Spike — The graph (8 November 2026, branch `spike/graph`, not merged)

**Goal.** Before Slice 1, find out whether Recharts can draw the chart the
rules describe. The known sharp edge was the line: a disturbed day is stepped
over, a missing day breaks the line, and Recharts has one `connectNulls` switch
per line.

**How it was done.** The plan was approved as written. Pe'er chose to test on
phones through a temporary Windows port proxy, rather than merging a `/spike`
page (which would have gone live) or deploying a separate service. The six
criteria for switching to visx were written **before** any chart existed, so
the result couldn't be argued into fitting them.

The spike page used 90 days of fake data, with 18 edge cases placed on known
dates and values from `fam-rules.md` §12. It also reported on itself:
- a CSP violation log, with a button that causes a violation on purpose;
- an audit of every painted colour;
- a tap log.

That let headless Chrome and both phones say what happened, with no console
to read.

**Decisions** (details in `tech-stack.md` §8.3):

| Decision | Choice | Why |
|---|---|---|
| Library | Recharts 3.10.1, plus `react-is` 19.3.1 explicitly | Passed all six criteria. The peer is named in `package.json`, not left in the lockfile |
| The line | One `<Line connectNulls>` per run, from a 20-line `lineSegments` | Inside a run the only blanks are disturbed days, so the one switch does the right thing there |
| Taps | 48 px hit circles under the visible marks | 9–10/10 on both phones. The chart-level alternative reads a stale day on touch |
| Cycle-start line | Dashed ink, with an accent marker on top | A thin line in accent fails 3:1 |
| Where the spike lives | An unmerged, pushed branch | Every merge deploys |

**Surprise: the frozen line.** The first headless screenshot had dots and
no line. Each segment's `stroke-dasharray` was `0px <length>`: Recharts'
draw-on animation, stuck on its first frame. With the animation off, the lines
were exactly right. In Pe'er's browser and on both phones the animation runs.
That's a headless quirk, but one that any screenshot test in Slice 6 would hit.

**Surprise: a tap one step behind.** The "tap a column" mode misfired now
and then on Android. Recharts' source explained it. Pointer moves are handled
once per animation frame (`throttleDelay: 'raf'`). A tap's click runs before
that frame, so it reads the active day the *previous* tap set. A test that
taps the same day ten times hides this, because the stale day is the same day.

**Surprise: a counter that couldn't fail the right way.** In the
alternating-taps test, the counter counted only hits on the target day, so the
perfect score was 5/10, not 10/10. Pe'er's notes ("as intended") are what
confirm every tap landed. The counter alone couldn't have said so.

**Verified rather than assumed:**
- **No CSP loosening.** 0 violations in every state, under the real headers,
  in headless Chrome, Windows Chrome, Android Chrome and iPhone Chrome. The
  negative control added exactly 1 each time, so the zeros mean something.
  Recharts' source sets styles only through the DOM.
- **Every edge case**, from `lineSegments`' output and from screenshots in
  °C and °F, with ghosts on and off, at 14, 30 and 90 days.
- **Tokens only**, by the browser's computed colours. The only black was a clip
  rectangle, which is never painted.
- **Taps:** Android 9/10 on a dot and 10/10 on a ghost; iPhone 10/10 and 10/10;
  neighbours 22 px apart resolved correctly. The popup showed 97.91 °F and the
  adjusted 36.55 "(estimate) · late".
- **Bundle:** +106.7 KB gzipped (69.2 → 175.9), under the 150 KB line.
- **Packages:** 39 added, no new audit advisory.

**Lessons:**
- **Write the exit criteria before looking.** Six lines written in the plan
  turned "it seems fine" into a pass or fail for each one.
- **A zero needs a one beside it.** The negative control is what made the CSP
  result evidence instead of silence.
- **Make the page report on itself.** Phones have no console. A violation log,
  a colour audit and a tap log on the page turned two phones into instruments.
- **A test that repeats one action can hide state bugs.** Varying the target
  is what would show a stale value.

---

## Design step (8 November 2026, PR #25)

**Goal.** Decide how Madam looks and behaves before Slice 3 builds the first
real screen. The plan said "design post-v1": a plain look now, and a
redesign by the first user later. Looking at the graph spike, Pe'er said the
app looked "like some admin-control page" and asked whether that was the
final design.

**How it was done.** Claude offered three options:
- a design step with the first user before Slice 3;
- a design pass by Claude that she reviews;
- keeping design post-v1.

Pe'er chose a design *skill* instead. Claude explained what a skill is (written
instructions Claude loads for a task, not code in the app) and recommended
Anthropic's `frontend-design` plugin, read in full before installing, with
the built-in `dataviz` skill for the charts. Pe'er installed it for his user
only. He answered four questions:
- HotPink stays, and the rest of the palette is open;
- a self-hosted font is allowed;
- light only in v1;
- he approves the design alone.

Claude's first move was to write the brief. Pe'er stopped it: he wanted to
*see* the direction first. So Claude built a clickable phone mock with
made-up data, published as a private page he could open on his phone, and he
reviewed it in four rounds. The brief was written last, from the approved
mock.

**Decisions** (details in `design-brief.md`; the spec changes are listed in
`spec-v1.md`'s header):

| Decision | Choice | Why |
|---|---|---|
| When | Before Slice 3, not post-v1 | Tokens make colours cheap to change, not layout and interaction, and Slices 3–9 build those |
| Direction | Her paper chart: pink chart paper, a berry line, bleeding and secretion rows under the days | The most characteristic thing in her world, and the one bold element on a quiet page |
| Colour | Eleven plum-tinted tokens. HotPink as a fill only; `berry` (7.6:1) for the line | HotPink is 2.65:1 on white, so it can't be a line or text (`tech-stack.md` §8.2) |
| Font | Atkinson Hyperlegible Next, self-hosted | Designed for legibility. Self-hosting keeps the reason for "no web fonts": nothing from another origin |
| Dates | dd/mm/yyyy | As in Israel (Pe'er) |
| Cycle start | The switch sits above Bleeding and carries the suggestion; its message says what Save will change | Round 2: a separate pink "Start new cycle" button looked already chosen |
| The day popup | ‹ › and a swipe step one calendar day; one fixed height; locked top and bottom | Rounds 1–3: stepping is how she reads days, and a popup that changes height moves the arrows under her thumb |
| The mock | Committed as `docs/design/mock.html` | A decision counts once it's in the repo, and the published page is private |

**The rounds:**
1. The first mock was liked as it stood ("It looks great!").
2. Eight requests:
   - ‹ › paging in the days view;
   - ‹ › in the popup;
   - a custom range;
   - a smaller temperature input;
   - the cycle-start button's ambiguity;
   - a cycle-start note in the popup;
   - dd/mm/yyyy;
   - the switch moved above Bleeding.
3. A fixed popup height, with only the details scrolling.
4. The switch's message should also appear without Bleeding, and notes should
   show in the popup.

**Surprises:**
- **The session vanished halfway.** It happened just after Pe'er chose the
  mock over the brief. Nothing had been written to the repo or to memory. The
  next session recovered the decisions from Claude Code's transcript on disk
  (`~/.claude/projects/…/*.jsonl`), and they are now in Claude's memory
  notes as well as here.
- **The CI run on `main` after #24 failed at Lint, with no code to lint
  differently.** A re-run passed and deployed. The cause wasn't investigated.
  It belongs with the GitHub Actions oddities seen in 0a and 0e.
- **Two controls for one fact.** The new-cycle suggestion had its own pink
  button next to the switch that actually decides. Pe'er read the button as
  "already selected" until he saw the switch was off. The fix removed the
  button rather than restyling it.

**Lessons:**
- **Show before writing.** A text brief couldn't have produced the round 2
  list. Every item came from tapping through a working mock on a phone.
- **One fact, one control.** When two elements describe the same state, one
  of them will eventually disagree with it. It mirrors the data model, where
  a cycle start is one row or none.
- **Things you step through must stay still.** Arrows and buttons that move
  as the content changes make stepping hard.
- **Write decisions down as they're made.** The lost session cost only time
  because its transcript happened to survive. The memory note is now written
  as soon as a decision is made.

## Slice 1 — Domain logic (8 November 2026, PR #26)

**Goal.** Build `backend/internal/fam`, the pure-Go heart of the app:
- time adjustment and °F conversion;
- cycle days, lengths and numbers, and the fixed measurement time for a date;
- the two bleeding rules;
- the statistics.

It is test-first from `fam-rules.md` §12, with no dependencies, and imports
nothing from the project.

**How it was done.** Claude read the rules and checked §12's arithmetic by
hand before planning. Then a short script ran §3.4's "adjusted?" test in both
units over every raw value from 35.000 to 39.000 °C and every delta up to
±10 minutes. It found two ambiguities, which Pe'er settled before any code
was written. The documents changed first, in one commit. After that, each
section followed the same rhythm, every red run shown to Pe'er before the
code:
1. tests and stubs that return zero values;
2. a red run;
3. the implementation;
4. a green run.

The sections went T → F → C → M → S → B → A.

**Decisions:**

| Decision | Choice | Why |
|---|---|---|
| "Adjusted?" for a °F user | Decided in °C, as §3.4 says | Pe'er chose it over "in the unit she views". The status never depends on a setting. The cost (the units disagree near a rounding edge) is written into §3.4, and vector F3 pins it |
| Unknown-start vs. outside any cycle | Store the onboarding answer, `users.cycle_start_unknown` (Slice 3's migration) | §5.2's rule can't tell "I don't know" from a known date followed by backfilling. Both leave the same rows |
| °F arithmetic | Hundredths in, accepted 68.00–122.00 °F, half-up both ways, display from the exact numerator | §3.5 named the goal, not the formulas. All 5,401 inputs round-trip |
| Dates | `fam.Date`, a count of days, not `time.Time` | Cycle-day arithmetic becomes subtraction, with no DST and no location, and `==` is safe. No dependency |
| Units | Named integer types: `MilliC`, `HundredthsC`, `HundredthsF`, `Minutes` | Passing °F where °C was meant fails to compile |
| The `-infinity` row | `NewSchedule(initial, changes)`: the onboarding time is a required argument | "No fixed time" and overlapping periods can't be expressed, so they need no error handling |
| The bleeding lookback | One unexported function used by both rules, given dated history | §6.3's "both rules must use the same lookback" holds by construction, and S3, B4 and B6's gaps are tested inside fam |
| Errors | Wrapped sentinel errors (`errors.Is`), never panics | Excluded input (20–50 °C, 00:00–23:59, duplicate dates, 31 Feb) is refused at the constructors, so the lookups can't fail |
| Keeping fam pure | golangci-lint's depguard: `internal/fam` may import only `$gostd` | A planted import of `db` and of pgx failed lint, so the rule works |

**Surprises:**
- **The two units disagree a lot.** Over 35–39 °C and ±10 minutes, the
  check found the following among 80,020 combinations:
  - 2,640 are adjusted in °C but not in °F;
  - 13,043 are adjusted in °F but not in °C.

  Reading §3.4 alone didn't show it. Running the numbers did.
- **A stub turns only half the vectors red.** A predicate stub answers
  "no", so every vector expecting "no" passed before any code existed:
  - S2–S4, B3, B5 and A7;
  - C8 and C12, because "blank" is the zero value.

  The red runs were still honest, because §12 has a "yes" for each rule.
- **`time.Date` doesn't refuse 31 February.** It quietly normalises it to
  3 March. `NewDate` checks that the date comes back unchanged.

**Lessons:**
- **Check a spec by computing it.** The rules were careful and still
  ambiguous in two places. Both showed up only when the arithmetic ran in
  every unit and every onboarding path.
- **Every rule needs a vector for each answer.** If §12 had only "no
  suggestion" cases, a function that always says no would pass them all.
- **Make wrong states impossible before handling them.** The required
  `initial` time, the start-dates-only changes, and `Date`'s unexported field
  removed whole classes of errors that would otherwise need tests.

**Carried forward:** Slice 4's "no future dates" needs a "today". The
server's clock is UTC, so in Israel, between midnight and 02:00 or 03:00,
her own today would look like the future. Raise it when Slice 4 is planned.

---

## Spike — The invite-code hook (11 November 2026, branch `spike/invite-hook`, not merged)

**Goal.** Before Slice 2 is planned, find out whether the invite code typed
at sign-up reaches Supabase Auth's "before user created" hook, so that the
hook can refuse a wrong code (`spec-v1.md` §2). `tech-stack.md` §4 had chosen
Supabase partly on this, and marked it unverified.

**How it was done.** Supabase's own pages didn't settle it:
- the only payload example shows an empty `user_metadata`;
- one page says a 4xx from the hook reaches the client, another that it
  becomes a 500;
- neither says which sign-up paths fire the hook, or what happens when the
  hook is unreachable.

The plan was approved as written. Pe'er chose a Cloudflare quick tunnel over
a throwaway Cloud Run service or a Postgres-only capture, so Supabase's cloud
could reach a Go handler on the laptop. The binary was pinned and its
checksum checked; it needs no account. Everything happened on madam-dev. The
hook's signing secret went from the dashboard into `.env` by Pe'er's hand,
and the Makefile's `export` gave it to the server, so it never passed through
Claude. The spike's invite code was deliberately not secret.

**Decisions** (details in `tech-stack.md` §4):

| Decision | Choice | Why |
|---|---|---|
| Hook type | HTTP, calling the Go API | The code stays in Secret Manager ("server configuration"), checked in Go with tests. A Postgres function would need `supabase_auth_admin` grants the local container can't have, and an `UPDATE` on production to rotate the code |
| Signature check | Standard library HMAC | Standard Webhooks is about 40 lines. The library would be a dependency |
| Test vector | Computed by OpenSSL | The spec has none. A vector from our own code would only check the code against itself |
| How to refuse | HTTP 200 with an error object | Measured: a 400 reaches the user as a 500 with Supabase's message |
| Where the spike lives | An unmerged, pushed branch | Every merge deploys |

**Surprise: the docs' contradiction had a precise answer.** The hook's own
status means "did the hook work". Whether the sign-up is refused is in the
body. Answering 400 for a wrong code told Supabase that *it* had sent a bad
payload, and the user saw `Invalid payload sent to hook`.

**Surprise: the code stays.** The hook can only allow or refuse, so the code
remains in `raw_user_meta_data` and appears in every access token's
`user_metadata`. That field is editable by its own user, so Slice 2 must
never read it as proof of anything.

**Surprise: a test script that erased its own output.** `curl -o /dev/stdout`
opens standard output as a file, which truncates it when output is captured.
The second request wiped the first one's result. curl writes to stdout by
default, so the flag went.

**Verified rather than assumed:**
- **The path:** a real, signed Supabase request carried
  `user.user_metadata.invite_code`, exactly as sent in `data`. supabase-js's
  source sends `options.data` under that name.
- **No residue:** none of the refused attempts left a row in `auth.users`.
- **Every way in:** a magic-link sign-in that creates a user fires the hook
  and was refused. An anonymous sign-up is refused by the setting before the
  hook. The dashboard's "Add user" skips the hook entirely.
- **Fails closed:** with the server down (502) and with the tunnel gone
  (530), the sign-up was a 500 and no user.
- **Forgeries:** an unsigned and a forged request to the public URL got 401
  before the code was looked at.
- **Tokens:** ES256 with a `kid`, so Slice 2 verifies against the JWKS.

**Lessons:**
- **When two docs disagree, measure both readings.** A switch for the refusal
  status turned the contradiction into one row of results.
- **Check a signature against a second implementation.** A test vector made
  by the code under test proves nothing.
- **Keep secrets on a path the assistant can't see.** Dashboard to `.env` to
  `make`'s environment carried the signing secret end to end without it
  appearing in the conversation.

**Carried forward to Slice 2:** two secrets (`madam-invite-code`,
`madam-auth-hook-secret`), JWT verification against the JWKS (a dependency
decision), whether to clear the stored code, and the production dashboard
settings in `tech-stack.md` §4.

---

## Slice 2 — Auth (12–13 November 2026, PRs #28–#43)

**Goal.** Real identities: Supabase Auth in the browser, a JWT verifier in Go
replacing the 0d test stub, the invite code enforced at sign-up, email
confirmation, password reset and log out. Done when AC-16 part one passes:
no API request from user A reaches user B's data.

**How it was done.** One plan, then small PRs, backend first: the verifier,
`GET /api/me` with the AC-16 test, and the hook. Then the design foundation,
moved ahead of the screens so they'd be built once. Then `/api/config` and
the screens. Then two rounds of fixes from Pe'er using the real thing on his
phone. Each PR was measured on the built image before it was opened, and
production was read back after each deploy.

**Decisions** (details in `tech-stack.md` §4, `design-brief.md` §5 and §9–§10):

| Decision | Choice | Why |
|---|---|---|
| Verifying tokens | `golang-jwt/jwt/v5`, plus our own 60-line key cache | Parsing and the algorithm allow-list are where homemade bugs live; fetching keys is not |
| Our `users` row | Created by the first authenticated `GET /api/me` | Idempotent, under the existing policy, no migration |
| The hook | Always HTTP 200; logs carry no personal data; both secrets required at startup | Measured in the spike; a missing secret must fail loudly |
| The browser's client | `@supabase/auth-js` | Session, refresh and tabs are solved there. Costs 26 KB gzipped |
| The page's configuration | `GET /api/config` | One build for every environment |
| Design foundation | Before the screens | So they are built once |
| Font | An npm package, one variable file | The lockfile's checksum is better evidence than a committed binary |
| Production email | Gmail SMTP, a dedicated account | The built-in sender only reaches team members |
| An existing address at sign-up | Named ("already has an account") | Pe'er, after waiting for an email that never comes. Reverses the plan |
| A new password | English-keyboard characters only, 8+, a letter and a digit | A keyboard on the wrong language is how people lock themselves out |

**Surprise: there was a browser all along.** For most of the slice I wrote UI
without seeing it, having looked only for a Linux browser. Chrome on the
Windows side, driven headless from Windows' Node, works from WSL. The first
screenshot showed a segmented control stretched across the screen, shipped
two PRs earlier. A check that only looks at whether a CSS rule exists says
nothing about how it looks.

**Surprise: a tab that copied another tab's state.** The reset link opened
in the mail app's own tab, which shares storage with Chrome. The auth client
announces `PASSWORD_RECOVERY` to every open tab, and the page took the
announcement to mean "this tab is recovering", so the Chrome tab showed the
new-password form and never left it. Found by Pe'er on his phone, reproduced
on production with two headless tabs, fixed by letting only how a tab was
*opened* decide.

**Surprise: Supabase hides more than expected, and checks in its own
order.** It answers a sign-up for an existing address with a made-up
success, creates nothing and never calls our hook. It answers a reset for an
unknown address with 200. It checks the password before the hook. Its
"letters" are a to z only: Hebrew letters are allowed and never count.

**Surprise: a phone's date picker ignores `min` and `max`.** A computer's
greys the dates out. Found on the component gallery, before any screen
depended on it; the date box now enforces its own limits.

**Surprise: Go's base64 decoder skips newlines.** A test expected a signing
secret with a trailing newline to be refused. It decodes to the same key.

**Mistakes of mine worth keeping:**
- I assumed a project URL was production's because I had asked for
  production's. It was dev's. Nothing was written with it, but the rule is:
  confirm which environment before using a value.
- Several numbers in PR descriptions were written from memory and were wrong
  (counts of checks, a bundle size). Count, then write.
- `pkill -f` matched its own command line and stopped itself.

**Verified rather than assumed:**
- **AC-16 part one:** `TestIsolationThroughTheAPI`, through the real router,
  verifier and database as `madam_app`. B's id is put everywhere a request
  has room for one, and the answer stays A's.
- **Every check was seen failing.** About 90 deliberate breakages across the
  slice, each caught by a test. The few that weren't said something: a check
  the library already made, a fixture carrying two signals at once.
- **Production:** a wrong code is refused with our message, 2.35 s on a cold
  instance; the hook's log holds no personal data; `GET /api/me` answered a
  real token with 200; both projects publish one ES256 key with a 10-minute
  cache header.
- **By Pe'er, on two phones and a computer:** the whole path, twice.

**Lessons:**
- **Break the code to test the test.** A test that has only ever passed
  hasn't shown it can fail.
- **Run a new check where the bug still lives.** The two-tab check failed on
  production first, which is what made its pass on the fix mean something.
- **Look at the thing.** Types, lint and a CSS rule's existence are not the
  screen.
- **A real user finds what a plan can't.** The stranded tab, the silent
  "check your email", the wish for the email to follow between screens: none
  were in the plan, and all came from ten minutes on a phone.
- **Hiding information has a cost a person pays.** Supabase's made-up
  success protects against discovery and left a real person waiting. The
  decision to show it is written down with its cost.

**Not done, and known:**
- The hourly token refresh has not been watched over a real hour.
- The first confirmation email landed in spam. A domain of our own with a
  transactional sender is the fix, deferred.
- Sign-up reveals whether an address has an account. To revisit before
  sign-up opens beyond the invite code.
- A hook host that answers nothing at all is still unmeasured.

**Carried forward:** Slice 3 needs `users.cycle_start_unknown` as its own
migration PR first, then `make migrate-prod`, then the code. Slice 4 must
settle whose "today" the no-future-dates rule uses (the server's UTC or the
user's Israel time); the date box already enforces whatever limit it is
given. Slice 9's account deletion needs a Supabase secret key in Secret
Manager (the fifth active version of six free).

---

## Slice 3 — Onboarding (14 November 2026, PRs #44–#51)

**Goal.** Ask a signed-in person two things, once: when her current cycle
started, or that she doesn't know, and the time she usually takes her
temperature. Store them so every later slice has a cycle to count from and
a time to adjust against. Done when the setup half of AC-12 passes and
AC-16 holds for everything new.

**How it was done.** One plan, then eight PRs in one day: the documents;
the migration with its isolation tests; the date rule in `fam`; the API's
error shape; the time box; the endpoint; the screen; this record. Pe'er
merged each within minutes, migrated production between the migration and
the endpoint, and checked the time box and then the whole screen on his
phone. It was the first slice to write through our API, so it also decided
things for every later one.

**Decisions** (details in `tech-stack.md` §3, §6, §8, `data-model.md` §4,
`fam-rules.md` §9, `design-brief.md` §10):

| Decision | Choice | Why |
|---|---|---|
| Whose "today" | The device's date on the page; on the server, only a date that hasn't begun anywhere on Earth is refused | Never refuses a real today, with no time zone stored. The server's UTC date would refuse hers for two or three hours every night |
| A floor for dates | 1 January 2000 | Catches a mangled year. Cycles still have no maximum length |
| API errors | One JSON shape: a `code` the page reads, an optional `field`, a `message` never shown | The page couldn't tell one refusal from another |
| Dates and times on the wire | `YYYY-MM-DD` and `HH:MM`, one spelling each, hand-parsed | Go's own parser accepts `7:05` |
| "I don't know" | An explicit, required flag | A dropped field must not become a permanent answer |
| A second submit | 409, nothing written | Overwriting would change every past adjusted value |
| The gate | `UPDATE … WHERE onboarded_at IS NULL`, and its row count | The row lock makes two taps at once safe, with no "check, then write" |
| sqlc's types | Kept as `pgtype.*`, converted in one file | Only `pgtype.Date` can hold `-infinity` |
| The migration | One file, in its own PR, never reading what production lacks | goose applies it whole; every merge deploys |
| Grants | Exactly what each table's design allows | "Never edited" became something Postgres refuses |
| Onboarding's address | None: at `/`, the account decides | It can't be skipped by typing one |
| The time input | Our own 24-hour text over the native picker; no default time | A 12-hour phone draws "7:05 AM"; an untouched default would be saved as hers |
| The browser checks | Staged for every state, plus one real pass | Staging reaches errors on demand; only a real log-in shows page and server agree |

**Surprise: a new column changed a Go type.** `GetUser` named four columns
of a table that then had five, so sqlc returned a `GetUserRow` where it had
returned `db.User`. Reading the docs before coding found it, and found the
trap beside it: adding the column to the query in the migration's PR would
have broken `GET /api/me` on production between that merge and
`make migrate-prod`.

**Surprise: some safety is invisible to behaviour.** With `FORCE` removed,
or a policy left without `WITH CHECK`, every behavioural test still passed:
the app's role isn't the owner, and Postgres falls back to `USING`. Only a
test that reads the catalog saw them. And a policy `USING (true)` passed
the catalog test and failed only on behaviour. Neither kind is enough.

**Surprise: a cascade doesn't need the caller's permission.** The app's role
may not delete from `measurement_time_periods`, and deleting its `users` row
removes its rows there anyway. The foreign key acts as the table's owner.

**Surprise: a test that can run once.** Onboarding is unrepeatable by
design, so the real browser pass would have passed once per account. It
deletes the account's rows from the local database first, and it was the
second run, after real rows were deleted, that showed it works.

**Surprise: none from the phone.** The Android picker is the phone's own,
24-hour, and the box read "18:45". The first real onboarding on production
went through as the staged checks said it would.

**Mistakes of mine worth keeping:**
- **A mutation that doesn't compile proves nothing.** Twice I removed
  a check, the build broke on an unused variable, and "nothing failed"
  would have read as "undetected". The script now says "build failed", and
  the check is disabled in a form that compiles.
- **"30 refusals", written from memory. It was 31.** The same mistake as in
  Slice 2. Count, then write.
- **I said PR #47 would need a rebase after #45.** Both touched `me.go` a
  few lines apart; git merged them cleanly. A prediction about a merge is
  worth less than trying it.
- **A chain of `&&` followed by `;` kept going after a failure.** `git add`
  stopped on a gitignored folder, and the next command tried to open a PR
  from an unpushed branch. GitHub refused; nothing was published. Don't mix
  the two in a chain that publishes something.
- **My manual steps didn't say when to merge.** Pe'er had to ask whether to
  merge the draft first. The order belongs in the steps.
- I ran the browser checks a second time only to read an exit code: a few
  more deliberate wrong log-ins at madam-dev for nothing.

**Verified rather than assumed:**
- **AC-12, the setup half:** after "I don't know", the stored facts give a
  cycle day of "?" and "Not enough data yet" in `internal/fam`.
- **AC-16:** part two for both new tables, as the application role, locally,
  in CI and on madam-dev; part one for the endpoint, with B's id put in the
  body, the query, headers, a cookie and the path.
- **Every check was seen failing:** 65 deliberate breakages (16 of the
  database, 9 of the conversions, 18 of `fam`, 1 of the error shape, 20 of
  the endpoint, and 1 of the page that had to fail in the browser too).
- **Both in-between states of production:** the migration's code on the old
  schema, and the old code on the new one, each run before the merge.
- **Eight submits at once, six rounds:** exactly one succeeds each time.
- **On madam-dev:** Supabase's API roles hold nothing on the new tables.
- **In a browser,** against the built image: 150 checks in four scripts,
  among them the exact JSON the page sends and the half hour after midnight
  in Israel, and one real account onboarding through the real server.
- **By Pe'er:** the time box on an Android phone; onboarding on production.

**Lessons:**
- **Read before planning.** Both findings that shaped the slice (two tables
  that didn't exist, and "today" arriving a slice early) came from the
  hand-off prompt, and the generated-type trap from reading the code first.
- **Measure the in-between.** With deploy-on-merge, a schema change has two
  states nobody designs for. Running both took a minute.
- **Make the checklist a test.** A new table must now be listed with its
  exact grants or the build fails. A checklist in a document is a hope.
- **Stage what can't be asked for, and do one thing for real.** A 409, a
  lost connection and 00:30 in Israel can't be requested from a real
  server. Whether the page and the server agree can't be staged.
- **Unrepeatable things need a reset before they need a test.**

**Not done, and known:**
- The time box hasn't been seen on an iPhone, or on a phone set to a
  12-hour clock.
- A request that goes around our page can save tomorrow's date for part of
  the day. Accepted, and written down with its hours (`fam-rules.md` §9.1).
- Onboarding can't be redone. A mistaken start is fixed from Slice 5 (the
  cycle-start switch), a mistaken time from Slice 9 (Settings).
- A wrong method gets the router's own 405, with no JSON body.
- From Slice 2, still open: iOS Safari after a week unused; a hook host
  that answers nothing; whether the confirmation email reaches other
  people's inboxes.

**Carried forward:** Slice 4 needs the `entries` table as its own migration
PR first, then `make migrate-prod`, then the code, and the table's two lines
in the tests' lists. It reuses the date rule, the body reader, the error
shape, the time box and the real test account, and must decide what an
entry endpoint answers for an account that hasn't onboarded. A day screen
left open overnight has to work out today again. `CLAUDE.md` is due a trim.

## Slice 4 — Daily entry (15–16 November 2026, PRs #52–#61)

**Goal.** The screen she uses every morning: a day's entry, saved, edited
and deleted, with every field and every validation rule. Done when AC-4,
AC-13, AC-14 and AC-17 pass, and AC-16 holds for the new table and all
three new endpoints.

**How it was done.** One plan, then ten PRs over two days: the documents;
the migration with its tests; `fam`; `GET` and `PUT`; the page's two rule
modules and the components (ahead of `DELETE`, since they waited on
nothing); `DELETE`; the screen in two parts; this record. Pe'er migrated
production between the migration and the endpoints, and checked the screen
on his phone after each part. The rehearsal on madam-dev moved to *before*
the migration's merge: a merged migration can't be edited, so a failure
only Supabase shows would have had to be fixed by a second migration. The
screen's first part was stacked on `DELETE`, which its real browser pass
needs, and rebased once `DELETE` merged; git dropped the duplicate commit
by itself.

**Decisions** (details in `tech-stack.md` §1.3, §3, §6, §8, `data-model.md`
§4.2, `fam-rules.md` §9, `design-brief.md` §5, §6.3):

| Decision | Choice | Why |
|---|---|---|
| The addresses | `GET` and `PUT /api/days/{date}`, `DELETE /api/days/{date}/entry` | A day holds more than its entry: its usual time now, a cycle start from Slice 5. Deleting the entry must leave the start |
| Asking before saving | A 409 whose code is the question, answered by naming it in `confirmed` | A client can't save without asking. A 200 with `"saved": false` could be read as saved |
| AC-17 | A 422, never a question | Outside 20–50 °C is a unit bug, not a typo to confirm |
| Temperatures on the wire | Whole hundredths with the unit named | An integer, and the unit can't be misread by another tab |
| The live line | A TypeScript copy of one formula (Pe'er), held to Go by a checksum | The line follows every keystroke; a request each time was rejected |
| Units | The API takes both; the page is °C until Settings (Pe'er) | No account can choose °F yet |
| The cycle-start switch | Shown, disabled (Pe'er) | The layout is final; the rules are Slice 5's |
| `measured_at` | A whole-minute `CHECK` (Pe'er) | One hand-written row with seconds would make its day unreadable |
| Text | Notes 2,000 characters, description 200, counted in characters | Refused about its own field, not by the body cap |
| Deleting nothing | 204 | A second tap or a second device is not a failure |
| Not onboarded | 409 `not_onboarded` on all three | The mirror of `already_onboarded` |
| A day's address | `/day/YYYY-MM-DD`; the date box navigates, replacing it | One name per screen; Back leaves in one step |
| A screen left open overnight | Keeps its day and says so, with "Go to today's entry" | It never moves by itself |

**Surprise: an upsert hides a broken `WITH CHECK`.** Slice 3 wrote that
`WITH CHECK (true)` is caught by behaviour. On `entries` it isn't: Postgres
applies `USING` to a new row the statement can read back, and an upsert
with `RETURNING` is exactly that. The checklist now requires the two
expressions to be equal, which catches it on every table.

**Surprise: a rounding bug from Slice 1 that every test passed.** Rounding
with `+ 16` instead of `+ 15` changes a result only just under a half,
which only a reading typed in Fahrenheit can produce. Building the
checksum for the copy found it; vector T7 holds it now.

**Surprise: the space bar does nothing on a chosen radio button** in
Chrome. I had written in a comment that it clicks. The browser check
failed, so a keyboard couldn't clear an answer the screen reader said it
could.

**Surprise: the focus behind the Save bar.** The delete question is taller
than Save, so the sticky bar grew over the Delete link that had the focus.
No check looked for it; the screenshot showed it. A question now moves the
focus to its safe answer, which also mended part one, where the focus fell
to the page when Save went away.

**Surprise from the phone: the keyboard covers Save.** On Android the
sticky bar sits under the open keyboard, and a scroll brings it back.
Pe'er accepted it. The keyboard offers both a comma and a dot, and nothing
zooms.

**Mistakes of mine worth keeping:**
- **My first run of the database breakages was invalid.** With a `CHECK`
  removed, the tests stored rows it forbids, and the repair couldn't put it
  back over them; every later run started broken. Each breakage now starts
  from a table rebuilt from the migration.
- **A test claimed a 12-byte escape and held a 4-byte emoji.** The escape
  had been decoded on its way into the file, so the "largest body" was a
  third of its size, and halving the body cap passed. Found because a
  breakage was missed.
- **Lint failed after a commit**, because I chained commands with `;`
  again. Local only, fixed in the same commit. Slice 3's lesson, not yet
  a habit.
- **My browser checks' clicks didn't move the focus** the way a tap does,
  so "the focus went back" passed with the code removed. The helper focuses
  first now.
- **One breakage run tested the previous build.** The set had half
  applied, and the page served was the old one. Since then my breakage
  runs wait until the served script's name changes, and look for the
  breakage in the served file (a habit, not part of `run.sh`).
- **Two of my new checks were wrong in the last PR:** one read `transform`
  where Tailwind 4 sets `rotate`; one retyped identical text and expected a
  change. Both failed for my reasons, not the page's.
- **A count of "14 `r-` screenshots" was a grep matching "browser-check".**
  The real count was 0. Counted again before it was written down.

**Verified rather than assumed:**
- **AC-4, AC-13, AC-14, AC-17** at the API, in the staged browser checks,
  and against the real server with a real token.
- **AC-16** for `entries` (I1, I2, I3, as `madam_app`) and for all three
  endpoints, including A's delete leaving B's entry.
- **188 deliberate breakages, from the PR records:** 44 of the database
  and its conversions, 26 of `fam`, 45 of the endpoints, 36 of the page's
  rule modules and `Adjust`, 4 of the components, 9 of `DELETE`, 8 and 16
  of the screen's two parts. Each compiled or type-checked before it ran.
  All are caught except two that no accepted input can show yet: the
  copy's rounding to thousandths first (it only ever gets whole
  hundredths), and a change keeping earlier answers (Slice 5).
- **The copy of the formula:** one checksum, 863312314, over 17,285,760
  readings, computed separately in Go and TypeScript.
- **Both in-between states of production,** before the migration's merge.
- **The trigger** fires for a role that may neither create triggers nor
  run the function; on madam-dev Supabase's API roles hold nothing.
- **In a browser,** against the built image: 339 checks in six scripts,
  among them the exact JSON the page sends, a screen left open past
  midnight in Israel, and a real account saving, editing and deleting.
- **By Pe'er:** the whole screen on an Android phone, on production.

**Lessons:**
- **A catalog check must compare, not just look.** "There is a `WITH
  CHECK`" passed; "it equals `USING`" is what catches the hole that
  behaviour can't see.
- **Vectors can't pin a copy; a checksum over the whole input space can,**
  but only over the inputs it covers. The copy's own untestable change is
  the reminder.
- **Look at every screenshot.** The focus bug was in no check and plain in
  the picture.
- **A breakage must be seen in what is served,** not just applied. A build
  that didn't change tests nothing.
- **Rehearse before the merge when the merge can't be undone.**

**Not done, and known:**
- The screen on an iPhone: the time box, and whether the home bar covers
  Save (`viewport-fit=cover` isn't set). A phone set to a 12-hour clock.
- `day-real.mjs` onboarding the account itself: written, and not yet run,
  because `onboarding-real.mjs` always onboards it first.
- Re-saving an entry after the unit changes re-rounds its stored value
  (Slice 9).
- A wrong method still gets the router's own empty 405.
- From Slice 2, still open: iOS Safari after a week unused; a hook host
  that answers nothing; whether the confirmation email reaches other
  people's inboxes.

**Carried forward:** Slice 5 makes the switch live: a second write, in the
same transaction, to `cycle_starts`, where `madam_app` may already insert
and delete. "Did bleeding stop?" joins the 409-and-`confirmed` mechanism.
`DELETE` of an entry leaves a cycle start on that day, so the screen must
say something there. The title gains its cycle text. `CLAUDE.md` is due a
trim, in its own PR.

---

## Slice 5 — Cycle rules (28 November – 1 December 2026, PRs #66–#74)

**Goal.** The three cycle rules on the day screen: the new-cycle suggestion,
the "cycle starts on this day" switch with its second write, and "Did
bleeding stop?", with the cycle line under the title. Done when AC-5, AC-6,
AC-7 and AC-8 pass and AC-16 holds for everything new.

**How it was done.** Nine PRs over four days, merged one at a time: the
documents; `fam`'s `StartNumber`; the four queries; GET's `cycle`; the
page's words; the framed switch on `/design`; `PUT`; the screen; this
record. Before the slice, the 11 local copies of merged branches were
deleted. The plan also deleted 18 on GitHub, and found them already gone:
the repository deletes a branch when its PR merges, so cleaning up is
local only. Dependabot's `minimatch` bump closed its alert. **No migration:** the grants from `00003` and both tables'
primary keys already served the new queries, so there was no production
round. The order was chosen so that each deployed state in between worked:
the page could word `bleeding_stopped` (#70) before the server asked it
(#72), and the server accepted `cycle_start` (#72) before the page sent it
(#73). A `cycle_start` left out changes nothing, so the old page couldn't
remove a start by accident.

**Decisions** (details in `tech-stack.md` §1.3, §3, §8, `fam-rules.md`
§5.1, §6.2, `data-model.md` §4.3, `design-brief.md` §6.3):

| Decision | Choice | Why |
|---|---|---|
| When the suggestion shows | GET answers `suggest_if_bleeding`; the page shows it while Bleeding is chosen | Instant on a tap, and the rule stays in Go. A 409 would block on an advisory rule |
| The "N" in "Cycle N will start" | GET's `start_number`, from `fam` | The page adding 1 is wrong outside a cycle and in the unknown one |
| `PUT`'s body | `entry` and `cycle_start` each optional, at least one (Pe'er) | A start on a day with no entry, in the same transaction as an entry when there is one |
| `cycle_start` left out | Leaves the start as it was | The deployed page never sent it |
| "Did bleeding stop?" | The 409 `bleeding_stopped`, before either write | It gates the save, so the server must enforce it |
| The two bleeding rules | One lookback, `readEarlier` | `fam-rules.md` §6.3 says they must match; one function can't drift |
| The unknown-start line | "Cycle ? (start unknown), day ?" (Pe'er) | Both of §5.2's spellings |
| "No" to a question | Keeps the earlier answers; only a change forgets | With two questions in a row, "No" isn't a change |
| Deleting a start's entry | The question says "Cycle 4 still starts on this day." | Otherwise she'd think the cycle went too |
| AC-8's statistics | Carried to Slice 8 | No statistics endpoint exists yet |

**Surprise: a `user_id` filter matters even under Row Level Security.**
`DeleteCycleStart` without its filter, called by A with B's id, can't touch
B's row: RLS hides it. It deletes A's own start on that date instead,
because the filter was the only thing that narrowed "A's rows" to "none".
The first isolation test looked only at B's rows, and passed with the
filter removed.

**Surprise: the plan's mutation for C17 caught nothing.**
`FirstEntry.Before(starts[0])` in `NewCycles` is a second guard behind
`DayOf`'s order, so dropping it changes no answer today. Two other
mutations showed that C16 and C17 can fail. A comment names Slice 8's cycle
list as where the guard will matter alone.

**Surprise: twice, a surviving mutation was a missing case.** In `PUT`,
reading two days ahead survived: no test had a later entry saved first
(6 March before 5 March) that must not hide an earlier bleeding (4 March).
On the page, "send the start alone even on a day with an entry" survived:
no test cleared every answer of an existing entry and flipped the switch,
where sending the start alone would quietly keep the old entry. Both are
tests now.

**Mistakes of mine worth keeping:**
- **I told Pe'er the real browser pass couldn't run here** (#72). It can:
  `make browser-check` loads `.env` itself, without my reading it. I had
  only run the scripts directly, which skips the real passes. The Makefile
  said so; I hadn't read it.
- **A new check compared a count with itself,** so it could never fail.
  Found by reading it before the mutations ran; it now takes the count
  before the action.
- **One page mutation didn't compile** (an unused import). The script
  reports that instead of counting it caught, and it was rerun in a form
  that compiles. Slice 4's rule working.
- **A grep for `r-` screenshots counted 19 again,** matching
  "browser-check" as in Slice 4. Grepping `/r-` gave 0. The same mistake
  twice; counted again before it was written.

**Verified rather than assumed:**
- **AC-5, AC-6, AC-7** at the API, in the staged browser check and against
  the real server. **AC-8** the same, except its statistics half
  (Slice 8).
- **AC-16** for the four queries (as `madam_app`, B's rows chosen so a leak
  would change A's answers) and for `PUT`'s start: A's `true` and `false` on
  B's start date, and B's bleeding never A's lookback.
- **Both writes or neither:** a test that `InUserTx` rolls back two writes,
  by `fn`'s error and by a `CHECK`.
- **54 deliberate breakages, from the PR records,** each compiled or
  type-checked first: 3 of `fam`, 9 of the queries and `InUserTx`, 7 of
  GET, 6 of the page's words, 4 of the switch, 12 of `PUT`, 13 of the
  screen. **52 are caught.** The two that aren't are equivalent, each
  explained: the `NewCycles` guard above, and the question moved after both
  writes, which the rollback makes invisible.
- **In a browser,** against the built image: 413 checks in six scripts,
  all passing. The staged day check grew from 117 to 150, the real one
  from 35 to 71, at 390 and 360px.
- **GET's time:** a median of 8.6–11.9 ms over three runs, locally, now
  six queries.

**Lessons:**
- **A surviving mutation is a question about the tests, not about the
  mutation.** Three times this slice the answer was a missing case (the
  delete filter, the lookahead, the cleared entry). Twice it was a real
  equivalence, and then the record says which test proves it.
- **RLS decides whose rows a statement can see; the `user_id` filter
  decides which of them it touches.** Neither replaces the other.
- **Order the PRs by what's deployed in between.** Words before the
  question, the server before the page, and a missing field meaning
  "unchanged" made every merge safe on its own.
- **Read the tool before saying what it can't do.** The Makefile answered
  the real-pass question in one line.

**Not done, and known:**
- `day-real.mjs` onboarding the account as "I don't know": planned, not
  done, because `onboarding-real.mjs` always onboards it first with a known
  start. "?" is checked at the API and in the staged check.
- GET's time on production, through Supabase's pooler.
- Editing an old `none` entry that follows a `bleeding` one asks "Did
  bleeding stop?" on every save: a consequence of `fam-rules.md` §6.3 as
  written. One tap; flagged, not changed.
- From Slice 4: the screen on an iPhone (the time box, the home bar under
  Save), a phone set to a 12-hour clock, and re-rounding after a unit change
  (Slice 9).
- From Slice 2: iOS Safari after a week unused; a hook host that answers
  nothing; other people's inboxes.

**Carried forward:** Slice 6 needs entries over a range, which no endpoint
returns. `cycleFor` already builds a day's answer without a database, so a
range reads the facts once. A start saved from the day popup renumbers the
graph, so the graph reads again when she comes back. Slice 8 carries AC-8's
statistics half. `CLAUDE.md` is still due its trim, in its own PR.

## Slice 6 — The graph, on real data (3–12 December 2026, PRs #77–#95)

**Goal.** The paper chart's replacement on the home screen: the date view,
presets and a custom range, ‹ › paging, the bleeding and secretion rows,
the legend with "Show raw readings", and the day popup with "Show day".
Done when AC-10, AC-11, AC-15 and the visible halves of AC-3 and AC-13
pass, and AC-16 holds for the new endpoint.

**How it was done.** Ten planned PRs over ten days, merged one at a time:
the documents; `fam`'s `CheckRange`; the range query; `GET /api/days`;
Recharts alone; the page's library in two halves (#84, #85); the chart on
`/design`; the home screen; the popup; this record. Between PRs 5 and 7 a
throwaway branch, `spike/graph-rows`, measured three ways to draw the rows
under the plot, and Pe'er picked one. Three PRs joined the plan: two after
the first user looked at `/design` on her phone (sticky secretion made
grey, #87; a fever drawn as a marker, #94), and one holding Recharts back
from Dependabot (#92) after its weekly group proposed 3.11.3. **No
migration:** `madam_app` already read `entries`, so there was no
production round.

**Decisions** (details in `tech-stack.md` §3, §8, `fam-rules.md` §7,
§9.1, `design-brief.md` §6.1, §6.2, §9):

| Decision | Choice | Why |
|---|---|---|
| The range | `GET /api/days?from&to`, every calendar day, at most 90, five queries whatever the length | A day without an entry still has a cycle day, and only Go works it out. One day's `GET` per day would be 90 requests of six queries |
| What a day carries | The plotted value, the raw one, "adjusted?", the timing and the cycle day, all from Go | The page draws and computes nothing, so there is no third copy of the formula |
| Recharts | 3.10.1, as the spike measured (Pe'er), held from Dependabot | 3.11.0 changed the dots layer the spike relied on |
| The rows under the plot | Drawn in Recharts' own SVG from its hooks (Pe'er, after the spike) | 0.02px from their dots, against 0.47px for an HTML grid; the start line and today's shading in one piece |
| The address | The window and the open popup; paging replaces, the popup pushes (Pe'er) | Back returns to the same graph, read again, and a phone's Back closes the popup |
| The two §7 readings | Normal, disturbed, missing, normal doesn't connect; a tag without a temperature is a gap | The missing day ends the run; there is no reading to step over. Vectors L1–L9, tested in the page |
| Taps | One rect per column with its own handler, through `dayForColumn` | Recharts' active index is one tap behind on touch |
| "Show raw readings" | Per device (Pe'er) | A column and an endpoint, with a migration's two PRs, for one switch |
| Animation | None on the chart | Nothing moves on its own (`design-brief.md` §8) |
| Sticky secretion | `muted` at 35%, grey (Pe'er) | The first user found milky and sticky too alike: 25.7 apart in RGB, now 55.7 |
| A fever | The axis stops at 35.80–37.50 °C; beyond it, a marker at the edge (Pe'er) | A 38.90 squeezed the normal range, where the shift is read, into the bottom third |
| The popup | Shows a day, never edits (Pe'er) | Stepping would meet unsaved typing; the form and its questions don't fit a sheet |

**Surprise: React renders between one `popstate` listener and the next.**
Closing the popup after it had paged the graph read the old window once.
A layout effect ran too late, then a listener the page added. Measured:
for a Back the browser makes, microtasks run between listeners, and React
renders in them. The correction now lives in one listener that
`router.ts` adds when it loads, before any screen subscribes.

**Surprise: four layout bugs that only a browser showed.**
- A chart inside a grid never narrowed: a grid item is at least as wide
  as its content, which was the last drawing. Turning a phone back
  upright would have left it too wide.
- With no reading at all, Recharts drew nothing, not even the paper: a
  new account's first screen. A numeric domain is used alone only with
  `allowDataOverflow` (read in its source).
- At 360px the page was 366px wide, and the check passed: it compared
  with `innerWidth`, which a phone widens to fit what overflows.
- A swipe that started over the popup's details did nothing:
  `touch-action` isn't inherited.

**Surprise: the first user's look changed the design twice.** No check
could have found that milky and sticky were too alike, or that a fever
hid the shift. Both became measured rules (a colour distance, an axis
limit), each with a check that fails if it's undone.

**Mistakes of mine worth keeping:**
- **I fixed the popstate bug twice by guessing** before measuring the
  order of the listeners. Measuring it settled the question.
- **A width check that couldn't fail** (`innerWidth`, above). It now
  compares with the width the page is loaded at.
- **A type error passed the unit tests** (#84): Node strips TypeScript's
  types without checking them, so `npm test` ran code `tsc` refused.
  The first `tsc` run caught it, before any mutation ran.
- **One browser check depended on the address an earlier one left.**
  When the earlier section changed, it broke for a reason unrelated to
  what it checks. It now goes to its own address first.
- **Four mutations didn't compile on the first try** (two in #81, one in
  #86, one in #95). Each was rewritten until it did, and none was
  counted as caught before that.

**Verified rather than assumed:**
- **AC-10, AC-11, AC-15, and AC-3's and AC-13's visible halves,** staged
  (`chart.mjs`, `graph.mjs`) and against the real server
  (`graph-real.mjs`). At the API, `TestRangeFor` checks AC-3's on-time
  reading, AC-10's `disturbed` and AC-13's gap.
- **AC-16** for `ListEntriesInRange` (A naming B gets nothing, not even
  A's own rows) and through the endpoint (B's days on the same dates leave
  A's answer byte for byte unchanged). As `madam_app`.
- **Five queries at 1, 7 and 90 days,** counted by a pgx tracer, not
  read from the code.
- **101 deliberate breakages, from the PR records,** each compiled or
  type-checked first. **98 are caught.** The three that aren't are each
  explained: `CheckRange`'s two checks in the other order (equivalent), the
  query without `ORDER BY` (the primary key returns date order, and the
  handler looks rows up by date), and the start note keyed on day 1
  instead of `is_start` (equivalent: the server marks a start exactly on
  a known cycle's day 1).
- **In a browser,** against the built image: 689 checks in nine scripts,
  all passing. The three new ones are `chart.mjs` (129), `graph.mjs` (112,
  real touch swipes) and `graph-real.mjs` (35); the six older ones still
  hold their 413. Frontend unit tests grew from 99 to 173.
- **The range's time:** a 90-day `GET /api/days` took a median of
  4.4–7.5 ms over five local runs, less than one day's `GET`.
- **The dependency:** 39 packages, the count the spike measured, none with
  an install script. The bundle was byte-identical until a page imported
  it; it is 725 kB now (212 kB gzipped), against 379 kB (109 kB) before.
- **On Pe'er's Android phone:** the popup, and the phone's own Back
  closing it.

**Lessons:**
- **Measure what you don't own.** The browser's event order, a grid
  item's minimum width and Recharts' domain each behaved differently from
  what I expected. A check or a measurement found each one; reading the
  source or the specification then explained it.
- **A check against a value the browser adjusts can't fail.** Compare
  with the number the test chose.
- **Show the real user early.** `/design` on her phone, before the graph
  shipped, changed two rules that no test would have questioned.
- **Name the surviving mutants.** All three were explained in their PRs,
  so the count is 98 of 101 with reasons, not "all".

**Not done, and known:**
- The range on production, through Supabase's pooler.
- The graph and the popup on an iPhone.
- The bundle is one 725 kB chunk, and Vite warns about it. Noted, not
  split (the plan's choice).
- A full-page screenshot far down `/design` painted the 90-day chart at
  half its width while the page had it at full width. The cause is
  unknown; the screenshots are taken in view instead (#86).
- From Slice 5: `day-real.mjs` onboarding as "I don't know"; GET's time on
  production. From Slice 4: the day screen on an iPhone, a 12-hour clock.
  From Slice 2: iOS Safari after a week unused; a hook host that answers
  nothing; other people's inboxes.

**Carried forward:** Slice 7's cycle view reads each day's `cycle` from
the same range answer, and the popup's `stepDay` already returns a new
window, so moving to another cycle is a second kind of window
(`build-order.md`, Slice 7). A cycle can be longer than the 90-day cap.
Moving Recharts past 3.10.1 is a PR of its own. `CLAUDE.md` is still due
its trim, in its own PR.

---

## Slice 7 — Cycle view (12 December 2026, PRs #97–#105)

The graph's second view: one cycle at a time. The plan is in `tech-stack.md`
(§3, §8), `design-brief.md` (§6.1) and `fam-rules.md` (§5.4).

**Decided:**
- **Every date is on exactly one page.** The cycles follow each other
  without a hole, and one stretch at most comes before them. Cutting that
  into pages once (`lib/cyclePages.ts`) turned the address, ‹ ›, the popup's
  steps and a start that moved into the same question: which page holds this
  day?
- **The address names a date, not a cycle's number.** An earlier start
  renumbers every cycle after it, and a start can be deleted. A date
  survives both.
- **The server never says "today".** An open cycle has no end in
  `GET /api/cycles`, and the page ends it with the device's date.
- **A cycle over 90 days is shown in parts,** counted back from its last day.
  The 90-day cap stays.
- **Pe'er let Claude merge this slice's PRs,** one at a time, each after its
  checks and the deploy before it. It covers this slice only.

**Surprise: the screenshot found what the checks didn't.** `cycle.mjs`
passed on its first full run. Then the picture of a 150-day cycle showed the
Day row as "102108114120…", with "150" cut at the phone's edge. The chart's
check does look for overlapping labels, but no made-up cycle had ever gone
past day 99. `/design` has a 150-day cycle now, and every range is checked
at the phone's edge.

**Surprise: a check that passed on Thursdays only.** One of `graph.mjs`'s
checks measured the longest weekday, "Wednesday", on *yesterday's* popup, so
it could pass only on a Thursday. This slice was built on a Saturday, and it
failed. It now looks for her latest Wednesday.

**Surprise: a check in the code that did nothing.** `pagesOf` skipped a
cycle that starts after the device's today. Removing the check changed no
answer, because a stretch that ends before it begins is already cut into no
parts. The breakage that "survived" was the proof, and the check was
removed.

**Mistakes of mine worth keeping:**
- **Two of the new chart checks were wrong, not the chart:** they looked for
  column lines at 60 days, where the paper has none by design.
- **A new check in the middle of `chart.mjs` reloaded the page,** which
  reset the switch a later picture depended on. A changed picture gave it
  away. The new checks are at the end now.

**Verified rather than assumed:**
- **AC-18 to AC-23,** staged and against the real server, and **AC-16** for
  the new endpoint, as `madam_app`.
- **58 deliberate breakages,** from the PR records, each compiled or
  type-checked first. **56 are caught.** The other two are explained: the
  check that did nothing (removed), and keeping the named cycle when going to
  Dates (equivalent: a Dates address never carries one).
- **In a browser,** against the built image: 854 checks in eleven scripts,
  all passing, against 689 in nine after Slice 6. Frontend unit tests grew
  from 173 to 205.
- **`GET /api/cycles`:** three queries, counted; a median of 7.1 ms locally.

**Lessons:**
- **Look at the picture even when every check passes.** A check finds only
  what its data can show.
- **Made-up data needs the extremes the rules allow.** A cycle has no
  maximum length, so one of the samples must be long.
- **A check must not depend on the day it runs.**

**Not done, and known:**
- Cycle view on a real phone, Android or iPhone. A desktop's headless Chrome
  has checked it at 390 and 360px.
- `GET /api/cycles` on production, through Supabase's pooler.
- Everything still open from Slices 2 to 6 (`CLAUDE.md`'s list).

**Carried forward:** Slice 8 adds the statistics to `GET /api/cycles` and
opens a cycle at `/?view=cycle&cycle=<its start>` (`build-order.md`,
Slice 8). It carries AC-8's statistics half. `CLAUDE.md` is still due its
trim, in its own PR.

## Slice 8 — Cycles and stats (13 December 2026, PRs #108–#114)

The statistics screen: the current cycle, the four numbers, a bar for every
cycle and the list. The plan is in `tech-stack.md` (§3, §8),
`design-brief.md` (§6.4), `fam-rules.md` (§8, §12.6) and `spec-v1.md` (§10,
§12).

**Decided:**
- **The statistics are one more field of `GET /api/cycles`,** computed once
  on the server, the average in whole tenths, `null` with no completed
  cycle. The page only words them.
- **The bar chart is our own SVG.** The mock's dates ran together from the
  fifth cycle, and one 150-day cycle squashed every other bar. So the axis
  stops at 49 days, a longer bar is cut with its real length above it, and
  the labels thin out from the newest back. All of it is measured in
  `lib/bars.ts`, for 1 to 80 cycles at both phone widths.
- **The screen is `/cycles`,** and a row pushes its Cycle view address, so
  Back returns to the list.
- **Pe'er let Claude merge this slice's PRs,** and looked at the bar chart
  before it merged.

**Surprise: a real pass broke a PR earlier, and nobody saw.** `cycle-real.mjs`
compares `GET /api/cycles`' whole answer, so adding `stats` (#109) failed
it. #109's Go tests, mutations and CI all passed, because CI runs no real
pass. It showed only when PR 5 ran `make browser-check` in full (#112).

**Surprise: the toast takes taps.** The real pass's tap on a row did nothing:
the last save's "Cycle start saved" still floated over it. The picture
showed why, and the check now waits. Whether it should let taps through is
Pe'er's call.

**Mistakes of mine worth keeping:**
- **A check wrong, not the screen:** it expected a line under "Cycle ?
  (start unknown)", which the brief says has none.
- **A number counted from memory:** I reported 21 breakages for PRs 2 to 4;
  the PR records say 20.
- **`git add -A` after a full browser run** picked up about 40 kept
  screenshots it had redrawn, twice. Each was put back in a second commit
  (never a force-push). The files to add are named now.

**Verified rather than assumed:**
- **AC-24 to AC-26, AC-12 in full and AC-8's statistics half,** staged and
  against the real server, with starts marked on the day screen; **AC-16**
  for `stats`, as `madam_app`.
- **22 deliberate breakages,** from the PR records, each compiled or
  type-checked first, all caught. One ("latest sent as shortest") only
  after a test case was added whose latest cycle isn't its shortest.
- **In a browser,** against the built image: 1005 checks in thirteen
  scripts, all passing, against 854 in eleven after Slice 7. Frontend unit
  tests grew from 205 to 227.
- **`GET /api/cycles`:** still three queries; a median of 3.0 and 6.3 ms
  locally in two runs.

**Lessons:**
- **A change to an answer must run every check that reads it,** the real
  passes included, not only the tests of the code that changed.
- **A check that compares a whole answer** is strict on purpose, and costs a
  line in it for every new field.
- **Check what the picture shows before blaming the code.** The tap failed
  for a reason no assertion named.

**Not done, and known:**
- The Cycles screen on a real phone. A desktop's headless Chrome has checked
  it at 390 and 360px.
- `GET /api/cycles` on production, through Supabase's pooler.
- Everything still open from Slices 2 to 7 (`CLAUDE.md`'s list).

**Carried forward:** Slice 9 moves "Log out" into Settings, beside
"Cycles", and can reuse `BackButton` and `useReadAgain` (`build-order.md`,
Slice 9). `CLAUDE.md` is still due its trim, in its own PR.

## Slice 9 — Settings and account (13–14 December 2026, PRs #116–#131)

Units, the measurement time with its history, change and undo, Log out, and
account deletion. The plan is in `tech-stack.md` (§3, §4, §8),
`fam-rules.md` (§4, §12.8), `data-model.md` (§4.4, §8.8),
`design-brief.md` (§5, §6.5) and `spec-v1.md` (§2, §7, §11, §12).

**Decided:**
- **The latest time change can be undone,** by naming its first day.
  Without it, a mistyped time could never be corrected for the dates it
  covers; naming the day makes a repeated request remove one change, not
  two. It cost migration `00005` (`DELETE` on the periods).
- **Two changes at once take turns:** a lock on her `users` row, so both
  can't pass the guardrails against the same period.
- **Deletion is our rows first, then the login.** If the second step
  fails she has an empty account and can try again; the other order could
  leave health data with no way to log in.
- **A token outlives its login by up to an hour,** and must not create the
  account again, so a request that would create a `users` row asks
  Supabase first. Existing rows are never asked about.
- **In a delete question, keeping is the pink answer** (Pe'er, at the
  Delete account PR), for "Delete entry" too.
- **Pe'er let Claude merge this slice's PRs,** and looked at the Settings
  screen and Delete account before they merged.

**Surprise: Supabase answers a deleted user's token with 403, not 401.**
The spike measured it before the deletion code, so the check that stops a token
from creating the account again reads 401 or 403 as "no such login".

**Surprise: production's front end isn't the image.** The smoke test
passed locally and in CI, and failed against production: Cloud Run's front
end resets an HTTP/2 GET that carries a body, and the test sent one with
every method (#125).

**Surprise: a comment said the opposite of the library.** `useLogOut.ts`
said that offline, log-out fails and she stays logged in. auth-js removes
the session first, so she is logged out anyway. Read while building the
deletion; corrected with a check that fails for the other behaviour (#129).

**Surprise: `make migrate-prod` refused a clean `main`.** An old Claude
Code worktree under `.claude/worktrees/` made `git status` non-empty; the
folder is ignored now (#123).

**Mistakes of mine worth keeping:**
- **Three mutations that didn't compile,** refused by TypeScript's
  unused-parameter rule, so they proved nothing. Rewritten to compile, then
  each failed a test. A mutation script also stopped halfway once and left
  a mutation in the file; a search found it, and the script now restores
  the file whatever happens.
- **A field read where it isn't:** the first real pass read the adjusted
  value from `GET /api/days/{date}`, which gives the entry as typed. The
  graph's range answer has it.
- **Numbers written before counting:** "16 checks" (15), and "five PRs
  more than planned" (four). Both were caught by counting before the PR.
- **A plan that could pass on nothing:** counting a deleted account's rows
  only afterwards would also be zero against the wrong database. The shell
  now counts them before as well, with the same query.

**Verified rather than assumed:**
- **AC-9 and AC-27 to AC-29,** staged and against the real server;
  **AC-29 end to end** on a throwaway account made with the admin API: no
  row in any table with a `user_id` column, nor in `users`, and the admin
  API answers 404. **AC-16** for every new route, as `madam_app` too.
- **71 deliberate breakages,** from the PR records, each compiling, all
  caught; and three checks seen failing against a build without the
  change (both delete questions' colours, and the deletion stopped
  halfway, where the trap then removed the login and the rows).
- **In a browser:** 1126 checks in sixteen scripts and the deletion's
  shell checks, all passing, against 1005 in thirteen after Slice 8. The
  page's unit tests grew from 227 to 249.

**Lessons:**
- **Read the library before describing it.** The log-out comment was
  written from expectation, and a check now holds the real behaviour.
- **A zero needs a count of something first,** with the same query.
- **Run the smoke test against production after a deploy.** Its front end
  behaves differently from anything local.
- **Pe'er's look changes things a check can't:** which answer a delete
  question invites.

**Not done, and known:**
- The new routes' timings, locally or on production.
- Settings, the day screen in °F and Delete account on a real phone.
- Whether Supabase's logs or backups keep anything of a deleted account
  (`build-order.md` §5, the legal check).
- Everything still open from Slices 2 to 8 (`CLAUDE.md`'s list).

**Carried forward:** Slice 10, the v1 review pass. `CLAUDE.md` is still due
its trim, in its own PR. `spike/admin-api` stays unmerged, as every spike.
