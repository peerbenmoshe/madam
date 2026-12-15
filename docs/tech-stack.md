# Madam — Tech Stack

_Status: decided by Pe'er in step 2. Amended at step 3: two bullets in §5 were
superseded by `data-model.md` — see the note there._

_Amended at step 4 (rules and setup):_
- _**Charting is decided: Recharts.** §8.3 rewritten, including a correction to a claim this document previously made._
- _**Row Level Security is in from day one**, which changes what §5 and §9 require of the database role. See `data-model.md` §9._
- _Free Supabase plan **confirmed** by Pe'er; the keepalive job is therefore load-bearing, not optional (§5)._
- _Palette is **HotPink `#FF69B4`**, with measured contrast limits (§8.2)._
- _Figma handoff moved to optional/post-v1 — the designer has no Figma plan (§11)._
- _§13's open-items list is rewritten: most items are now either decided or moved to the build's verification list._
- _**The repository is public from day one**, reversing "private until v1" (§12). Decided during machine and repository setup._

_Amended during Google Cloud setup (Oct 2026), after checking Google's terms and pricing pages:_
- _**Cloud Run region is `europe-west1` (Belgium)**, a Tier 1 pricing region. Frankfurt, previously implied, is Tier 2 (§7)._
- _**A budget alert does not stop spending.** The previous "set a budget alert" was a false safety net. Cost protection is now an alert **plus a Cloud Run spend cap** (§7)._
- _§7 gains what the free tier does **not** cover: egress to Israel, Artifact Registry beyond 0.5 GB, and Cloud Build._
- _Google's new **Starter Tier** was considered and rejected (§7)._

_Amended at the end of setup (Oct 2026), recording what was actually created and measured:_
- _**Supabase region is Frankfurt (`eu-central-1`)**; PostgreSQL **17**; project options recorded, including why "automatic RLS" is off (§5)._
- _New **"Connecting"** subsection: the development machine has no IPv6, so it uses Supabase's session pooler (§5)._
- _Budgets are **₪15** (the billing account is in shekels), and Google's docs settle that the spend cap counts usage before the free-tier discount (§7)._
- _§10 records the installed tools and the machine's network quirks; §12 records secret scanning and push protection as verified._

_Amended after Phase 0a (Oct 2026):_ _§9 records the local Postgres setup and the variable names; §10 the tool pinning, the `go` line and Go 1.27.3; §12 the CI shape, the required `ci` check, and Dependabot._

_Amended after Phase 0b (Oct 2026):_ _§7 records the image, the registry and the Cloud Run service as built, Cloud Run's reserved paths, and the measured cold start; §9's checklist is complete; §12 adds the image build in CI and Dependabot for Docker._

_Amended after Phase 0c (Nov 2026):_ _§5 decides how Cloud Run connects (session pooler, `verify-full` against Supabase's own CA) and records the pool settings, the measured latency and the database roles; §6 records the tools, sqlc config and how migrations reach production; §7 adds Secret Manager and the re-measured cold start; §9 and §12 follow._

_Amended after Phase 0e (Nov 2026):_ _§8.4 records the frontend as built (toolchain and versions, embedding, routing, caching, security headers, `make dev`); §8.2 the tokens and their measured contrast; §7 the image's frontend stage, its size and the cold start with the page; §10 Node 26.13.0; §12 the frontend steps and smoke test in CI, Dependabot for npm, and ESLint and Prettier as configured._

_Amended after Phase 0f (Nov 2026):_ _§5 quotes what Supabase counts as activity, closes "Open for 0f" with the keepalive as built (production through `/api/health` with no credential; madam-dev with one GitHub secret, and what it can do if it leaks), measures that the ping registers, and records the 60-day rule; §9 follows; §12 records the workflow; §13 the re-checked restore window._

_Amended after the graph spike (Nov 2026):_ _§8.3 records the spike's answer: Recharts 3.10.1 passed every criterion for switching to visx, fixed before looking, and it records how the line, dots, ticks, taps, colours and CSP are done, plus what Slice 6 inherits; §8.4's Recharts row and `style-src` expectation are settled._

_Amended in the design step (8 November 2026):_ _§11 moves design from "optional, post-v1" to a step before Slice 3, now done (`design-brief.md`); §8.2 gains the design's tokens and a **self-hosted web font**, reversing "no web fonts"; §13 follows._

_Amended after the invite-code spike (11 November 2026):_ _§4 replaces "Unverified" with the measured answer (the code reaches the "before user created" hook as `user.user_metadata.invite_code`), records how a refusal must be sent, the signature scheme, which sign-up paths fire the hook, that it fails closed, and that the code persists in every token; decides an HTTP hook calling the Go API over a Postgres function; lists the dashboard settings to repeat for production; §13 follows._

_Amended in the Slice 3 plan (14 November 2026):_ _§3 decides the API's conventions for every later slice (the JSON error shape, statuses, date and time formats), whose "today" a date is checked against, and the onboarding endpoint; §4 records two observations made since Slice 2; §6 decides how sqlc's types meet `fam`'s and what migration `00003` holds; §8.4 decides the onboarding screen's routing and how it is checked in a browser._

_Amended after Slice 3 (14 November 2026):_ _§3, §6 and §8 each gain "As built in Slice 3": what was built, what was measured, and the one thing the building changed (a 405 keeps the router's own answer); §4 records that the token-refresh question is answered._

_Amended after Slice 4 (16 November 2026):_ _§3, §6 and §8 each gain "As built in Slice 4": what was built and measured, and what the building changed (the checklist now compares a policy's two expressions; a question in Save's place takes the focus)._

_Amended in the Slice 5 plan (28 November 2026):_ _§1.3 says why the cycle-start switch's message is not a third copy of a rule; §3 decides what the day endpoints add for cycles (GET's `cycle`, PUT's optional `entry` and `cycle_start`, the question `bleeding_stopped`); §8 decides the switch, the line under the title and how both are checked in a browser; §8.4 records the `minimatch` advisory as resolved._

_Amended after Slice 5 (1 December 2026):_ _§3 and §8 each gain "As built in Slice 5": what was built and measured, and what the building changed (a `user_id` filter matters under RLS; a cleared entry is still sent; the real pass keeps its known start)._

_Amended in the Slice 6 plan (3 December 2026):_ _§3 decides the range endpoint, `GET /api/days?from&to`, and what each of its days carries; §8 decides the graph screen: Recharts 3.10.1 again, its address, a band axis, how it reads again, taps, density, the popup, no animation, and the order of the PRs._

_Amended after Slice 6 (12 December 2026):_ _§3 gains "As built in Slice 6": the range endpoint, its tests and its time; §8's notes for PRs 6b–9 already say what was built, and the decisions' "as built follows" now says it has. What the building changed: the popup never edits, the axis stops growing at 35.80–37.50 °C with a marker beyond it, sticky secretion is grey, and the order of `popstate` listeners was measured (§8)._

_Amended in the Slice 7 plan (12 December 2026):_ _§3 decides `GET /api/cycles`; §8 decides Cycle view: one page per cycle with long cycles in parts, an address that names a date, the 14-column minimum, and the order of the PRs._

_Amended in the Slice 8 plan (13 December 2026):_ _§3 adds the statistics to `GET /api/cycles`; §8 decides the Cycles screen: its address, the bar chart drawn as our own SVG, how it is checked, and the order of the PRs._

_Amended in the Slice 9 plan (13 December 2026):_ _§3 decides the settings routes: the unit as `PATCH /api/me`, the measurement-time history, change and undo, the lock that keeps two changes in order, and the day's `unit`; §4 decides account deletion's handler, the check that stops a deleted account's token from creating it again, and the secret key; §8 decides the Settings screen, the day screen in °F, the checks with a throwaway account, and the order of fourteen PRs._

_Amended in the Slice 10 plan (15 December 2026):_ _§12 decides the review pass: how the history is scanned for secrets and what counts as a finding, how the browser checks leave `/design`, a lasting test for the `user_id` filter, the README and the licence, what `v1.0.0` waits for, the CLAUDE.md trim, and the order of the PRs._

This document records **what** was chosen and **why**, including the options that
were rejected and the honest trade-offs accepted. It is the source of truth for
stack questions; `project-brief.md` only summarises it.

---

## 0. The stack in one table

| Layer | Choice |
|---|---|
| Architecture | REST + JSON API, separate frontend app, one repo |
| Backend language | Go (1.27) |
| HTTP layer | chi |
| Auth | Supabase Auth (managed) |
| Database | Supabase PostgreSQL 17, **Frankfurt (`eu-central-1`)**, free plan |
| DB access | sqlc (+ pgx driver) |
| Migrations | goose |
| Isolation | `user_id` filter in every query **+ Row Level Security** |
| API hosting | Google Cloud Run (container), **`europe-west1` (Belgium)** |
| Cost guardrails | **Budget alert + Cloud Run spend cap** (₪15 each), min instances 0, max instances 2 |
| Frontend framework | React (TypeScript) |
| Styling | Tailwind, design tokens |
| Charting | **Recharts** (3.10.1 confirmed by the graph spike; installed in Slice 6) |
| Frontend delivery | Embedded in the Go binary (`go:embed`) |
| Tests | Go standard library `testing` |
| CI | GitHub Actions |
| Repo | **Public from day one** |
| Dev environment | WSL (Ubuntu), Linux filesystem |

---

## 1. Architecture

### 1.1 Shape

A **REST + JSON API** with a **separate frontend app**. The backend never
renders HTML pages; it only serves JSON. The web app is one client of that API,
and the future WhatsApp bot will be a second client of the same API.

Rejected: server-rendered HTML pages plus a separate JSON API. The graph needs
substantial interactivity anyway (tappable dots, popup, range controls, ghost
toggle), and maintaining two entry points into the same logic is worse than
learning a frontend framework once.

GraphQL and gRPC were considered out of scope for an app this size.

### 1.2 Repository layout

**One repository (monorepo)** with `backend/` and `frontend/` folders. A change
that touches both sides is one branch and one pull request, and Claude Code sees
the whole picture at once. Two repos would only make sense for separate teams on
separate release schedules.

### 1.3 Where the FAM logic lives

**Backend only.** The frontend displays what the API gives it and computes
nothing.

Reasons:

- **Two clients, one truth.** The WhatsApp bot gets identical numbers for free.
  Two copies of the logic would drift and produce different values in the app and
  in WhatsApp.
- **The logic needs data the screen does not have.** Cycle day depends on a cycle
  start that may fall outside the visible range; stats need every completed cycle.
- **Rules must be server-enforced.** One-entry-per-date and per-user isolation are
  not enforceable in a browser.
- **Testability.** Acceptance criteria become plain unit tests with no HTTP or
  database involved.
- **One place to change** the rounding mode or a future configurable correction rate.

Accepted trade-off: no instant on-screen preview of the adjusted temperature while
typing, unless we later add a small frontend copy of that one formula. *That copy
was decided on in the Slice 4 plan: see the second exception below.*

**Consequence worth remembering:** rules that look like UI are really domain
logic. The backend decides *whether* to ask "Did bleeding stop?" or "Start a new
cycle?"; each client decides *how* to ask. Otherwise the bot would silently skip
those checks.

**The one exception, added at step 4.** Splitting the graph line into drawn
segments (§8.3) is genuinely presentational and lives in the frontend. It is safe
there precisely because no second client draws a line — the WhatsApp bot never
will.

**A second exception, decided in the Slice 4 plan (15 November 2026): the
day screen's live line.** `spec-v1.md` §5.1 and `design-brief.md` §6.3 ask
for a line that says, while she types, what the reading will count as. That
is the "small frontend copy of that one formula" named above, and it is now
taken (Pe'er): `frontend/src/lib/adjust.ts` holds `fam-rules.md` §3.3–§3.4
in integers, tested with the same vectors as Go (§12.1).

| Option | For | Against |
|---|---|---|
| **A TypeScript copy of the one formula** | Instant, and it works on a slow connection. The line is labelled an estimate and is never stored | The formula exists twice: a change of rate or rounding must touch both |
| An endpoint, asked after she stops typing | One formula | A request per pause, a line that lags and is blank offline or during a cold start, and debounce and out-of-order answers to handle |
| No number until she saves | §1.3 unchanged | Two documents would have to drop what they ask for |

It is safe for the same reason as the first exception: nothing it computes
is saved or sent. Every value that is stored, drawn on the graph or shown in
the day popup still comes from Go, so the bot and the app can't disagree
about a saved reading. The copy is the preview only, and `fam-rules.md` §3.3
names it, so whoever changes the arithmetic finds both.

*As built in Slice 4 (15 November 2026).* The copy is one function,
`countsAs(raw, measured, fixed)` in `frontend/src/lib/adjust.ts`, in whole
numbers. Whether the reading counts as adjusted is "is the result different
from raw", as in `fam-rules.md` §3.4.
- **Repeating the six vectors on both sides wasn't enough of a guard:** six
  points can't tell two formulas apart everywhere. So both sides also fold
  the result for 17,285,760 readings into one checksum, and the same
  expected number is written in a Go test and in a JavaScript test. It was
  computed separately in each language before being written down, and the
  two agreed.
- **Typed text becomes hundredths without a fraction in between**
  (`lib/temperature.ts`). `36.62 * 100` is `3661.9999999999995` in
  JavaScript, so the text is split at the decimal point and the two halves
  are read as whole numbers. A test reads and writes back every value from
  20.00 to 50.00.

**Not an exception, decided in the Slice 5 plan (28 November 2026): the
cycle-start switch's message.** The switch says what saving will change
(`design-brief.md` §6.3), and it must say it as she taps Bleeding, before
anything is saved. The page doesn't decide whether a new cycle is
suggested, or which number it would have. `GET /api/days/{date}` sends
both, worked out by Go: `suggest_if_bleeding` is `fam.SuggestCycleStart`
asked about this date with `bleeding`, and `start_number` is
`fam-rules.md` §5.1's `start_number` (§3). The page only compares the
switch and the chosen button with those answers, to pick one of four
sentences. No rule is copied.

| Option | For | Against |
|---|---|---|
| **GET answers what "Bleeding" would mean** | Instant on a tap, as the mock shows. The rule stays in Go | It can go stale if another device saves an earlier day meanwhile. Harmless: the suggestion writes nothing, and she decides |
| A 409 at save | Server-enforced | A blocking question for an advisory rule, an extra tap on the first day of every period, and not the design's highlighted switch |
| A TypeScript copy of §6.1 | No new field | Domain logic in the browser; the WhatsApp bot would skip it (`fam-rules.md` §6.4) |

"Did bleeding stop?" stays a question at save (§3): it holds the save back,
so the server must ask it.

### 1.4 Backend internal structure

Request path, in order:

1. **Router and handlers** — translate HTTP to and from the rest of the app.
2. **Auth middleware** — verify the token, establish the user identity. Every
   later step is scoped to that user (AC-16).
3. **Transaction wrapper** — open a transaction and set the user id as a
   transaction-local setting, so Row Level Security policies can see who is
   asking (`data-model.md` §9). Every data-touching request goes through it.
   *Decided in 0d:* it's a function the handler calls,
   `Store.InUserTx(ctx, userID, fn)` (`internal/db/store.go`), not middleware.
   It commits before the handler writes its response, so a failed commit
   becomes an error response, never a 200 for data that wasn't saved.
   Rejected: middleware committing after `next.ServeHTTP`, by which time the
   response may already be on its way. Handlers get a `Store`, never the pool,
   so it is the only path to user data.
4. **Validation** — well-formed dates, numbers, no future dates, temperature
   within 20.00–50.00 °C.
5. **Domain logic** — time adjustment, cycle days, suggestion rules, stats. Plain
   Go, no knowledge of HTTP or the database.
6. **Data access** — the only layer that talks to PostgreSQL.

The database stores **raw facts only** (measured temperature, measurement time,
cycle starts). Everything derived is computed on read.

---

## 2. Backend language: Go

### Why

- Building JSON APIs over HTTP is Go's core use case; since Go 1.22 the standard
  library router handles method matching and path wildcards natively.
- Fits Pe'er's target roles (backend, cloud, infrastructure) and his existing
  cloud/QA background.
- **Easy to review.** Go is deliberately small and explicit, which matters when
  Claude writes most of the code and Pe'er reviews the diffs.
- Deploys as a single binary, which also simplifies embedding the frontend.

### Honest accounting

- The commonly hyped strengths (goroutines, raw performance) are **irrelevant** at
  Madam's scale. Go was not chosen for speed.
- Pe'er is mid-way through learning Go (Matt Holiday playlist, video 14). The real
  remaining cost is the "is this right?" radar: for a while he will trust Claude's
  code more than his own judgement. Reviewing and debugging fluency will grow.
- Go's auth story is thin compared with Django's, which pushed the auth decision
  toward a managed provider (section 4).
- Two languages in the project (Go + TypeScript) rather than one.
- **Go has no decimal type**, which is why temperatures are integers
  (`data-model.md` §8.2).

Rejected: **Python** (faster to ship for Pe'er, and Django has the strongest
built-in auth, but Django's magic works against understanding the system);
**TypeScript everywhere** (one language and shared types, but no backend-language
learning and less relevant to his target roles).

---

## 3. HTTP layer: chi

`chi` is a thin router on top of `net/http`. Its handlers and middleware are
ordinary standard-library ones, so the whole Go ecosystem works with it. The core
router is small and depends only on the standard library, and it is used in
production at companies including Cloudflare and Heroku.

It adds what we would otherwise hand-write: route groups ("everything here needs
auth"), sub-routers, and a set of ready-made middleware. Auth is chi
middleware (`RequireUser`, §4). The transaction wrapper in §1.4 was planned as
middleware too; 0d made it a function the handler calls instead (§1.4).

Rejected:

- **Standard library alone** — a fine choice; we would just write a few small
  helpers ourselves.
- **Gin / Echo** — popular and well-documented, but handlers use the framework's
  own context type, so you learn the framework's dialect rather than Go's HTTP model.
- **Fiber** — built on `fasthttp` instead of `net/http`, so it is incompatible with
  much of the ecosystem, for a speed benefit Madam does not need.

This choice affects roughly 10–15% of the backend code. Domain logic and database
code are framework-independent.

### Decided in the Slice 3 plan (14 November 2026): the API's conventions

Decisions only; nothing here is built yet. "As built" follows when it is.
Onboarding is the first endpoint that writes, so these are decided once, for
every later slice.

**Errors.** Every error from the API has one shape:

```json
{"error": {"code": "date_in_future", "field": "cycle_start_date", "message": "cycle_start_date is after today"}}
```

- `code` is stable snake_case, and it is what the page reads.
- `field` is the JSON field the refusal is about. It is left out when there
  isn't one.
- `message` is for a developer reading a log or a `curl` answer. **The page
  never shows it:** the words a person sees live in the page's text modules,
  with tests, as they do for Supabase's messages (§4).
- One error per response. The page checks what it can first, so the server's
  refusal is a backstop, not the form's validation.

Rejected: plain text, as the API answered until now (the page can't tell one
refusal from another); RFC 9457 `application/problem+json` (type URIs and
its own media type, for one small client).

| Status | Meaning | Codes so far |
|---|---|---|
| 400 | The request isn't what the endpoint reads: not JSON, an unknown field, a wrong type, a required flag missing | `bad_request` |
| 401 | No valid token | `unauthorized` |
| 404 | No such API path | `not_found` |
| 409 | Well-formed, but the account's state refuses it | `already_onboarded` |
| 413 | The body is over the endpoint's cap | `too_large` |
| 415 | A body that isn't `application/json` | `unsupported_media_type` |
| 422 | Well-formed JSON holding a value the rules refuse | `missing_field`, `unexpected_field`, `invalid_date`, `date_in_future`, `date_too_early`, `invalid_time` |
| 500 | Our fault; the cause goes to the log only | `internal` |
| 503 | The token couldn't be checked at all (§4) | `auth_unavailable` |

The API's existing plain-text errors move to this shape. Two things keep
their own: the sign-up hook, which speaks Supabase's protocol (§4), and
`/api/health`.

**Formats.**

| Value | On the wire | Notes |
|---|---|---|
| A calendar date | `"2026-11-01"` | Exactly `YYYY-MM-DD`. A date the calendar doesn't have (30 February) is `invalid_date` |
| A time of day | `"07:05"` | 24-hour, exactly five characters. `7:05`, `07:05:00` and `24:00` are `invalid_time` |
| An instant | `"2026-11-14T09:12:44Z"` | RFC 3339 in UTC, as `onboarded_at` already is |
| Field names | `snake_case` | |

- **Parsing is `fam`'s** (`ParseDate`, `ParseMinutes`), strict and
  hand-written, with test vectors. Go's own `time.Parse` accepts `7:05` for
  the layout `15:04`.
- **Unknown fields are refused** (`DisallowUnknownFields`). A body that
  carries `user_id` is a 400, not something quietly ignored.
- **Each endpoint caps its body** (4 KiB for onboarding).

**Whose "today".** "No future dates" needs a today, and the server's clock is
in UTC while she is in Israel.

| Option | Wrong around midnight | Other cost |
|---|---|---|
| The server's UTC date | In Israel, from 00:00 to 02:00 in winter and to 03:00 in summer, her real today is refused as a future date | None to build |
| The server in `Asia/Jerusalem` | Right at home. Abroad it isn't: in Tokyo her today is refused for hours, in New York tomorrow is accepted | A country hard-coded into a public-ready app |
| **The page uses the device's date; the server refuses only a date that hasn't begun anywhere on Earth** | Never refuses a real today. A request that doesn't come from our page can save tomorrow's date from 12:00 (winter) or 13:00 (summer) Israel time until midnight | Her own data only, and it takes defeating her own page, or a phone whose clock is a day ahead |
| A stored time zone per user | Exact, if the zone is right | A column, a setting, zone data in the image, and behaviour for travel: `spec-v1.md` §13 lists time zones as a non-goal |
| The page sends its date or offset with every request | As the chosen option | No safer (the server must still bound it), and more protocol |

**Chosen: the third**, with the rule in both places.
- **The page** offers dates up to the device's own calendar date. That is
  "the date as entered" of `spec-v1.md` §13.
- **The server** refuses a date after `fam.LatestToday(now)`: the date at
  UTC+14, the zone furthest ahead. It is a pure function of the clock, which
  the handler is given, so tests choose the instant. `fam-rules.md` §9 gains
  the rule and its vectors with the code.
- There is also a **floor: 1 January 2000**, one constant in `fam`. It
  catches a mangled year (0002) and is never wrong for a real person. It is
  an assumption and can be tuned. Rejected: no floor (year 0002 is storable,
  and its cycle day would be about 739,000); a relative floor such as "within
  a year" (it would refuse real long cycles, and `fam-rules.md` §5.1 says
  there is no maximum length).

**The onboarding endpoint: `POST /api/onboarding`.**

```json
{"cycle_start_unknown": false, "cycle_start_date": "2026-11-01", "measurement_time": "07:00"}
{"cycle_start_unknown": true, "measurement_time": "07:00"}
```

- **`cycle_start_unknown` is required and explicit.** Rejected: a missing or
  `null` date meaning "I don't know". A page bug that dropped the field would
  silently store the wrong answer, and the answer is permanent
  (`fam-rules.md` §5.2).
- **One `InUserTx`, in this order:** `EnsureUser`; then
  `UPDATE users SET onboarded_at = now(), cycle_start_unknown = … WHERE id = …
  AND onboarded_at IS NULL`, which is **the gate**; then the `-infinity` row
  of `measurement_time_periods`; then the `cycle_starts` row, if the date is
  known; then the read for the response.
- **A second submit is 409 `already_onboarded`, and nothing is written.** The
  gate's `UPDATE` matches no row, and the transaction rolls back. Two taps at
  once: the first `UPDATE` locks the row, the second waits and then matches
  nothing. Rejected: overwriting (a new `-infinity` time would change every
  past adjusted value, which `spec-v1.md` §7 forbids); answering 200 and
  ignoring it (a different second answer would vanish without a word).
- **It answers 200 with the same body as `GET /api/me`.** That endpoint's
  shape doesn't change: `onboarded_at` already tells the page which screen to
  show. `cycle_start_unknown` isn't exposed, because "?" versus blank is
  derived by Go (§1.3).
- Rejected shapes: `PATCH /api/me` (onboarding isn't a field edit; it writes
  three tables, once); `PUT` (it is deliberately not repeatable).

### As built in Slice 3 (14 November 2026, PRs #46, #47 and #49)

Everything above was built as decided. What the building added:

| Piece | File | What it does |
|---|---|---|
| The error shape | `internal/api/errors.go` | `apiError`, `writeError`, `writeInternalError`, and every `code` as a constant |
| Reading a body | `internal/api/request.go` | `readJSON`: `application/json` only (415), capped (413), unknown fields and a second JSON value refused (400). For every later endpoint that takes a body |
| The endpoint | `internal/api/onboarding.go` | `handleOnboarding` holds the transaction. `checkOnboarding` holds the rules, as a function of the request and the clock, with no database in it |
| The clock | `internal/api/router.go` | `NewRouter` calls `newRouter(…, time.Now)`; tests pass a fixed instant. `fam` never reads a clock |
| Dates and times | `internal/fam/today.go`, `parse.go` | `LatestToday`, `EarliestDate`, `CheckDate`, `ParseDate`, `ParseMinutes`, `Minutes.String` (`fam-rules.md` §9.1, §9.2) |

**Three things keep their own answer,** one more than planned:
- the sign-up hook and `/api/health`, as decided;
- **a wrong method on a real path: 405, from the router.** chi's own answer
  sets the `Allow` header, which a handler of ours would have to work out,
  and no page can cause one. Its body is empty;
- a panic is still chi's `Recoverer`: an empty 500. No handler is meant to
  panic.

**Details settled while building:**
- **`cycle_start_unknown` missing or `null` is a 400,** with the field named:
  a broken request, not a wrong answer. Every other refusal about a field is
  a 422.
- **`"cycle_start_date": null` with "I don't know" is accepted,** the same
  as leaving the field out. Any other value there is `unexpected_field`.
- **The rules are checked before the gate.** So an onboarded account that
  sends a future date gets the 422, not the 409. Measured with a real token.
- **No message repeats what was sent,** and `fam`'s parse errors don't
  either, so a date a person typed can't reach a log through an error. What
  was wrong with a body is logged as a kind ("not valid JSON"), never as
  the decoder's own text, which can quote it.
- **A request's fields are pointers** (`*bool`, `*string`): the only way Go's
  JSON decoder tells "not sent" from `false` or `""`.
- **The parsers are hand-written.** `time.Parse("15:04", "7:05")` succeeds,
  so the standard library can't enforce one spelling.

**Tests.** 30 new vectors in `fam-rules.md` §12.9 and §12.10, written before
the code. For the endpoint: 31 refusals, each with its status, code and
field, against a store that fails the test if the database is reached; what
each answer stores, then read back into `fam` (the setup half of AC-12);
a second submit with the same and with different answers; **eight submits
at once, six rounds, exactly one 200 each**, with and without an existing
`users` row, under the race detector; and AC-16 part one
(`TestOnboardingIsolation`).

**Measured with a real token** (the browser checks' real pass, §8, against
the built image): a first submit 200; a second 409 `already_onboarded`; a
date three days ahead 422 `date_in_future` about `cycle_start_date`; an
unknown field 400. The row in the database held what was typed.

**On production** (14 November 2026): Pe'er onboarded his own account on an
Android phone, with a date. Both "missing" messages appeared for an empty
form, the answers were stored, and a reload stayed past onboarding.

### Decided in the Slice 4 plan (15 November 2026): the day endpoints

Decisions only; "as built" follows. The conventions above stand. These are
the first endpoints that read and write `entries`.

**The address is the day, by its date.**

| Option | For | Against |
|---|---|---|
| `/api/entries/{date}` for everything | Names the table | A day without an entry still has things to say: its fixed time now, its cycle start in Slice 5 |
| `/api/days/{date}` for everything | One address | From Slice 5 a `DELETE` there reads as "delete the day", cycle start included, which no screen offers |
| **`GET` and `PUT /api/days/{date}`, and `DELETE /api/days/{date}/entry`** | The day is what is read and saved, and Slice 5's switch joins the same `PUT`. Only the entry is ever deleted | Two path shapes |

**`GET /api/days/{date}` answers 200 whether or not the day has an entry:**

```json
{
  "date": "2026-11-15",
  "fixed_time": "07:00",
  "entry": {
    "temperature": {"hundredths": 3662, "unit": "celsius"},
    "measured_at": "07:45",
    "bleeding": "none",
    "secretion_category": null,
    "sensation": null,
    "secretion_amount": null,
    "secretion_description": null,
    "cervix_firmness": null,
    "cervix_position": null,
    "disturbances": [],
    "symptoms": [],
    "intercourse": null,
    "notes": null
  }
}
```

- `entry` is `null` on a day with none. Rejected: a 404. The page needs
  `fixed_time` for a new day, because "Measured at" defaults to it
  (`spec-v1.md` §5.1), and only Go can work it out
  (`db.ScheduleFromRows`, `Schedule.FixedTime`).
- With no temperature, `temperature` and `measured_at` are both `null`.
- Nothing derived is in the answer yet: no adjusted value, no cycle day.
  Slice 5 and Slice 6 add what their screens show.

**A temperature on the wire is whole hundredths with its unit named.**

| Option | For | Against |
|---|---|---|
| Thousandths of °C, the stored unit | No conversion on the server | A Fahrenheit client would convert by itself: domain arithmetic outside Go (§1.3) |
| A decimal string, `"36.62"` | Reads like the date and time strings | One more strict, hand-written parser |
| **`{"hundredths": 3662, "unit": "celsius"}`** | An integer, as temperatures are everywhere else. `fam` already has `HundredthsC`, `HundredthsF` and `FromFahrenheit`. The unit travels with the number, so a setting changed in another tab can't reinterpret it | The page turns typed text into `3662`: a rule about spelling, like `isTimeOfDay` |

- **The server accepts both units from the start; the page sends Celsius
  only** (Pe'er). Nothing can change `users.temperature_unit` until
  Settings (Slice 9), which then changes the page and not the API.
- The answer is in the account's unit, converted by `fam` from the stored
  thousandths (`fam-rules.md` §3.5, vector F1).
- The accepted ranges of the two units don't overlap (20.00–50.00 and
  68.00–122.00), so a number sent with the wrong unit is always refused,
  never stored as a wrong reading.
- *Noted for Slice 9, not solved here:* saving an entry again after
  switching units rounds its raw value again.

**`PUT /api/days/{date}` saves the day's entry, new or existing.**

```
{"entry": { the thirteen fields above }, "confirmed": []}
```

- **`PUT`, not `POST`.** The address is the date, and saving twice leaves
  one row. That is the primary key's rule, and case I2 of `fam-rules.md`
  §12.7: an update of a date that has no entry creates it. Rejected: `POST`
  to create and `PUT` to change (the page would have to know which, and a
  second device makes it wrong).
- **It replaces the whole entry** and answers 200 with `GET`'s body.
- **Required:** `entry`, and in it `bleeding`, `disturbances` and
  `symptoms`. A request without one is a 400 that names the field, as for
  `cycle_start_unknown`. Every other field may be `null` or left out.
  `confirmed` may be left out.
- A temperature needs `measured_at` (`missing_field`). `measured_at`
  without a temperature is `unexpected_field`: the page leaves it out.
- An empty text is stored as `NULL`.
- The body is capped at 32 KiB.

**`DELETE /api/days/{date}/entry` answers 204,** also when the day had no
entry: what she wanted is true either way.

**An account that hasn't onboarded gets 409 `not_onboarded`** from all
three, because an entry's fixed time comes from the row onboarding writes.
No `users` row at all counts the same, and a `GET` creates nothing. The page
then asks `/api/me` again and shows onboarding: the mirror of
`already_onboarded`.

**Questions before saving.** The server decides whether to ask (§1.3); each
client decides how.

| Option | For | Against |
|---|---|---|
| A separate "check" endpoint, then `PUT` | Reads cleanly | `PUT` must enforce it anyway, or a client skips the questions |
| 200 with `"saved": false` | No error involved | A client that reads only the status believes it saved. Health data, silently not stored |
| 422 with a question's code | One status for everything about a value | 422 here means "change the field". A question means "answer, then send the same thing" |
| **409 with the question as the `code`, answered by naming it in `confirmed`** | The existing error shape, and one question per answer, as the screen shows them. A client can't save without having asked | 409 now means two things: the account's state stands in the way, or she must be asked first |

- `no_temperature`: the entry has no temperature (AC-13).
- `unusual_temperature`: it is outside 35.00–39.00 °C (AC-14).
- Both name the field `temperature`. The page asks, and on "yes" sends the
  same body with `"confirmed": ["unusual_temperature"]`.
- An unknown name in `confirmed` is `invalid_value`. A known one that
  doesn't apply is ignored: "yes, I'm sure" about nothing harms nothing,
  and Slice 5's question depends on stored state, which can change between
  the question and the answer.
- Slice 5 adds `bleeding_stopped` to the same mechanism.

**AC-17 is a refusal, never a question.** A temperature outside
20.00–50.00 °C (68.00–122.00 °F) is 422 `temperature_out_of_range`, before
the questions and before the database.

**The order of checks,** rules before state, as in onboarding: the date in
the path (`fam.ParseDate`, `fam.CheckDate`; a bad one is a 422 about
`date`, on `GET` too), the body, each field, the 20–50 rule, the questions,
and only then the database, where `not_onboarded` is found. The rules are
one function of the request and the clock (`checkDay`), with no database in
it, like `checkOnboarding`.

| Status | New codes |
|---|---|
| 409 | `not_onboarded`, `no_temperature`, `unusual_temperature` |
| 422 | `temperature_out_of_range`, `invalid_value` (an enum, a tag, an amount, a unit or a `confirmed` name the rules don't have), `too_long` |

**Two limits on text,** new rules that `fam-rules.md` §9 gains with the
code: notes up to 2,000 characters, the secretion description up to 200.
Rejected: the body cap alone, which would answer a long note with a 413 and
no field to point at.

### As built in Slice 4 (15–16 November 2026, PRs #55 and #58)

Everything above was built as decided, with `DELETE` as planned:

```
GET    /api/days/{date}         →  200 {"date", "fixed_time", "entry": {…} or null}
PUT    /api/days/{date}         ←  {"entry": {…}, "confirmed": [...]}  →  200, GET's body
DELETE /api/days/{date}/entry   →  204, no body, also when there was no entry
```

| Piece | File | What it does |
|---|---|---|
| The three handlers | `internal/api/day.go` | `handleGetDay`, `handlePutDay`, `handleDeleteEntry`: who, which day, the rules, one transaction |
| The rules | `day.go`, `checkDay` | Every rule in order, a function of the request alone: no clock, no database |
| The date in the path | `internal/api/refusal.go` | `acceptedDate`, taken out of onboarding and used by both. Onboarding's 31 refusal tests passed unchanged |
| Onboarded or not | `day.go`, `onboardedUser` | The 409 `not_onboarded` for all three, which `readDayAccount` (the account and its measurement times) builds on |
| Five optional enums | `day.go`, `optionalEnum[E]`, `textOf[E]` | Generic functions: one each, not five copies |

**Details settled while building:**
- **`PUT`'s body is capped at 32 KiB** (`dayMaxBytes`): the largest valid
  body, both texts at their limits in the longest JSON escape, is 26,736
  bytes. A test sends it through the router.
- **`DELETE` reads no body,** so nothing in one can widen what is deleted.
  `DELETE /api/days/{date}` itself is the router's 405: the day stays,
  because from Slice 5 it can be a cycle start.
- **A refusal comes before a question,** by the order of checks, so she is
  never asked about an entry that couldn't be saved.

**Tests.** 91 refusals and questions on `PUT`, each with its status, code
and field, against a store that fails the test if reached (29 with 400, 49
with 422, 12 with 409, 1 with 415); 9 dates in the path, on `GET` and
`PUT`; against the database as `madam_app`, every field saved and read
back, both questions storing nothing until "yes", and AC-16 (I1, I2, and
A's delete leaving B's entry). The smoke test gained six checks.

**Measured with a real token** (the browser checks' real pass, §8): AC-13
and AC-14 asked by the server, nothing stored until "yes"; AC-4 through the
date box; AC-17 refused even when "confirmed"; an unknown field 400; every
extra field saved and read back; a delete through the screen, leaving the
other day's entry.

### Decided in the Slice 5 plan (28 November 2026): cycles on the day endpoints

Decisions only; "as built" follows. The addresses stay; the bodies grow.

**`GET /api/days/{date}` gains `cycle`,** everything the screen says about
cycles, worked out in Go (§1.3):

```json
{
  "date": "2026-11-08",
  "fixed_time": "07:00",
  "entry": null,
  "cycle": {
    "day": {"kind": "in_cycle", "number": 4, "day": 8},
    "is_start": false,
    "start_number": 5,
    "suggest_if_bleeding": true
  }
}
```

- `day` is where the date falls (`fam.Cycles.DayOf`): `"in_cycle"` with
  `number` and `day`, or `"unknown"` (shown "?", `fam-rules.md` §5.2), or
  `"outside"` (blank, §5.3), both without numbers. It is worked out from the
  stored facts as they are, so a new day before her first entry is
  `"outside"` until it is saved.
- `is_start`: the date is a cycle start.
- `start_number`: the number a cycle starting on this date has, or would
  have (`fam-rules.md` §5.1).
- `suggest_if_bleeding`: whether saving this date with `bleeding` would
  suggest a new cycle (`fam.SuggestCycleStart`, §6.1). False on a start.
- To build it, GET reads the cycle starts, `users.cycle_start_unknown`, her
  first entry's date and her most recent entry before this date, whatever
  its date. That last one is passed to `fam` alone: only it matters. The
  answer is built in one place, so `PUT` answers with it too, read after
  its writes.

**`PUT /api/days/{date}` saves the entry, the cycle start, or both,** in one
transaction:

```
{"entry": { the thirteen fields }, "cycle_start": true, "confirmed": [...]}
```

| Option | For | Against |
|---|---|---|
| **One `PUT`, `entry` and `cycle_start` each optional** (Pe'er) | One transaction for both writes. A start can be added or removed on a day with no entry (onboarding's start date, or a day whose entry was deleted) | A body may hold either or both |
| `entry` stays required | Smaller change | Removing a wrong onboarding start, or marking a forgotten day 1, would create an entry she may not want |
| A separate `/api/days/{date}/cycle-start` | Each body has one shape | Two ways to write one row, and a day's two writes no longer share a transaction |

- **At least one of the two.** A body with neither is a 400 that names
  `entry`. An `entry` that is `null` counts as left out: deleting it is
  `DELETE …/entry`.
- **`cycle_start` left out leaves the start as it was.** `true` makes the
  date a start, and is not an error if it already is. `false` removes it,
  and is not an error if it wasn't one. So the page deployed before this
  change, which never sends the field, changes no start.
- **Without an entry, nothing is asked**: the questions are about an entry.
- **The order inside the transaction:** the account (`not_onboarded`), the
  question that needs stored data, the entry, the start, and the answer.
  A 409 comes before either write, so a question stores nothing in either
  table.

**"Did bleeding stop?" is the third question: `bleeding_stopped`,** on the
field `bleeding`. It is asked when the entry's bleeding is `none` or
`spotting` and her most recent earlier entry, whatever its date, is
`bleeding` (`fam.AskBleedingStopped`). It is the only question that needs
the database, so it is asked after `checkDay`'s two. A save can now meet
two questions, one after the other (34.20 °C, then this). The answers
gather in `confirmed`, and a name that doesn't apply is still ignored,
which is what lets an answer stay right when the stored data moves between
the question and the answer.

| Status | New codes |
|---|---|
| 409 | `bleeding_stopped` |
| 400 | `bad_request` on `entry`, now meaning "neither `entry` nor `cycle_start`" |
| 422 | `invalid_value` on `confirmed` keeps its meaning, with one more known name |

**No migration** (`data-model.md` §4.3). Four new queries, each filtered by
`user_id`: `GetMostRecentEarlierEntry`, `GetFirstEntryDate`,
`EnsureCycleStart` (`ON CONFLICT DO NOTHING`) and `DeleteCycleStart`.

### As built in Slice 5 (28 November – 1 December 2026, PRs #67–#69 and #72)

Everything above was built as decided:

```
GET  /api/days/{date}  →  200 {"date", "fixed_time", "entry": {…} or null, "cycle": {…}}
PUT  /api/days/{date}  ←  {"entry"?: {…}, "cycle_start"?: true|false, "confirmed": [...]}  →  200, GET's body
```

| Piece | File | What it does |
|---|---|---|
| `start_number` | `internal/fam/cycles.go`, `Cycles.StartNumber` | The starts before a date, plus 1 (`fam-rules.md` §5.1) |
| The four queries | `internal/db/queries/entries.sql`, `cycle_starts.sql` | The two lookbacks; the switch's two writes. "No row" is `pgx.ErrNoRows`, never a `NULL` |
| The cycle answer | `internal/api/day_cycle.go`: `readCycle`, `cycleFor`, `cycleDayFor` | `readCycle` reads the stored facts; `cycleFor` asks `fam`, with no database, so the vectors run through it directly |
| One lookback | `day_cycle.go`, `readEarlier` | The suggestion and "Did bleeding stop?" both read it, so `fam-rules.md` §6.3's "the same lookback" holds by construction |
| The question | `day_cycle.go`, `asksBleedingStopped` | `fam.AskBleedingStopped`, about what is stored before the writes |
| The start | `day_cycle.go`, `writeCycleStart` | Left out does nothing; `true` and `false` are idempotent |
| The body's rules | `day.go`, `checkDay` and `checkEntry` | `checkEntry` is Slice 4's field rules, moved unchanged; `checkDay` is about the whole body (neither field, the known names, the two stateless questions) |
| The stored entry | `day.go`, `answerWithStored` | GET's read, shared with a `PUT` of the start alone |

**Details settled while building:**
- **`PUT` answered with `cycle` from PR 4,** not from PR 7: its contract is
  "GET's body". It is read **after** the write. On an "I don't know"
  account the first entry saved is where the unknown-start cycle begins,
  so an answer read before the write would say `outside` while the next GET
  says `unknown` (a mutation showed it).
- **A body holding only `confirmed`, or `null`s,** counts as neither field:
  400 on `entry`. An unknown name beside a start alone is still a 422.
- **A `user_id` filter matters even under Row Level Security.** A
  `DeleteCycleStart` without its filter, called by A with B's id, can't
  reach B's row, but it deletes **A's own** start on that date. The first
  test looked only at B's rows and passed with the filter removed; it now
  also checks that A's start survives.
- **Both writes or neither** rests on `InUserTx`: `TestInUserTxRollsBack`
  writes two rows, then fails (by `fn`'s own error, and by a `CHECK`), and
  finds neither. That is also why asking the question *after* the writes
  would behave the same; the code asks first anyway, as decided.

**Tests,** as `madam_app` where a database is needed: `TestCycleFor` (no
database: C2, C4, C8, C9, C11, C12, C14, C15 and S1, S3–S5, as exact JSON);
`TestDayCycle` (6: three days around onboarding's start, AC-5, AC-6,
AC-16); `TestDaySavesACycleStart` (8,
AC-8 among them: starts 1 Mar, 29 Mar, 1 May, and 20 Apr marked turns 25 Apr
from cycle 2, day 28 into cycle 3, day 6); `TestDayBleedingStopped` (11:
B1–B6, AC-7, two questions in a row); `TestDayCycleStartIsolation` (4,
AC-16); `TestPutDayRefuses` now 101 cases; the queries' own behaviour and
isolation tests, and the rollback test.

**Measured** in the browser checks' real pass, against the local image and
database (§8): GET's median over ten calls was **8.6–11.9 ms** in three
runs.
Production, through Supabase's pooler, is not measured.

### Decided in the Slice 6 plan (3 December 2026): a range of days

Built as decided in Slice 6 ("As built" below). The graph needs every day
of a window at once, and `GET /api/days/{date}` answers one day with six queries, so it
must never be called once per day.

**The address: `GET /api/days?from=2026-10-26&to=2026-11-08`.**

| Option | For | Against |
|---|---|---|
| **`GET /api/days?from&to`** | The collection of the resource `/api/days/{date}` already names. The bot can read a range through it too | One more path shape under `/days` |
| `GET /api/graph?from&to` | Honest that one screen uses it | It names a screen, not data |
| `GET /api/entries?from&to` | Names the table | A day without an entry still has a cycle day, as Slice 4 found for one day |

- **`from` and `to` are inclusive and both required.** A missing one is a
  400 `bad_request` that names it. An unknown parameter, or one given
  twice, is a 400 too: the query string's `DisallowUnknownFields`.
- **Each date goes through `acceptedDate`** (the floor, `fam.CheckDate`),
  as a day's date does, with `from` or `to` as the field.
- **Then the range:** `fam.CheckRange`, at most 90 days and never reversed
  (`fam-rules.md` §9.1, vectors R1–R8). Refused as 422 `range_reversed`
  or `range_too_long`, about `to`.
- **The server doesn't clamp to her first entry.** That is a rule about
  what the page offers (`design-brief.md` §6.1). A window before it answers
  days with no entries, which is true.
- **An account that hasn't onboarded gets 409 `not_onboarded`,** as the
  day endpoints do.

**It answers every calendar day of the range,** in date order, not only
days with entries. A day without an entry still has a cycle day for the
row under the plot, and only Go works that out (§1.3). Rejected: entries
only, with the page filling in the calendar and the cycle days.

```json
{
  "from": "2026-10-26",
  "to": "2026-11-08",
  "unit": "celsius",
  "first_entry": "2026-07-01",
  "days": [
    {
      "date": "2026-11-05",
      "fixed_time": "07:00",
      "cycle": {"kind": "in_cycle", "number": 4, "day": 5},
      "is_start": false,
      "entry": {
        "reading": {
          "raw": 3662,
          "value": 3655,
          "measured_at": "07:45",
          "adjusted": true,
          "timing": "late",
          "minutes_off": 45
        },
        "disturbed": false,
        "disturbances": [],
        "bleeding": "none",
        "secretion_category": "milky",
        "notes": null
      }
    }
  ]
}
```

- **`unit` once, every temperature in it,** in hundredths, as the day
  endpoints answer.
- **`first_entry`** is the date of her earliest entry, or `null`: what the
  page's ‹ stops at.
- **Per day:** `fixed_time` (`Schedule.FixedTime`), `cycle` (the same
  `kind`, `number`, `day` as GET's `cycle.day`, so Slice 7's axis reads the
  same JSON) and `is_start`. The cycle starts in the range are the days
  with `is_start`; there is no second list.
- **`entry` is `null` on a day without one,** and `reading` is `null` on an
  entry without a temperature: AC-13's gap.
- **`value` is the plotted number:** adjusted when the reading counts as
  adjusted, raw otherwise. `raw` is what she typed. Both come from
  `fam.Adjust` with the fixed time of that date, in her unit
  (`Adjusted.Celsius` or `.Fahrenheit`). The page draws them and computes
  neither, so there is still no third copy of the formula (§1.3).
- **`adjusted` is `fam-rules.md` §3.4** (AC-3). `timing` is `"early"` or
  `"late"`, and `minutes_off` the minutes between measured and fixed
  ("45 min late"); both are `null` when the reading doesn't count as
  adjusted, because the design shows no flag then.
- **`disturbed` is sent,** though it is only "the entry has a reading and
  its list isn't empty" (`fam-rules.md` §7): the page doesn't hold the
  definition. A tag on a day without a temperature is a gap, not a ring
  (E18), so `disturbed` is false there and the tags still come in
  `disturbances` for the popup.
- **Only what the graph and the popup show.** Sensation, amount,
  description, cervix, symptoms and intercourse stay on the day screen,
  which reads `GET /api/days/{date}`.

**Built once per range, never per day.** One `InUserTx` with five queries
whatever the length: `GetUser`, `ListMeasurementTimePeriods`,
`ListCycleStarts`, `GetFirstEntryDate` and a new `ListEntriesInRange` (the
columns above, `user_id` and `entry_date BETWEEN`, served by the primary
key). Then Go builds `fam.NewCycles` and the schedule once and walks the
dates. `readCycle` gives up its first half as `readCycleFacts`, which both
use. The range never calls `readEarlier`: the graph shows bleeding and
asks nothing, so the one lookback stays one (`fam-rules.md` §6.3).

**No migration.** `madam_app` already holds `SELECT` on `entries`, so there
is no production round.

| Status | New codes |
|---|---|
| 400 | `bad_request` on `from` or `to`: missing, unknown or repeated parameter |
| 422 | `range_reversed`, `range_too_long` on `to`; `invalid_date`, `date_in_future`, `date_too_early` on either |

### As built in Slice 6 (3–4 December 2026, PRs #79–#81)

Everything above was built as decided:

```
GET  /api/days?from=YYYY-MM-DD&to=YYYY-MM-DD  →  200 {"from", "to", "unit", "first_entry", "days": [...]}
```

| Piece | File | What it does |
|---|---|---|
| The range rule | `internal/fam/today.go`, `CheckRange` | At most `MaxRangeDays` (90), never reversed; R1–R8 (`fam-rules.md` §12.9) |
| The query | `internal/db/queries/entries.sql`, `ListEntriesInRange` | Only the columns the graph and popup show; `BETWEEN` both ends; `EXPLAIN` as `madam_app` shows `Index Scan using entries_pkey` and no `Sort` |
| The query string | `internal/api/days.go`, `rangeOf` | Only `from` and `to`, each exactly once, each through `acceptedDate`, then `fam.CheckRange`. A refused range never reaches the database |
| The answer | `days.go`, `rangeFor` | No database: `fam.NewCycles` and the schedule once, then a walk over the dates. Rows are looked up by date, so nothing depends on their order |
| Shared reads | `day_cycle.go`, `readCycleFacts`; `day.go`, `readAccountSettings` | Moved out of `readCycle` and `readDayAccount` unchanged, so one day and a range read the same facts. The range never calls `readEarlier` |

**Details settled while building:**
- **`disturbed` is false on a day without a reading,** though the tags
  still come in `disturbances` (`fam-rules.md` §7, E18). The plan's
  sentence said "the list isn't empty"; §7, the source of truth, says a
  tag without a temperature is a gap, and #81 corrected the sentence.
- **An on-time reading plots its raw value, in °F too.** 36.62 at 07:02
  against 07:00 is on time (`fam-rules.md` §3.4), yet in °F its adjusted
  value rounds to 97.91 against a raw 97.92. `adjusted` is `fam`'s answer,
  the same in either unit, so 97.92 is plotted (`readingFor`). Found by
  searching: 1,300 such readings between 36.00 and 36.99.
- **An unknown parameter's name isn't echoed** in `field`: it is text from
  the address.

**Tests,** as `madam_app` where a database is needed: `TestEntriesInRange`
and `TestEntriesInRangeAreIsolated` (the query: both ends, order, a gap's
`NULL`s and empty list; A naming B gets nothing, and not A's own rows);
`TestRangeRefuses` (18 cases against a store that fails if reached), no
token, a database error, no `RequireUser`; `TestRangeFor` (no database:
the whole answer for 7 days, AC-3's 36.50 at 07:01, late and early, E13,
E15, E18, a fixed time changing inside the range, °F; expected numbers
worked out in Python from §3.3's formula, not by running Go);
`TestRangeSaveAndRead` (days saved through `PUT` read back exactly; **a
pgx tracer counts the queries**, `SetUserID` and the five, at 1, 7 and 90
days; B's days on the same dates leave A's answer byte for byte
unchanged); `TestRangeNeedsAnOnboardedAccount`.

**Measured** in `graph-real.mjs`, against `make docker-run` and the local
database (§8): a 90-day `GET /api/days` took a median of **4.4–7.5 ms**
over five runs of ten reads, less than one day's `GET`, which also runs
`readEarlier`. Production, through Supabase's pooler, is not measured.

### Decided in the Slice 7 plan (12 December 2026): the list of cycles

Cycle view must know where every cycle begins and ends before it can ask for
its days. The range answer marks starts only inside its own window.

| Option | For | Against |
|---|---|---|
| **`GET /api/cycles`** | Slice 8's cycle list needs the same answer, and its statistics join it as one more field | Opening Cycle view takes two requests, one after the other |
| A field on `GET /api/days` | No new endpoint; the facts are already read there | The page needs the list to know which range to ask for |
| `GET /api/days?cycle=2026-10-04` | One request | The server would need her "today" (`fam-rules.md` §9.1) and the 90-day parts, and Slice 8 still needs a list |

```json
{
  "before": {"kind": "unknown", "from": "2026-07-01", "to": "2026-08-07"},
  "cycles": [
    {"number": 1, "start": "2026-08-08", "end": "2026-09-04", "length": 28},
    {"number": 4, "start": "2026-11-01", "end": null, "length": null}
  ]
}
```

- **`cycles`** is every cycle with a known start, oldest first
  (`fam.Cycles.All`). `end` is the day before the next start. The current
  cycle has neither `end` nor `length` (`fam-rules.md` §5.1). It is `[]`
  with no starts, never `null`.
- **`before`** is the days before the first start (`fam-rules.md` §5.4), or
  `null`. `kind` is `"unknown"` or `"outside"`, the same words as a day's
  `cycle.kind`, and `to` is `null` when no start ends it.
- **The server never says "today".** An open end is `null`, and the page
  fills in the device's date, as for the range.
- **No parameters.** The whole list is about 13 rows a year.
- **Three queries, none of them new:** `GetUser`, `ListCycleStarts` and
  `GetFirstEntryDate`. So no migration and no production round.
- **409 `not_onboarded`** as on the day endpoints.
- **AC-16:** B's starts and entries leave A's answer byte for byte
  unchanged, as `madam_app`.

*As built (PRs #98 and #99):* as decided. `internal/api/cycles.go` builds the
answer in `cyclesFor`, without a database. The three queries run inside one
`InUserTx`, counted by a pgx tracer. The local median is 7.1 ms over ten
reads (6.0–12.9 ms), the built image and the local database.

---

### Decided in the Slice 8 plan (13 December 2026): the statistics

The statistics join `GET /api/cycles` as one more field, `stats`, as the
Slice 7 plan foresaw. They are `fam.Cycles.Stats` (`fam-rules.md` §8, A1–A9).

```json
"stats": {"count": 3, "average_tenths": 283, "shortest": 27, "longest": 30, "latest": 27}
```

| The average as | For | Against |
|---|---|---|
| **Whole tenths, `average_tenths`** | Rounded once, half-up, in `fam`; named like a temperature's `hundredths` | The page places the decimal point |
| A number, `28.3` | Reads as it shows | A float the page might round again, its own way |
| Nothing: the page averages the lengths | No new field | The arithmetic twice, as the adjustment is (§3 of `fam-rules.md`), without that one's reason |

- **`stats` is `null` with no completed cycle,** never zeros: a shortest
  cycle of 0 days would be a false number. The page shows "Not enough data
  yet" for `null`.
- **`count` is N** in "based on N completed cycles". Lengths are whole days.
- **The same three queries,** so no migration and no production round. The
  page that is live ignores a field it doesn't know, so this deploys alone.
- **AC-8 at the endpoint** is A9: an earlier start changes all of `stats`.
- **AC-16:** the existing test already has B's starts between A's; with A
  holding a completed cycle, B's rows leaking would change A's `stats`, and
  the answer is compared byte for byte.

*As built (PR #109):* as decided. Five deliberate breakages, each compiled
first, all caught; "latest sent as shortest" only after a case was added
whose latest cycle isn't its shortest (30, 27, 28). The same three queries:
a local median of 3.0 ms and 6.3 ms in two runs of ten reads, the built
image and the local database (7.1 ms in Slice 7, on another day).

### Decided in the Slice 9 plan (13 December 2026): settings and account

Units, the measurement-time history and its changes, and account deletion.
Four new routes and one new field, all inside the `/api` subrouter behind
`RequireUser`. The user is never in a path or a body: it comes from the
token.

| Route | Body | Answer |
|---|---|---|
| `PATCH /api/me` | `{"temperature_unit": "fahrenheit"}` | 200, the `me` of `GET /api/me` |
| `DELETE /api/me` | none | 204; 502 `identity_not_deleted` (§4) |
| `GET /api/measurement-times` | none | 200, `{"periods": [...]}` |
| `POST /api/measurement-times` | `{"last_date": "2026-03-31", "time": "06:30"}` | 201, the periods |
| `DELETE /api/measurement-times/{from}` | none | 200, the periods |

**The unit is a `PATCH` of `/api/me`.** The unit is a column of `users`, and
`GET /api/me` already answers it. The body must hold `temperature_unit` and
nothing else (an unknown field is `bad_request`, as everywhere). A value
other than `celsius` or `fahrenheit` is 422 `invalid_value`. Rejected:
`PUT /api/me/unit` (a path for one column), and an `/api/settings`
resource, which would be a second name for the same row
(`data-model.md` §8.6).

**`GET /api/days/{date}` gains `unit`,** the account's, at the top level
beside `fixed_time`. A day without a reading otherwise doesn't tell the
page which unit to put beside the temperature box. The live page ignores
a field it doesn't know, so this deploys alone. Nothing else changes: every
reading already comes in the account's unit, converted by `fam` from the
stored thousandths (`fam-rules.md` §3.5), and a temperature sent with
`"unit": "fahrenheit"` is already accepted.

**The periods,** oldest first, with each one's end worked out by the server
(`fam-rules.md` §4, H1–H2), so the page does no date arithmetic:

```json
{"periods": [
  {"from": null, "to": "2026-03-31", "time": "07:00"},
  {"from": "2026-04-01", "to": null, "time": "06:30"}
]}
```

`from` is null for onboarding's `-infinity` row; `to` is null for the
latest. A change and an undo answer the same list, so the screen redraws
from the answer without a second request.

**A change** is `fam-rules.md` §4's checks, in that order:

| Refusal | Status | `code` | `field` |
|---|---|---|---|
| Not `YYYY-MM-DD`, or no such date | 422 | `invalid_date` | `last_date` |
| Before 1 January 2000 | 422 | `date_too_early` | `last_date` |
| After `latest_today` | 422 | `date_in_future` | `last_date` |
| Not `HH:MM` | 422 | `invalid_time` | `time` |
| Before the current period's start | 409 | `before_current_period` | `last_date` |
| The time already in effect | 409 | `same_time` | `time` |
| Not onboarded (no `-infinity` row yet) | 409 | `not_onboarded` | — |

422 for what is wrong with the value whatever the account holds, 409 for
what the account's rows refuse (§3's table). The page checks every one of
them first (`design-brief.md` §6.5); these are the backstop.

**One transaction, with a lock.** "Read the current period, then insert"
could let two changes at once both pass the check against the same current
period, and the later-dated one would then be followed by an earlier one.
So the handler first runs `LockUser` (`SELECT id FROM users WHERE id = $1
FOR UPDATE`): the second request waits for the first to commit, then reads
its row. It is the same lock onboarding's `UPDATE … WHERE onboarded_at IS
NULL` takes. `FOR UPDATE` needs the `UPDATE` privilege, which `madam_app`
has on `users`. Rejected: one `INSERT … SELECT … WHERE NOT EXISTS`, which
under `READ COMMITTED` races the same way; `SERIALIZABLE` for this one
transaction (retries to write and test, for a race one person can only
cause with two phones).

**An undo** names the change by its start, `DELETE
/api/measurement-times/2026-04-01`, under the same lock:

| Refusal | Status | `code` |
|---|---|---|
| Not a date | 422 | `invalid_date` |
| No change starts then | 404 | `not_found` |
| A later change exists | 409 | `not_latest` |

Rejected: `DELETE /api/measurement-times/latest`. Sent twice (a double tap,
a retry after a timeout), it removes two changes; with the date, the second
finds nothing. The query itself also refuses to remove a row with a later
one, or the `-infinity` row (`data-model.md` §4.4), and it needs migration
`00005`'s `DELETE` grant. That migration is its own PR, then
`make migrate-prod`, then the endpoint (§6).

**New queries,** each filtered by `user_id` (or `id` on `users`), each
through `InUserTx`: `SetTemperatureUnit`, `LockUser`, `AddMeasurementTime`,
`DeleteLatestMeasurementTime` (`:execrows`), and `DeleteUser`, which exists
since Slice 3 for the cascade test. `EnsureUser` becomes `:execrows`, so
the handler knows when it inserted (§4).

**AC-16 for each,** through the API and as `madam_app`, looking at the
caller's own rows too (CLAUDE.md, the Slice 5 lesson):
- A's unit, change and undo leave B's `users` row and periods byte for
  byte; A's undo with the date of B's only change is A's `not_found`, and
  A's own rows are unchanged.
- A's deletion leaves B's rows in every table, and B's identity.
- As `madam_app` with B's id set, each new query reaches none of A's rows.

*As built (PRs #120 and #121):* as decided.
- **The routes** answer as the tables above say.
  `TestMeasurementTimeChangesWaitForEachOther` holds `LockUser` in one
  transaction and shows that a second change waits, then is refused
  against the first one's row. Nine mutations, each compiling and each
  failing a named test: the query's `user_id` filter, its "no later row"
  and `-infinity` clauses, the lock, each error's mapping, the 201, the
  date check. Two can't be shown as `madam_app` and stay as fences: the
  subquery's own `user_id` filter (RLS already hides B's rows from it),
  and the `removed != 1` guard (reachable only if `fam` and the query
  disagree).
- **`PATCH /api/me`** answers 400 for an unknown field, another user's id
  included, and 409 `not_onboarded` without creating a row. AC-28 at the
  API: 97.91 °F comes back as 9791 °F and is stored as 36617; back in °C
  it reads 3662. Five mutations, each failing a named test. The day's
  answers gained `unit`, so the full `make browser-check` ran.
- **Production's front end differs from the image:** after #124 the smoke
  test, run against production, failed on `GET /api/measurement-times`
  with curl error 92: Cloud Run's front end resets an HTTP/2 GET that
  carries a body, and the loop sent `--data` with every method. Locally
  and in CI there is no front end, so it passed there. Only POST sends a
  body now (#125).
- **Not measured:** the new routes' timings, locally or on production.
  Each is one transaction of two to four short queries.

## 4. Auth: Supabase Auth

### The pattern (identical whichever provider is used)

The identity service handles sign-up, password checks, verification email and
password reset, and issues a **token**. The frontend attaches that token to every
request. A chi middleware verifies the token's signature and reads the user ID.
Every database query filters by that user ID, and RLS policies enforce the same
rule inside the database.

**The auth system holds identity only** (email, password hash). All health data
lives in our own database, never in the provider's.

### Why Supabase

- **The invite code fits.** Supabase has a "before user created" hook that runs
  before the account exists and denies sign-up if it returns an error. The hook can
  be an HTTP endpoint, so it can call our Go API, which checks the shared invite
  code held in server config — exactly `spec-v1.md` §2.
  *Verified in the invite-code spike (11 November 2026):* the typed code
  reaches the hook as `user.user_metadata.invite_code`, sent as sign-up
  metadata, and a refusal stops the sign-up. See "As built in the invite-code
  spike" below.
- **EU data region** available, which should help the later GDPR check.
- Email verification and password reset are built in.
- **Low lock-in:** the auth server is open source and self-hostable later. It is
  written in Go.
- Bundles with the PostgreSQL database (section 5), so one vendor and one region.

Known limits: free-tier email sending is rate-limited, so a real email service will
likely be needed before public use.

### As built in the invite-code spike (11 November 2026)

Branch `spike/invite-hook`, pushed and never merged. The hook was pointed at
a Go handler on the laptop through a Cloudflare quick tunnel (no account; the
URL dies with the process), on **madam-dev only**. Sign-ups were sent with
`curl` exactly as supabase-js sends them. Its source puts `signUp`'s
`options.data` in the body as `data`. `signInWithOtp` sends the same `data`,
plus `create_user` (`shouldCreateUser`, default `true`).

**The answer: yes.** The typed code arrives as
**`user.user_metadata.invite_code`**, and a refusal from the hook stops the
sign-up. The request was a real Supabase request, signed and verified against
the dashboard's secret. No refused attempt left a row in `auth.users`.

**Measured:**

| # | What was tried | What happened |
|---|---|---|
| M1 | Sign-up, wrong code | Refused. The client's status depends on how the hook refuses (next table) |
| M2 | Sign-up, no `data` | The hook saw `"user_metadata": {}`. Refused |
| M3 | Sign-up, right code | Created. The hook saw the code at `user.user_metadata.invite_code` |
| M4 | A request to the hook with no signature, or a forged one | 401 from our handler, before the code is looked at |
| M5 | The created account | The code **persists**: in `auth.users.raw_user_meta_data`, and in **every access token's** `user_metadata` claim. Tokens are signed **`ES256` with a `kid`** (asymmetric keys) |
| M6 | `/otp` with `create_user: true`, no code | **The hook fires** and refuses. Magic-link sign-in is not a way around the code |
| M7 | Anonymous sign-up | Refused by the setting (422 `anonymous_provider_disabled`), before the hook |
| M8 | Dashboard → Users → Add user | **Created without calling the hook.** Admin creation bypasses the code |
| M9 | The hook's address answers 502 (server down) or 530 (tunnel gone) | **Fails closed:** 500 `Unexpected status code returned from hook: 5xx`, no user. Not measured: a host that answers nothing at all (Supabase documents a timeout as an error) |

**How a refusal must be sent.** Supabase's two pages disagreed. Measured:

| The hook answers | The client sees |
|---|---|
| HTTP **200**, `{"error":{"http_code":400,"message":"Invalid invite code."}}` | **400**, `"msg":"Invalid invite code."` |
| HTTP **400**, the same body | **500**, `"Invalid payload sent to hook"`. Our message is lost |

So the hook always answers **200**. It sends `{}` to allow, or the error
object to refuse. `error.http_code` and `error.message` become the client's
status and message. A non-2xx means "the hook failed", never "refused".
`Content-Type: application/json` is required.

**The signature: Standard Webhooks.**
- Supabase sends the headers `webhook-id`, `webhook-timestamp` (Unix
  seconds) and `webhook-signature`. The last is a space-separated list of
  `v1,<base64>`.
- The signature is HMAC-SHA256 over `id.timestamp.body`.
- The dashboard's secret looks like `v1,whsec_<base64>`. The key is the
  decoded base64 after the prefixes.
- The spike checked it with the standard library only (`crypto/hmac`,
  `crypto/subtle`), with a 5-minute timestamp tolerance (the spec names no
  number).
- The spec has no official test vector, so the unit test uses one computed
  by OpenSSL. That way Go's arithmetic is checked against an independent
  implementation, not against itself.

**Other things measured:**
- The payload's `user.id` is already the id the account gets.
- `metadata.ip_address` is the signer-up's IP. Treat it as personal data:
  don't log it.
- The handler took microseconds. A whole sign-up took 0.3–0.6 s through the
  tunnel. A cold Cloud Run instance (about 1 s, §7) fits the hook's 5 s
  budget. Slice 2 measures that for real.

**Decision: an HTTP hook calling our Go API,** as planned. Rejected:

| Option | Why not |
|---|---|
| A Postgres-function hook | No network hop and no signing secret. But the code would live in a table and be rotated by an `UPDATE` on production, outside Git. The function needs grants to `supabase_auth_admin`, a role the local container doesn't have: the same drift `data-model.md` §8.1 avoided. And the check would be PL/pgSQL with no Go tests |
| The `standardwebhooks` Go library | A dependency for about 40 lines of standard library |
| A Supabase Edge Function | A third runtime (Deno) |

**What Slice 2 inherits:**
- **Two new secrets in Secret Manager** (§7), each pinned in the Makefile:
  - `madam-invite-code` (the shared code, `spec-v1.md` §2);
  - `madam-auth-hook-secret` (the hook's signing secret).

  `madam-run` gets `secretAccessor` on each one, bound on the secret as for
  `madam-database-url`. Pe'er adds the values in his own terminal. Rotating
  the code is a new version plus a pin-move PR.
- **The hook endpoint** lives in the `/api` subrouter, public, and signature
  first. It answers 200 for allow and for refuse, and never logs the IP or
  the code.
- **The code stays in every token.** `user_metadata` is editable by its own
  user (`updateUser`), so it is never evidence of anything. Whether to clear
  it after sign-up is Slice 2's decision.
- **JWT verification** works against the project's JWKS (ES256, by `kid`),
  not a shared secret. Which code does that is a dependency decision.
- **Only the email provider is on, and anonymous sign-ins are off.** Admin
  creation skips the hook, so the dashboard's "Add user" and "Invite user"
  are the operator's way around the code. That is by design.

**Dashboard settings** (Authentication is configured in the dashboard, not by
migration). Recorded so production can be set up the same way:

| Where | Setting | madam-dev during the spike | Production (Slice 2) |
|---|---|---|---|
| Authentication → Sign In / Providers | Allow new users to sign up | On | On (the hook is the gate) |
| ″ | Confirm email | On | On (`spec-v1.md` §2) |
| ″ | Allow anonymous sign-ins | Off | Off |
| ″ | Providers | Email only | Email only |
| Authentication → Hooks | Before User Created, HTTPS | The tunnel URL + `/api/hooks/before-user-created`; generated secret into `.env`. **Deleted after the spike** | The Cloud Run URL + the same path; generated secret into `madam-auth-hook-secret` |
| Project Settings → API Keys | Publishable key | Read, never the secret key | Read, for the frontend |
| Authentication → Emails → SMTP Settings | Custom SMTP | Off (the built-in sender, team members only) | **On:** Gmail SMTP, a dedicated account's app password, sender name "Madam" (13 November 2026) |
| Authentication → Emails → Templates | Confirm signup, Reset password | Supabase's defaults | The subjects and bodies in `deploy/email/` (`README.md` there says how) |
| Authentication → URL Configuration | Site URL, redirect allow-list | `http://localhost:5173`, plus `/reset-password` | The Cloud Run URL, plus `/reset-password` |

While the hook points at a dead address, every sign-up fails (M9). Delete or
fix it; never leave it dangling.

### Decided in the Slice 2 plan (12 November 2026)

Decisions only; nothing here is built yet. "As built" follows when it is.
Facts marked *docs* come from Supabase's documentation and are not yet
measured by us.

| Question | Choice | Why | Rejected |
|---|---|---|---|
| Verifying tokens in Go | `github.com/golang-jwt/jwt/v5` for parsing and claims, plus our own JWKS cache (about 60 lines) | Token parsing and the algorithm allow-list are where homemade bugs live. The library has no dependencies of its own (*to verify when added*) | Standard library only (we'd write the parser); `lestrrat-go/jwx` or `MicahParks/keyfunc` (several transitive dependencies for the fetching) |
| The keys | Fetched on the first authenticated request, kept in memory, refreshed after 10 minutes; an unknown `kid` causes one refetch, at most once a minute; a failed refresh keeps the cached keys | The server starts without Supabase, as the database pool does. *Docs:* the JWKS is at `<project-url>/auth/v1/.well-known/jwks.json`, cached 10 minutes at Supabase's edge | Fetching at startup |
| What a token must pass | `alg` exactly `ES256`; a known `kid`; `iss` = `<project-url>/auth/v1`; `aud` = `authenticated`; `exp` present, 30 s leeway; `sub` a UUID; `role` = `authenticated`; not anonymous. `user_metadata` is never read | A fixed algorithm closes `alg: none` and HS256-with-the-public-key | Trusting the token's own `alg` |
| Keys unavailable | 503, not 401 | "We can't check" is not "you're not allowed" | |
| The hook in production | The spike's handler, with: a refusal always HTTP 200; logs carry `allowed`, `webhook-id` and the duration, never the code, email, payload or IP; the route always mounted; both secrets **required at startup**, with throwaway local defaults in the Makefile | One code path. A missing secret stops the revision from starting, and the old one keeps serving | Mounting the route only when the secrets are set (a missing secret would look like a 404) |
| Our `users` row | Created by the first authenticated `GET /api/me`: `INSERT … ON CONFLICT (id) DO NOTHING`, then the read, in one `InUserTx` | Idempotent; the policy's `WITH CHECK` already allows only the caller's id. **No migration in Slice 2** | In the hook (it runs before the account exists and before the email is confirmed); at onboarding (every handler would need a "no row yet" case) |
| The code left in `user_metadata` | The page clears it once: `updateUser({data: {invite_code: null}})`, best effort | The code then lives only in Secret Manager | Accepting it (a leaked token would leak the shared code); clearing it server-side (needs an admin key) |
| The browser's client | `@supabase/auth-js`, the auth part of supabase-js. Exact version and gzipped size recorded when installed | Session storage, refresh, tabs and recovery links are solved there | Hand-written `fetch`; the Go server proxying Auth (cookies and CSRF, and every sign-up from Cloud Run's IP); the full `@supabase/supabase-js` |
| Email-link flow | Implicit (*to verify* that it is auth-js's default) | *Docs:* a PKCE link works only in the browser that started it; she may sign up on one device and open the email on another | PKCE |
| The page's configuration | `GET /api/config` returns the project URL and the publishable key from environment variables | One image for every environment | `VITE_*` at build time: every image would carry production's values |
| CSP | `connect-src` gains the project's origin, built from `SUPABASE_URL` at startup | The browser calls Supabase Auth itself | |
| Sessions | `localStorage`, auth-js's default | She stays logged in between mornings. The CSP (no inline script, `'self'` only) is the XSS guard | Memory only (a log-in every morning) |
| Production email | **Gmail SMTP** as custom SMTP on madam-prod: a dedicated account with an app password, kept only in Supabase's dashboard | *Docs:* the built-in sender delivers **only to the project's team members, 2 emails an hour**; with custom SMTP the limit starts at 30 an hour | A transactional provider (needs a domain we don't have yet); admin-made accounts with no email (breaks `spec-v1.md` §2) |
| Development email | madam-dev keeps the built-in sender, with Pe'er's own address | He is a team member; 2 an hour is enough for testing | |
| Account deletion (Slice 9) | A Supabase **secret key** in Secret Manager, added in Slice 9, used by one handler for `DELETE /auth/v1/admin/users/{id}`. Our row first (it cascades), then the identity | It can be revoked by itself, and the Data API is off. If the second step fails, she has an empty account and can retry; the other order could leave health data with no way to log in | A `SECURITY DEFINER` function on `auth.users` (the local container has no `auth` schema, §8.1 of `data-model.md`); deleting by hand in the dashboard; an Edge Function |

**Redirects.** Both local and `DB=dev` use madam-dev's Auth, because the
local container has none. madam-dev's hook stays deleted, so development
sign-up isn't gated by the code.

| Project | Site URL | Redirect allow-list |
|---|---|---|
| madam-dev | `http://localhost:5173` | `http://localhost:5173/reset-password` |
| madam-prod | `https://madam-966460417479.europe-west1.run.app` | the same, with `/reset-password` |

**Secrets** (§7): `madam-invite-code:1` and `madam-auth-hook-secret:1` bring
the active versions from 2 to **4 of the free 6**; Slice 9's key makes 5.

**Production order:** the dashboard settings above → the hook created in
madam-prod, pointing at Cloud Run (sign-ups fail closed until the handler is
live, M9) → both secrets added by Pe'er → the handler's PR. Before the
frontend's PR: Gmail SMTP, Site URL and the redirect list.

### As built in Slice 2: the backend (12 November 2026, PRs #29–#31)

The Go half of Slice 2 is live. The browser half (the screens, `/api/config`,
the CSP change, email) is not built yet, so nobody can sign in through the
app: everything below was measured with `curl` and tests.

**The verifier** (`internal/api/jwt.go`, `jwks.go`), as decided above.
- `github.com/golang-jwt/jwt/v5` **v5.3.1**. Its own `go.mod` has no
  `require` lines (checked), so it adds one module.
- **Measured on both projects:** `/auth/v1/.well-known/jwks.json` holds one
  `ES256` / `P-256` key with a `kid` and `use: sig`, served with
  `cache-control: public, max-age=600`. The 10 minutes the cache was built
  around is now measured, not only documented.
- With no keys at all (Supabase unreachable since the instance started), a
  request with a token gets **503**, not 401. Measured on the built image
  with an address that doesn't resolve.
- The project is `SUPABASE_URL`: a plain flag in `make deploy` for
  production, and `MADAM_DEV_SUPABASE_URL` in `.env` locally, with either
  database. The server refuses to start without a well-formed one.

**`GET /api/me`** (`internal/api/me.go`) is the first route behind
`RequireUser`. It runs `EnsureUser` (`INSERT … ON CONFLICT (id) DO NOTHING`)
and `GetUser` in one `InUserTx`, and answers `id`, `temperature_unit` and
`onboarded_at`. `ON CONFLICT DO NOTHING` works as `madam_app` under the
forced policy (the test calls it twice). No migration.

**AC-16 part one** is `TestIsolationThroughTheAPI` (`me_test.go`): the real
router, the real verifier (with a test key) and a real database as
`madam_app`. The API has no parameter that names a user, so the test puts
B's id everywhere a request has room for one (query string, headers, a
cookie, the path, a rewritten or self-signed token, `user_metadata`) and
checks that the answer is still A's or a refusal, and that B's row is
untouched.

**The hook** (`internal/api/hook.go`), as decided above, plus:
- The code is compared as two SHA-256 hashes in constant time. A direct
  constant-time compare returns at once when the lengths differ, which would
  show the code's length.
- The server refuses an invite code that starts or ends with a space or a
  newline. The comparison is exact, so such a code could never be typed, and
  every sign-up would be refused with nothing to show why.
- **Go's base64 decoder skips newlines.** A signing secret stored with a
  trailing newline decodes to the same key, so it is harmless there.
- Locally and in CI the two values are throwaway ones from the Makefile and
  `ci.yml`. `.env` can override them (`INVITE_CODE`, `AUTH_HOOK_SECRET`).

**Measured on production** (madam-prod's hook pointing at Cloud Run, sent
with `curl` and the publishable key as supabase-js would):

| Attempt | The client saw | Time, end to end |
|---|---|---|
| Sign-up, wrong code | 400 `Invalid invite code.` | 2.35 s on a **cold** instance (0.32 s of it inside Cloud Run) |
| Sign-up, no code | the same | 0.80 s |
| `/otp` with `create_user: true`, no code | the same | 0.59 s |
| Anonymous sign-up | 422 `anonymous_provider_disabled`, before the hook | 0.65 s |

- The body is `{"code":400,"error_code":"unknown","msg":"Invalid invite
  code."}`. **`error_code` is `unknown`**, so the page must recognise the
  refusal by its status and message.
- A cold start fits the hook's 5 s budget with room to spare. The handler
  took 21 µs to 1.7 ms.
- Each refusal logged `allowed=false`, a webhook id and a duration, and
  nothing else. Our message coming back also proves the signing secret: a
  wrong one would have been a 401 from us and a 500 from Supabase.

**Secrets:** `madam-invite-code:1` and `madam-auth-hook-secret:1`, Belgium
only, `madam-run` the only reader of each. Active versions: **4 of the free
6**. `make deploy` now passes three secrets and one plain variable.

**How the tests were checked.** For each check in the verifier, the route
and the hook, the check was removed and a test had to fail (35 deliberate
breakages over the three PRs). Three went unnoticed at first, and each miss
said something:
- Removing the algorithm allow-list changed no outcome, because the library
  refuses `none` and HS256 for an ECDSA key by itself. The allow-list's own
  effect is refusing *before any key is fetched*, and that is what the test
  now asserts.
- A token with no `kid` was refused anyway (it is never in the key set); the
  same assertion covers it.
- The oversized key set had no keys in it, so it failed for that reason.
  With a valid key inside, removing the explicit size check still changes
  nothing: the capped read cuts the JSON short, so it is refused either way.
  That one stays undetectable; the cap itself holds.

**Not measured yet:** a sign-up with the right code on production; a real
Supabase token sent to a running server; a hook host that answers nothing at
all (M9's open case).

### As built in Slice 2: the frontend (12–13 November 2026, PRs #36–#41)

The browser half. With it, a person who has the invite code can create an
account, confirm the address, log in, reset a password and log out.

**What talks to what.** The browser calls Supabase Auth itself for every
identity action and keeps the session. Our own API only ever receives the
access token, as `Authorization: Bearer`, and takes the user's id from it.

| Piece | File | What it does |
|---|---|---|
| Public configuration | `internal/api/config.go` | `GET /api/config` gives the page the project's URL and publishable key, so one build works locally and in production. The server **refuses to start with any key that doesn't begin `sb_publishable_`**: the value is handed to every visitor |
| CSP | `internal/api/headers.go` | `connect-src 'self' <project>`, built from `SUPABASE_URL`. Only what `fetch` may reach changed; nothing may be loaded from Supabase |
| The client | `frontend/src/lib/auth.ts` | One `GoTrueClient` from `@supabase/auth-js`, built with the Auth address and the `apikey` header |
| The session | `lib/useAuth.ts` | Follows logging in and out, here or in another tab, and token refresh. Clears the invite code from the account after the first log-in and refreshes the token, so the code leaves it too |
| Every message | `lib/authText.ts` | What is wrong with what was typed, and what each failure means, as plain functions with tests. Supabase's own messages are never shown |
| Routing | `lib/router.ts` | 40 lines: the path in the address bar is the state. No router dependency |
| Our API | `lib/api.ts` | Calls with the token. The signed-in page calls `GET /api/me` |

**Dependency:** `@supabase/auth-js` **2.119.0**, exact, MIT, with one
package of its own (`tslib` 2.8.1). **Cost, measured:** the script went from
234.9 KB to 346.4 KB (73.4 KB to 99.5 KB gzipped), **+26 KB gzipped**,
nearly all of it this package and features we don't use (OAuth,
multi-factor, passkeys). After the later changes it is 348.7 KB (100.2 KB).
Kept for the session handling; a hand-written client would be a few KB.

**Verified in the package, not assumed:**
- The default flow is `implicit`, which is what the plan wanted: an emailed
  link carries the session after the `#`, so it works on another device.
- A reset link raises `PASSWORD_RECOVERY`, and the client removes the tokens
  from the address bar.
- `AuthClient` is exported as a value only; the class usable as a type is
  `GoTrueClient`.

**Measured against Supabase** (with `curl` and the publishable key):
- A wrong log-in is 400 `invalid_credentials`, the same for an unknown
  address.
- A reset for an unknown address is 200 with an empty body.
- **Supabase checks the password and the email's format before it calls
  our hook,** so those are reported before a wrong invite code.
- The session survives closing the browser (`localStorage`, key
  `madam.auth`). *Not measured:* the hourly token refresh over a real hour,
  and iOS Safari clearing a site's storage after about a week unused.

**Decisions made while building:**

| Question | Choice | Why |
|---|---|---|
| Log out | This device only (`scope: "local"`) | Logging out on the phone shouldn't log out the computer. Checked on production |
| A new password | Only characters an English keyboard types, at least 8, with a letter and a digit | Below, under "After the first real use" |
| Over 72 characters | Refused | bcrypt reads 72 bytes and would silently ignore the rest |
| An expired reset link | Never shows the new-password form, even when an older session in that browser is still good | The link proves nothing |
| The old health-check page | Removed | Its job ended with Phase 0 |

**How the screens were checked.** For most of the slice the UI was written
without being seen, on the mistaken belief that this machine has no browser.
It has: **Chrome on the Windows side**, driven headless over its debugging
protocol by Windows' Node, at a 390px phone width, against the production
image (`make docker-run`, so the real CSP) and madam-dev's real Supabase.
The scripts are in `deploy/browser-check/` (90 checks). The first screenshot
showed a control stretched across the screen; a later run reproduced a
two-tab bug on production before the fix. Staged where real requests can't
do it: Supabase's two answers to a sign-up, a second tab's announcement, and
a minute passing.

**Email.** Production sends through Gmail SMTP from a dedicated account,
with templates kept in `deploy/email/`. They are warm and discreet: they say
"Madam" and never what the app is for.

**Checked by Pe'er on production**, on an Android phone, an iPhone and a
computer: a wrong code is refused; the right one sends the email; the link
logs in and "Your account is ready." appears (so `GET /api/me` accepted a
real token); log-out on one device leaves the other logged in; a reset
through the mail app's own tab works; a plus-address signs up as a new user.

### After the first real use (13 November 2026)

Pe'er signed up, confirmed, logged in, reset his password and logged out on
production, on a phone and a computer. The log agrees: `GET /api/me`
answered 200 seven times, so **the server has now verified real Supabase
tokens**, and the hook allowed exactly one sign-up. What that test changed:

- **Sign-up now says when an address already has an account** ("This email
  already has an account. Log in instead."). This reverses the plan's "the
  same answer either way" for sign-up only. Supabase itself hides it: for an
  address with a confirmed account it answers "success" with a made-up user
  that has **no identities**, creates nothing and sends no email. The page
  recognises that answer (`alreadyRegistered` in
  `frontend/src/lib/authText.ts`). Chosen by Pe'er because the silent
  version left a real person waiting for an email that never comes.
  **Accepted cost:** anyone can learn from the sign-up form whether an
  address has an account, and the log suggests the invite code isn't needed
  for that (the second sign-up never reached our hook; one observation).
  For an app about fertility that is a real disclosure; revisit it before
  sign-up opens beyond the invite code (`spec-v1.md` §15).
- **Password reset still gives one answer for every address.** Supabase
  answers 200 either way (measured), so the page can't know. Telling would
  need a server endpoint with an admin key whose only job is to answer
  "does this address exist": rejected.
- **A reset link opened in another tab stranded the first tab** on "Choose a
  new password". The link opened in the mail app's own tab, which shares
  storage with Chrome. The client announces `PASSWORD_RECOVERY` to every
  open tab, and the page treated the announcement as "this tab is
  recovering". Now only how *this* tab was opened decides
  (`arrivedByRecoveryLink`). Reproduced on production with two tabs, then
  seen fixed.
- **"Send it again" waits 60 seconds** after each email, the first included,
  and shows the time left. Supabase has its own limit per address.
- **The confirmation email landed in spam.** It is sent through Gmail's own
  servers, so the likely causes are a new sender and a short message with
  one link to `supabase.co` (*not measured*). Both "check your email"
  screens now say to look in spam. The real fix is a domain of our own with
  a transactional sender (rejected for now, above).
- **Follow-ups from the same test** (13 November 2026):
  - "Log in instead" is a **link inside the message**, not a jump: a
    mistyped address that happens to be someone else's shouldn't throw her
    off the form.
  - The reset screen has **"Send it again" too**, the same piece as on
    sign-up (`frontend/src/components/SendAgain.tsx`).
  - **A new password needs a letter and a digit** as well as 8 characters
    (Pe'er: mild on purpose). The page counts a letter as a to z, which is
    what Supabase's "letters and digits" setting counts (measured since:
    below), so the page is never laxer than Supabase. **Order:** the page's rule is deployed first, then the
    dashboard setting is switched on (Authentication → Sign In / Providers
    → Email → password requirements), so the page explains the rule before
    Supabase enforces it. Minimum length is already 8 there.
  - The page checks what it can by itself (shape of the email, the
    password rule, a code present) before it sends anything, so "already
    has an account" can only appear once the form is otherwise complete.
    A second observation confirms the invite code isn't consulted for an
    existing address: any code gives that message.
- **A mistyped address sends the link to a stranger.** `name+tag@` is a
  plus-address of `name@`, so the plus goes after the *whole* username. A
  sign-up test with the plus in the wrong place sent two confirmation
  emails to someone else's mailbox and left an unconfirmed account, deleted
  by hand in the dashboard. It is the ordinary mistyped-address case, and
  what the email's "Didn't create an account?" line is for. The "check
  your email" screens show the address in bold for the same reason.
- **Supabase's password rule, measured** (13 November 2026, with "letters
  and digits" switched on and the minimum at 8; refused sign-ups sent with
  `curl`, a wrong invite code so nothing is created). Its refusal names the
  sets itself: *"at least one character of each:
  abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ, 0123456789"*. Hebrew
  letters with digits: refused. The same with one English letter added:
  accepted. So other alphabets are allowed there but never count.
- **The page is stricter: a new password may hold only characters an
  English keyboard types** (Pe'er). On a keyboard that switches between
  Hebrew and English, choosing a password on the wrong language unnoticed
  is how people lock themselves out, and choosing it is the one moment that
  can be caught. Supabase has no such setting, so this rule lives in the
  page only (`newPasswordProblem`). Cost: no Hebrew passphrases.
- **Comforts on the sign-in screens**, from Pe'er's second round:
  - The **email follows her between the signed-out screens** (log in,
    create account, forgot password) and is forgotten once she is signed
    in. It is state in one component that exists only while signed out.
  - **Log in shows the password rule as a greyed reminder**, as a memory
    aid for which password it was.
  - **After three wrong passwords in a row**, Log in offers "Reset it by
    email".
  - **A wrong log-in typed with non-English characters** adds "Check that
    your keyboard is set to English."

### Observed since Slice 2 (recorded 14 November 2026)

Two of Slice 2's open questions, as Pe'er saw them on production. Each is
one observation.

- **The session outlives the access token.** He was still logged in 100
  minutes after logging in. The token lasts an hour (*Supabase's default,
  not read from the dashboard*), so the client had refreshed it or would on
  the next call. *Not recorded:* whether the page was reloaded at that
  point. A reload calls `GET /api/me`, and only its 200 proves the server
  accepted a refreshed token. Slice 3's screens make that call on every
  visit, so the question answers itself there.
- **The second email reached the inbox,** after he marked the sender "not
  spam" on the first. That is his mailbox learning, and says nothing yet
  about another person's. Both "check your email" screens keep the line
  about the spam folder.

Still open: iOS Safari clearing a site's storage after about a week unused,
and a hook host that answers nothing at all.

**Added at the end of Slice 3 (14 November 2026).** He opened the app on
production after it had been closed for about a day, and was still logged
in. Later that day, in that session, he onboarded: a `POST` our server
accepted. An access token lasts an hour, so the server has accepted tokens
refreshed many times over. That answers the token-refresh question, by
inference from two observations and not by watching a refresh happen.

### Decided in the Slice 9 plan (13 December 2026): account deletion

The Slice 2 plan decided the order and the key (the table above). This
section decides the rest.

**`DELETE /api/me`, in this order:**
1. In one `InUserTx`, `DeleteUser`. The cascade removes every row in every
   table (`data-model.md` §8.8). Commit.
2. `DELETE {SUPABASE_URL}/auth/v1/admin/users/{id}` with the secret key,
   within 5 s. A 404 counts as done: the identity is gone either way, and a
   retry after a lost answer must succeed.
3. 204.

If step 1 fails, nothing was deleted: 500 `internal`. If step 2 fails or
times out, her data is gone and her login isn't: 502 `identity_not_deleted`,
and the page offers "Try again", which sends the same request (step 1 then
deletes no row, and that is fine). If she leaves instead, she can still log
in, to an empty account that starts at onboarding: the cost the Slice 2
plan accepted. Rejected: calling Supabase before the commit, which would
read better when Supabase fails (nothing deleted at all), but a commit that
failed after the identity was gone would leave health data with no login:
the case the order exists to prevent.

**A token that outlives its identity.** Supabase doesn't revoke an access
token when it deletes the user, and we check tokens offline, so a token
issued before the deletion is accepted until it expires (an hour by
default; madam's setting is not measured). Her other phone, still open,
would recreate her `users` row on its next `GET /api/me`. So when
`EnsureUser` reports that it inserted a row, the handler asks Supabase
`GET {SUPABASE_URL}/auth/v1/user` with the caller's own token and the
publishable key. If Supabase says there is no such user, the transaction
rolls back and the answer is 401 `unauthorized`, which signs the page out.
If Supabase can't be reached, 503 `auth_unavailable`: it fails closed, as a
token we can't check does. This costs one Supabase request per account,
at its first request. Rejected: a shorter token lifetime (a dashboard
setting on two projects; narrower, not closed); a table of deleted ids
(keeps something of hers after "everything is erased"); accepting it.
*Assumption, measured before it is built:* that `/auth/v1/user` refuses a
deleted user's still-valid token.

**The secret key.**

| Where | Name | Value |
|---|---|---|
| The server's environment | `SUPABASE_SECRET_KEY` | `sb_secret_…` |
| madam-prod | Secret Manager `madam-supabase-secret-key`, pinned `:1` in the Makefile as `SUPABASE_SECRET_KEY_SECRET`; `make deploy` passes it with `--set-secrets` | A key made for this in madam-prod's dashboard (Project Settings → API Keys → secret keys), named for its one use |
| Local | `.env`'s `MADAM_DEV_SECRET_KEY`, copied by the Makefile; `require_supabase_url` refuses to start without it; `make docker-run` passes `-e SUPABASE_SECRET_KEY` | madam-dev's own key, made the same way |
| CI's smoke test | `sb_secret_ci` | A throwaway: the smoke test never deletes anyone |

- **Required at start-up,** as the hook's two values are: without it,
  deletion would fail at step 2 every time, and an empty account is not
  what "delete" promises. It must start with `sb_secret_`, the mirror of
  the publishable key's check, and the server refuses to start if the two
  keys are swapped. It is never logged and never served.
- **`madam-run` gets `secretAccessor` on this secret only,** bound on the
  secret, as for the others. It is the **5th active version of the free 6**.
- **Values are added by Pe'er** in his own terminal and dashboard, never
  through Claude. The production key exists only in Secret Manager.
- **It is the first key that can do anything to anyone's account.** It is
  used by one function, for one request, and a separate key can be revoked
  in the dashboard without touching the publishable one.

**Measured before the handler is built** (a spike on madam-dev, never
merged, as for the invite code): which header the admin API reads an
`sb_secret_` key from; what the delete answers for an existing user and
for one already gone; and what a deleted user's still-valid token gets from
`/auth/v1/user` and from a refresh. The answers go here, as "As built".

*As built: the spike* (branch `spike/admin-api`, never merged; madam-dev,
14 December 2026, `make spike-admin-api`, the key from `.env` and never
printed):

| Asked | Answered |
|---|---|
| The secret key in `apikey` alone | **200**: enough |
| In `Authorization: Bearer` alone | 401: the gateway needs `apikey` |
| The publishable key at the admin API | 401 `no_authorization` |
| Create a user (`POST /admin/users`, `email_confirm`) | 200, not 201 |
| Delete an existing user | **200 `{}`**, not 204; 0.36 s from Israel |
| Delete it again, or an id never used | 404 `user_not_found` |
| Delete with an id that isn't a UUID | 404 too, but `validation_failed` |
| The deleted user's still-valid token at `/auth/v1/user` | **403** `user_not_found`, "User from sub claim in JWT does not exist" |
| Its refresh token | 400 `refresh_token_not_found` |
| madam-dev's access-token lifetime | 3600 s |
| `POST /auth/v1/logout`, `scope=local` or `global`, with the deleted user's token (measured in PR 12) | **403** `user_not_found` |

What follows:
- The handler sends `apikey` only, and counts any 2xx as deleted. A 404
  counts only with `error_code` `user_not_found`: "any 404" would also
  accept `validation_failed`. Our id is always a UUID, but the check
  costs nothing and says what was meant.
- The identity check (PR 9) reads a **403**, not the 401 the plan
  expected, as "no such user". Supabase also answers 403
  `session_not_found` for a user whose session ended, so PR 9 treats any
  401 or 403 from `/auth/v1/user` as a refusal (our 401, which signs the
  page out), and anything else, or no answer, as 503. Both fail closed. The
  check runs only when `EnsureUser` creates a row, so it never reaches an
  account that already has one.
- A deleted user's page can't refresh its session, so it is signed out
  within the hour at most.
- Logging out after the deletion (PR 12) is `signOut({ scope: "local" })`,
  and its 403 is no failure. auth-js 2.120.0 (read in
  `node_modules/@supabase/auth-js`, `GoTrueClient._signOut`) removes a
  `local` session **before** it sends the request, and counts a 401, 403
  or 404 answer as logged out. So the page is logged out whatever
  Supabase says; the call throws only if the browser's storage refuses.
  The same holds for the ordinary Log out with no connection at all: the
  request fails after the session is gone, so she lands on Log in and the
  "offline" line never gets a screen to show on. `settings.mjs` checks it
  by failing `/logout`; with `scope: "global"` (session removed only after
  the request succeeds) that check fails, so it tells the two apart. This
  corrects `lib/useLogOut.ts`'s old comment, written before the library
  was read, which said offline she stays logged in.

*As built: the check on row creation* (PR 9). `EnsureUser` is `:execrows`;
`ensureUser` (`internal/api/me.go`) asks only when it returns 1, from GET
`/api/me` and POST `/api/onboarding`, the two routes that create a row.
`SupabaseAdmin.IdentityExists` sends the caller's token with the
publishable key, never the secret one. 200 is yes; any 401 or 403 is no
(the spike's reason above); anything else, or nothing within 3 s, is an
error. No rolls the transaction back and answers 401; an error answers 503
`auth_unavailable`. The 3 s (`identityCheckTimeout`) is shorter than the
transaction's 5 s on purpose: if Supabase hung until the database's
deadline, the rollback would fail too, and pgx would report its error in
place of ours, a 500. A test holds the two in that order. Twelve
mutations, each compiling and failing a named test. For real (this image,
madam-dev's Auth): a new user's first `GET /api/me` asked Supabase and got
its row; after `DELETE /api/me`, the same token got 401 from `GET /api/me`
and from `POST /api/onboarding`, and its rows stayed 0 in all four tables.
`make browser-check`: 13 of 13, the real passes included, each of which
creates the test account's row again.

*As built: `DELETE /api/me`* (PR 8). `api.SupabaseAdmin` holds the key and
makes the one request; `api.Identities` is its interface, so the handler's
tests use a fake. The whole request has 8 s (`deleteMeTimeout`): the
database's 5 s and Supabase's 5 s nest inside it, under the server's 10 s
write timeout, so a slow Supabase is our 502 and not a cut connection. The
tests prove the order, not only the result: the fake reads her row
through its own transaction when it is called, and expects it gone and
committed. Twelve mutations, each compiling, each failing a named test:
the identity first, no row deleted, the identity's failure ignored, the
identity asked after a database failure, any 404 counted as done, no 404
counted, the key also sent as a Bearer, no timeout, no shape check, no
swap check, a request sent without an id, the key in an error. Started
three ways by hand: without the key ("SUPABASE_SECRET_KEY is not set"),
with a publishable key ("…swapped?") and with a secret key (listening).
Then once for real: this image, the local database and madam-dev's Auth,
a throwaway `@example.com` user created with the admin API, onboarded,
with an entry, a cycle start and a time change. `DELETE /api/me` answered
204; Supabase then said 403 `user_not_found` to its token and 404 to the
admin API; as the owner, its rows in `users`, `entries`, `cycle_starts`
and `measurement_time_periods` were 0, 0, 0 and 0; and a second `DELETE`
answered 204.

### Rejected, and when each would win

| Option | Type | Its sweet spot |
|---|---|---|
| Keycloak | Self-hosted (Java) | Enterprise SSO across many internal apps |
| Zitadel | Self-hosted or cloud (Go) | B2B multi-tenant SaaS; strong runner-up |
| Ory Kratos | Self-hosted (Go) | Full control and a fully custom login UX |
| Authentik | Self-hosted (Python) | Homelab / internal SSO |
| Auth0 | Managed | Mature and enterprise-friendly; costly at scale |
| Clerk | Managed | Fastest React setup; invite flow is per-email, not one shared code |
| Firebase / Cognito | Managed | Teams already inside Google or AWS |
| authboss / DIY | Go library | Learning, or teams with unusual needs |

Self-hosting an identity server was rejected deliberately: it is a second service
with its own database, backups, TLS, email and security updates, and **if it is
down, nobody can log in**. A good future learning project, a bad first-project
side quest.

In-app libraries were rejected because assembling auth is where homemade security
bugs live. `authboss`'s own documentation notes it no longer handles CSRF, which
you must add yourself.

**Reversibility:** all serious options speak the same standard protocols (OIDC,
JWT), so our verification middleware looks nearly identical either way. Switching
later means migrating accounts — annoying, not catastrophic, at this scale.

**Account deletion** must wipe our data *and* call the auth provider to delete the
identity.

---

## 5. Database: Supabase PostgreSQL (EU)

### Engine

PostgreSQL. The data is relational, and Postgres features map directly onto the spec:

- **AC-4, one entry per date** → enforced by the database itself even if
  application code has a bug. Step 3 made `(user_id, entry_date)` the primary key,
  so the rule *is* the key rather than a separate unique constraint.
- **Enum types and `CHECK` constraints** for the closed-value fields, so an
  invalid bleeding level or disturbance tag cannot be stored at all.
- **Array columns** (`TEXT[]`) for disturbance tags and symptoms, which most other
  databases cannot express — this is what keeps the 90-day graph query to a single
  join-free read.
- **`ON DELETE CASCADE`** so account deletion cannot leave data behind.
- **Row Level Security** as a second isolation layer, decided at step 4
  (`data-model.md` §9).

*Superseded by step 3:* this section previously planned an **exclusion constraint**
on date ranges for §7's non-overlapping measurement-time periods, and **exact
decimal types** for temperatures. `data-model.md` chose differently in both cases,
with reasons: periods store a start date only, which makes overlap inexpressible
rather than merely forbidden (and drops the `btree_gist` dependency); temperatures
are integers in thousandths of a degree, because Go has no decimal type and
`NUMERIC` would force a third-party library into the domain logic. See
`data-model.md` §8.2 and §4.4.

**Version: PostgreSQL 17** (17.11 at setup). The local development container uses
the `postgres:17` image to match, so a migration that works on the laptop can't
fail in production on syntax the server doesn't support.

Rejected: SQLite (awkward on cloud hosts, weaker constraints), MySQL (no
advantage here), MongoDB (the data is not document-shaped).

### Hosting and region

The PostgreSQL instance that comes with the Supabase project, in an **EU region**
— close enough to Israel for good latency, and expected to simplify the GDPR
check (to be confirmed by the legal research, not assumed).

**Region: Frankfurt (`eu-central-1`)**, for both projects, created during setup.
Cloud Run sits in Belgium (`europe-west1`, §7), so every query crosses from Belgium
to Frankfurt. Supabase may offer Paris, which is marginally closer on the map;
the difference is expected to be a millisecond or two per query, so the projects
were not recreated. *Assumption, to measure in Phase 0c:* the Belgium–Frankfurt
round trip is invisible to a person at this request volume.

**Two projects, both free:** `madam-dev` and `madam-prod`. The free plan's limit
is two free projects **per person**, counted across every organisation where
Pe'er is an owner or administrator; paused projects don't count. Both slots are
now in use, and the keepalive job (below) keeps them from pausing, so a future
project means pausing or deleting one of these, or paying.

**Project options chosen at creation:**

- **Data API: off.** Supabase also offers an auto-generated Data API that can
  expose tables directly to browsers. We do not want that: our Go API is the only
  door. Verified off on both projects after creation.
- **"Automatically expose new tables": off.** The same reasoning. From **30 May
  2026** this is the default for new projects anyway, and apps using a direct
  PostgreSQL connection are unaffected. *Measured in 0c:* it doesn't stop
  Supabase's default privileges from granting `anon`, `authenticated` and
  `service_role` full access to new tables in `public`. Those grants are
  dormant with the Data API off; 0d revokes them (`data-model.md` §9).
- **"Enable automatic RLS": off.** It installs an event trigger that enables RLS
  on every new table in `public`. Rejected because it is schema behaviour that
  lives outside Git, the local Postgres container wouldn't have it, and every
  migration already enables **and forces** RLS explicitly — the trigger only
  enables it, and writes no policies. Reversible later with SQL.

**Database roles (step 4).** Because RLS is in, the API must connect as a role
that **does not own the tables**, and the tables carry `FORCE ROW LEVEL SECURITY`.
Postgres lets table owners bypass row security unless forced, so connecting as the
owner would mean RLS is enabled and doing nothing. *Measured in 0c:* goose's
tables are owned by `postgres`, which is not a superuser but **has
`BYPASSRLS`**, so as `postgres` even forced RLS is skipped. It also has
`CREATEROLE`, so 0d can create the application role in a migration. Details in
`data-model.md` §9.

*As built in 0d:* migration `00002` creates **`madam_app`** (`LOGIN`,
`NOBYPASSRLS`, owns nothing) **with no password**, because the repository is
public. The password is set out of band:
- **On Supabase,** by Pe'er, in psql connected as `postgres`:
  `\password madam_app`. psql hashes it (SCRAM) on the laptop and sends only
  the hash, so the plaintext reaches no server log, file or conversation.
  `postgres` may do this because PG16+ gives a `CREATEROLE` role ADMIN on the
  roles it creates (measured on madam-dev: ADMIN yes, INHERIT and SET no).
  Letters and digits only, like the other passwords, and a different one per
  project.
- **Locally and in CI,** by `make migrate-up` (DB=local): the throwaway
  password `madam_app`, like the owner's `madam:madam`.

**Through the pooler, a custom role's user name is `madam_app.<project-ref>`**
(Supabase's docs, "Connecting to Postgres"), like `postgres.<project-ref>`.
The role's `VALID UNTIL` must not have passed (it's empty: never). After a
password change the pooler can take about 15 s to notice.

So every database has two URLs: the owner's for migrations, the app role's for
everything else. Locally `madam:madam` and `madam_app:madam_app`; on madam-dev
`MADAM_DEV_MIGRATE_URL` and `MADAM_DEV_DATABASE_URL` in `.env`; in production
the secrets `madam-migrate-url` and `madam-database-url` (§7).

### Connecting

Supabase offers several connection methods, and the choice is forced by the
network:

| Method | Port | Network | Notes |
|---|---|---|---|
| Direct connection | 5432 | **IPv6 only** on the free plan (IPv4 is a paid add-on) | Supabase's recommendation for long-running servers |
| Shared pooler, **session mode** | 5432 | IPv4 | Behaves like a direct connection |
| Shared pooler, transaction mode | 6543 | IPv4 | **No prepared statements** — pgx uses them by default, so they must be switched off |

- **The development machine has no IPv6** (WSL's default networking), so from the
  laptop the only working option is the **session pooler**. A connection through
  it was tested from WSL during setup and works.
- **Cloud Run uses the session pooler too** (decided in Phase 0c). Rejected:
  - *The transaction pooler.* It packs many clients into few server
    connections, which we don't need (at most 8). It needs pgx switched off
    prepared statements, and the laptop and production would then behave
    differently.
  - *The direct connection.* Google's docs say Cloud Run reaches IPv6 only
    through Direct VPC egress on a dual-stack subnet with external IPv6. That
    means a VPC, a subnet, a new IAM role (`compute.publicIpAdmin`) and three
    more deploy flags, all to save one hop. Because we wouldn't take it anyway,
    Cloud Run's IPv6 was not tested directly.
- Connection strings and database passwords live in Pe'er's password manager,
  never in the repository. The passwords use letters and digits only, so they can
  sit inside a connection URL without escaping.

**TLS: `sslmode=verify-full`, against Supabase's own root CA** (Phase 0c).
- The poolers (`aws-0-` and `aws-1-eu-central-1.pooler.supabase.com`) present a
  `*.pooler.supabase.com` certificate chained to **Supabase Root 2021 CA**, a
  private CA (expires April 2031). It is not in any system trust store, so
  verification needs that root.
- The root is committed as `backend/certs/supabase-root-2021-ca.crt`. It was
  downloaded from the dashboard, and its SHA-256 fingerprint
  (`80:70:25:AD:…:CA:FA`) matched the root the pooler served. Verifying it
  against an independent copy is what makes it a trust anchor.
- `PGSSLROOTCERT` points pgx at it: set in the Dockerfile, and by the Makefile
  for `DB=dev` and `migrate-prod`. It's not set globally, because pgx reads the
  file **even with `sslmode=disable`**, and the local container shouldn't need it.
- Rejected: `sslmode=require`. It encrypts but accepts any certificate. pgx's
  default, `prefer`, can even fall back to plain text.
- **The server enforces it** (`cmd/server/db.go`). It refuses to start when
  `DATABASE_URL` isn't a `postgres://` URL. It also refuses when a host that
  isn't local (loopback, Unix socket, or a name without a dot) isn't using
  `verify-full`. The first check exists because pgx reads any other string as
  `key=value` pairs and ignores what it doesn't know, which turned a broken
  `.env` line into a silent attempt on a local socket.
- The check paid off on the first production deploy: secret version 1 lacked
  `?sslmode=verify-full`, the revision refused to start, and Cloud Run kept
  serving the old one. `make migrate-prod` has no such check yet, so the one
  migration run with that value (`00001`) connected encrypted but unverified.

**The pool** (`cmd/server/db.go`):
- `MaxConns` **4**. With at most 2 instances that's 8 connections. In session
  mode each one occupies one of the pooler's server slots for its lifetime, and
  the dashboard shows a pool size of **15** for both projects. That leaves room
  for migrations and the dashboard.
- `MinConns` **0**. The pool connects on first use, so a database outage can't
  stop the server from starting, and an idle instance holds nothing open.
- `application_name=madam`, which makes the app visible in `pg_stat_activity`
  **locally only**. *Measured in 0d:* through Supabase's pooler every client
  connection shows as `Supavisor`, so on Supabase the app is told apart by its
  role, `usename = madam_app`.
- Everything else is pgx's default. On acquire, pgx pings any connection idle
  for more than 1 s before using it. That matters here because with
  request-based billing Cloud Run throttles the CPU between requests, so pgx's
  background health checks barely run.

**Latency, measured in 0c** (Cloud Run's request log, `httpRequest.latency`,
which is time inside Google):

| `/api/health` | Median |
|---|---|
| 0b, no database (baseline) | ~2 ms |
| One database round trip (requests under 1 s apart) | **13.3 ms** |
| Ping plus query (requests 2 s apart) | 25.0 ms |

So a Belgium → Frankfurt round trip through the pooler costs about **11 ms**.
This confirms the step-2 assumption that it's invisible to a person. From the
laptop in Israel the same request took ~70 ms to madam-dev.

### Plan and backups

**Free plan, confirmed by Pe'er at step 4.** Pro (~$25/month, daily backups) stays
available any month it's wanted; nothing about the free choice is one-way. His
reasoning: the project's primary goals are learning and a portfolio piece, and the
first user uses the chart mainly to track the present.

Two facts that come with the free plan:

- Free projects **pause after a week of inactivity** (see below).
- **No backups on the free plan.** A database loss loses *everything*, including
  the history behind the all-time stats. Nothing is snapshotted while a project
  sits paused either — pausing and backups are separate problems.

### What pausing actually means

*Checked against Supabase's docs in 0f* (7 November 2026, "Project
pausing" and its FAQ): "A Free plan project is considered inactive if it does
not receive sufficient **user database activity** over the past week", and
"Projects with too few user queries during that window are the clearest
candidates for pausing". "Typically a few user requests to the database each
day over the previous week is enough", and "Opening the project in the
dashboard or sending real requests from your app both count as activity",
"though that isn't a guarantee". The owner gets "A warning email roughly one
week before the pause takes effect", and another once it happens.
*Unverified:* how Supabase counts user queries (which roles, what threshold),
and whether requests that never reach the database, such as Auth's, count.
The docs don't mention keepalive pings either way. (This section used to say
any API request counts; the docs say database activity.)

1. **Paused.** The database volume is frozen in place: no reads, no writes, no
   connections accepted. **The data is still on disk — a pause is not a
   deletion.** Storage files are preserved too. From the app's side it just looks
   broken until restored.
2. **Restore.** A button in the Supabase dashboard. Takes a few minutes; the
   project returns with the **same URL and keys**, so no config changes are needed.
   Supabase's current docs state a **one-year window** to restore from within
   Supabase Studio, because backups are retained only for a limited period and
   platform changes may not be backward compatible with older backups.
   *Caution:* a 2024 changelog announced a **90-day** window and many blog posts
   still repeat that figure. The docs are the better source, but treat the exact
   number as changeable rather than something to rely on. *Re-checked in 0f*
   (7 November 2026): "there is a 1-year window to restore", and 90 days no
   longer appears on the pausing pages.
3. **Past the window.** The automatic path closes but the data is not gone: the
   database backup file and Storage objects can be **downloaded from Project
   Overview** before deletion, then loaded into a fresh project. The URL and keys
   change, so the app's config must be updated.
4. **Deleted.** Once a project is genuinely deleted, all associated data including
   backups is permanently removed and cannot be recovered. This is the only true
   point of no return, and it does not happen by surprise inside the restore window.

*Unverified:* scattered user reports describe a table returning empty after a
restore. The thread responses suggest user error is the likelier explanation, but
"restore worked" is not an assumption to make without checking.

### Mitigation: a keepalive ping

**Now load-bearing, not optional**, because the free plan is confirmed: a paused
project is a broken app on the morning she tries to log a temperature.

What counts is a **query on the database** (above), not an HTTP request as
such. A scheduled GitHub Actions workflow makes each project answer one,
at no cost.

*As built in 0f* (`.github/workflows/keepalive.yml`; the workflow itself is
in §12):

| Project | How | Credential |
|---|---|---|
| madam-prod | `curl` of the public `/api/health`, which runs `SELECT 1` as `madam_app` and answers `200` only if it succeeded | **None.** No production credential is in GitHub |
| madam-dev | `psql "$URL" -c 'SELECT 1'` as `madam_app`, `verify-full` against the committed root CA | The repository secret **`MADAM_DEV_DATABASE_URL`**, the same URL as in `.env` |

**If the dev secret leaks:** `madam_app` on madam-dev, nothing in production.
RLS does **not** contain it: whoever holds the role's password can call
`set_config('madam.user_id', …)` themselves, so they can read and write any
row they can name, and hold the pooler's 15 slots. RLS guards against the
app's own bugs, not against a stolen app credential. madam-dev holds fake data
only (§9), which is why this was accepted. **To rotate:** `\password
madam_app` on madam-dev (§5, Database roles), then the `.env` line, then `gh
secret set MADAM_DEV_DATABASE_URL --repo peerbenmoshe/madam` (hidden prompt).
Until the secret changes, the keepalive's `dev` job fails. Fork PRs and
Dependabot runs never receive repository secrets.

Rejected for madam-dev:
- **A new role with no privileges,** for a smaller leak. It costs a migration
  and an extra PR, to protect fake data.
- **Supabase Auth's health endpoint with the publishable key.** It probably
  makes no database query, so it likely doesn't count.
- **The REST endpoint.** The Data API is off.
- **Letting madam-dev pause.** §9 keeps both projects awake.

**Measured in 0f.** In `pg_stat_statements` (schema `extensions`, readable by
`postgres`), one keepalive run added exactly one call to `madam_app`'s `Ping`
entry and one `DISCARD ALL` (the pooler ending the session). The keepalive's
`SELECT 1` has no row of its own: Postgres files statements by a fingerprint
that ignores constants and column aliases, so it's counted under the app's
`-- name: Ping … SELECT $1::integer AS ok`, the text seen first. Whether
Supabase's pause counter reads these numbers is unverified.

**The 60-day rule.** GitHub's docs: "In a public repository, scheduled
workflows are automatically disabled when no repository activity has occurred
in 60 days." They don't define "repository activity" (assumed: pushes and
merges) and document no email when it happens. Nothing automates against
it:
- During the build, merges, including Dependabot's weekly PRs, keep the
  repository active.
- Once the first user logs daily, production stays awake through real use.
- The backstops are the banner on the Actions tab and Supabase's own warning
  email, a week before a pause.
- **Revisit after v1** if the repository may go quiet for two months: then
  re-enable with `gh workflow enable keepalive.yml`, or add something.

Rejected:
- **A commit-based keepalive.** `main` is protected with no bypass, so it
  couldn't push, and it would clutter the history.
- **The workflow re-enabling itself.** It needs `actions: write`, and whether
  that resets the 60 days is undocumented.
- **A third-party action.** A new dependency.

**Post-v1, free:** an automated nightly `pg_dump` to encrypted storage. Costs
nothing and turns "database loss = everything" into "database loss = one day". A
good interview talking point too.

---

## 6. Database access: sqlc + goose

**sqlc** reads our SQL queries plus the schema and generates type-safe Go
functions. We write `SELECT … WHERE user_id = $1 AND date BETWEEN $2 AND $3` in a
`.sql` file and call `ListEntriesInRange(ctx, userID, from, to)` from Go. Mismatches
with the schema surface at generation time, not in production.

**goose** manages migrations: numbered SQL files describing how the schema was
built and changed. Applying them in order brings any database (laptop, production)
to the same state. **Nobody edits the schema by hand in a dashboard** — that change
would be invisible to Git. RLS policies and the `updated_at` trigger are migrations
like any other.

sqlc reads the goose migration files as its schema source, so the two cooperate.

Why this over the alternatives:

- **All database code stays in SQL, which Pe'er already knows well**, while Go is
  still new. The most security-sensitive review question — "does every query filter
  by `user_id`?" — can be answered by reading `.sql` files, no Go needed.
- **No magic.** An ORM (GORM) writes the SQL for you and hides exactly the part
  worth seeing; debugging surprises means learning the ORM's internals.
- Raw `pgx` was rejected as repetitive, with column-name typos only failing at runtime.

Known weakness: highly dynamic queries (many optional filters in any combination)
are awkward in sqlc. Madam's queries are fixed shapes, so this barely applies.

Driver: `pgx`.

### As built in Phase 0c

**Versions:** pgx **v5.12.0**, goose **v3.29.0**, sqlc **v1.31.1**, the newest
on 4 November 2026. pgx 5.12.0 was four days old; the fallback, if it misbehaves,
is v5.11.0.

**Tools** live in `tools/go.mod`, as `tool` directives. The Makefile runs them
with `go -C tools tool goose` and `go -C tools tool sqlc`, using absolute paths
(`-C` makes go act from inside `tools/`, and must be its first flag). Their
dependency trees (ClickHouse, Azure, SQLite drivers, and many more; 346 lines of
`go.sum`) stay out of the app's module. sqlc needs cgo, because its SQL parser
is C, so building it needs a C compiler; the laptop and CI's runner both have
one. The first build of each tool takes about 80 s, after which Go's build
cache keeps it.

**sqlc** (`backend/sqlc.yaml`):
- Reads `migrations/` as the schema, skipping goose's `Down` sections, and
  `internal/db/queries/*.sql` as the queries.
- Generates package `db` into `internal/db` with `sql_package: pgx/v5`.
- No type overrides yet (`data-model.md` §10).

**The first query** is `Ping` (`SELECT 1::integer`), called by `/api/health`.
It deliberately reads no table:
- A query on `users` would return nothing without the 0d transaction wrapper,
  once RLS is forced.
- `count(*)` would publish the number of users.
- `goose_db_version` isn't part of sqlc's schema.

That is why `CLAUDE.md`'s rule reads "every query that reads or writes a table
holding user data filters by `user_id`".

**Migration files** are numbered sequentially (`make migrate-new NAME=…` passes
goose's `-s`), not by timestamp. Each has a `Down` section for local use;
nothing runs down migrations against production.

**How migrations reach production: from the laptop, `make migrate-prod`.**
1. It refuses uncommitted or untracked files and anything but the latest
   `main` (the same guard as `make deploy`; since 0c′).
2. It reads the owner URL from the Secret Manager secret `madam-migrate-url`
   with the developer's own `gcloud` login, into one shell's memory only.
3. It refuses the URL unless it's `postgres://…` with `sslmode=verify-full`,
   exactly once (`deploy/check-db-url.sh`; since 0c′). It's the server's rule,
   which `migrate-prod` lacked in 0c, so migration `00001` ran over unverified
   TLS. The script reads the URL on stdin and never prints it.
4. It prints `goose status`.
5. It applies the migrations only after `madam-prod` is typed at the prompt.

Its secret is separate from the app's (§7) because from 0d the two hold
different roles: migrations run as the owner, the app as the non-owner role.
`madam-run` can't read it.

Rejected: migrating from CI. In 0c it would have meant a long-lived owner
credential in GitHub. *Revisited in 0c′, still rejected:* with Workload
Identity Federation (§7) it would need no stored key, but every step of that
job, third-party Actions included, would hold the owner URL (`BYPASSRLS`,
schema changes) with no typed confirmation, exposed to the Actions flakiness
mid-migration.

**Order, now that every merge deploys (since 0c′): a schema change is two
PRs.**
1. The migration alone. Its merge deploys unchanged code, which is fine:
   a migration must keep the running code working anyway.
2. `make migrate-prod`, from an up-to-date `main`.
3. The code that needs it. Its merge deploys it.

So production only ever runs migrations that are on `main`. Rejected: one PR,
migrating from its branch just before merging. If the PR then changed or was
abandoned, production would hold a migration `main` doesn't have.
*Later, maybe:* the app refusing to start when the schema is older than it
needs, which would turn a forgotten step 2 into a safely failed deploy.

**`goose_db_version`** is goose's bookkeeping table, created on first use and
owned by `postgres`. It lives in `public` alongside our tables.

### Decided in the Slice 3 plan (14 November 2026): types at the boundary

Decisions only; "as built" follows. This closes the question
`data-model.md` §10 left for the first slice with real queries.

| Option | For | Against |
|---|---|---|
| **Keep sqlc's `pgtype.*`, with no overrides, and convert in one hand-written file** | `pgtype.Date` is the only type here that can hold `-infinity`. One representation everywhere, and nothing surprising in the generated code | Conversions are explicit calls |
| Override `DATE` to `time.Time` | Fewer `.Time` and `.Valid` | pgx can't scan `-infinity` into a `time.Time`, so `valid_from` would need an exception: two representations of one type |
| Our own scanner types | Queries would return `fam` types directly | `fam` may import only the standard library, so it would mean wrapper types and overrides, for little |

**`internal/db/convert.go`**, hand-written like `store.go`:

| Function | What it refuses |
|---|---|
| `DateToPg(fam.Date) pgtype.Date` | Nothing |
| `DateFromPg(pgtype.Date) (fam.Date, error)` | `NULL`, and either infinity: `-infinity` can never become a `fam.Date` |
| `MinutesToPg(fam.Minutes) pgtype.Time` | Nothing (07:00 is 25,200,000,000 microseconds) |
| `MinutesFromPg(pgtype.Time) (fam.Minutes, error)` | `NULL`, a part of a minute, anything outside 00:00–23:59 |
| `ScheduleFromRows(rows) (fam.Schedule, error)` | No `-infinity` row at all. That row becomes `NewSchedule`'s `initial`, and every other row a `TimeChange` |

- **`-infinity` is written in SQL, not built in Go:** onboarding's row has
  its own query, with the literal `'-infinity'` in the `.sql` file, where a
  reviewer sees it.
- `internal/db` imports `internal/fam` for these types. The reverse is
  forbidden (the depguard rule in `backend/.golangci.yml`). Rejected: converting in `internal/api`, which
  would spread `pgtype` into every handler.

**Migration `00003_onboarding.sql`** holds `users.cycle_start_unknown` and
the tables `cycle_starts` and `measurement_time_periods`
(`data-model.md` §4.1, §4.3, §4.4), each table with its cascade, `ENABLE`
and `FORCE`, its policy and its grants.
- **One file, not three.** goose runs a file in one transaction, so
  production can't end half-migrated, and nothing uses one of the three
  without the others. Rejected: three files (a failure after the first
  leaves a partial state).
- **It is safe with the code already running**, which is what the order
  above requires. The new tables are invisible to that code. `EnsureUser`
  names its one column, and the new column has a default. `GetUser` names
  its four columns, so its result doesn't change shape. (Only `SELECT *`
  breaks on an added column: pgx prepares statements once per connection,
  and Postgres then refuses with "cached plan must not change result type".)
- **`GetUser`'s text stays as it is in the migration's PR.** That PR's merge
  deploys before `make migrate-prod` runs, so selecting the new column there
  would break `GET /api/me` on production in between. What changes in that
  PR is only a Go type: with a fifth column on the table, the four selected
  no longer match it, so sqlc should return a `GetUserRow` where it returned
  `db.User` (*expected from how sqlc picks a return type; to confirm with
  `make sqlc`*). The endpoint's PR adds the column to the query.

### As built in Slice 3 (14 November 2026, PRs #45 and #49)

Built as decided, and **the expectation about sqlc held:** with the fifth
column on `users`, `GetUser` returned a `GetUserRow`. PR #49 added the
column to the query and it returned `db.User` again. Remember it for every
later column: **a table gaining a column changes the Go type of every query
that names only some of its columns.**

**The two in-between states were run, not argued:**

| State | When production is in it | Result |
|---|---|---|
| The migration's code on schema version 2 | From that PR's merge until `make migrate-prod` | The API's tests pass |
| The older code on schema version 3 | Never, if the order holds; checked anyway | Every test passes |
| A prepared statement that names its columns, across `ADD COLUMN` | The running server's open connections, at the moment of `migrate-prod` | It still answers. `SELECT *` fails with "cached plan must not change result type" |

**`convert.go`** as in the table above. `MinutesToPg` checks nothing, as
decided, and that is safe because the database refuses an out-of-range time
(the `CHECK`, and Postgres's own range for `TIME`): it can't be stored as
some other time.

**Tests** (`internal/db`), as `madam_app`:
- `TestIsolationOfUserTables`: I3, `WITH CHECK` and the no-wrapper cases for
  each table in the `userTables` list. **A new table adds one element.**
- `TestDeletingAUserDeletesHerRows`: the cascade, asked of the database.
- `TestFirstMeasurementTime`: `-infinity` round-trips and gives M4 and M5;
  the `CHECK` refuses 24:00, seconds and microseconds; a second `-infinity`
  row is a unique violation.
- **`TestSchemaChecklist` reads the catalog** and fails for any table in
  `public` that isn't listed in `tableGrants` with its exact privileges, or
  that lacks forced RLS, one policy `FOR ALL TO madam_app` with `USING` and
  `WITH CHECK`, or a cascade from `users`. The new-table checklist no longer
  rests on remembering it. Its SQL is in the test file: it reads the
  catalog and asks about `TRUNCATE`, which the app has no query for.
- **Seen failing:** 16 breakages of the local database and 9 of
  `convert.go`, each caught.

**Measured:**
- **A cascade doesn't need the caller's `DELETE`.** `madam_app` may not
  delete from `measurement_time_periods`, and deleting its own `users` row
  still removes its rows there: Postgres runs a foreign key's action as the
  table's owner. Locally and on madam-dev.
- **On madam-dev, Supabase's API roles hold nothing on the new tables.**
  After `00003`, only `postgres` and `madam_app` hold any privilege on a
  table in `public`. So `00002`'s change to the default privileges works for
  tables created later, which had only been seen for existing ones.
- **SQLSTATE `42501` is two different refusals:** a row-level-security
  violation and a missing privilege. A test that expects one must be sure
  the other can't be the cause.

**In production:** `00003` was applied with `make migrate-prod` on
14 November 2026, between the merges of #45 and #49.

### Decided in the Slice 4 plan (15 November 2026): `entries`

Decisions only; "as built" follows.

**Migration `00004_entries.sql`** holds six enum types, the `entries` table
and the schema's first trigger (`data-model.md` §3, §4.2).

- **One file.** goose runs it in one transaction, as for `00003`, and
  nothing uses a type without the table. Rejected: the types in one file
  and the table in the next (a failure between them leaves types nobody
  uses).
- **Six named `CHECK`s:** `data-model.md` §4.2's five, and one decided in
  this plan, that `measured_at` is a whole minute of the day (§4.2).
- **The trigger** is a `plpgsql` function, `public.set_updated_at()`, and
  `BEFORE UPDATE … FOR EACH ROW` on `entries`. The `DO UPDATE` branch of an
  upsert fires it. *To measure, not assume:*
  - that it fires for `madam_app`, which holds no `TRIGGER` privilege
    (that privilege is for creating a trigger, not for firing one);
  - whether it still fires after `REVOKE ALL ON FUNCTION … FROM PUBLIC`. A
    trigger function can't be called directly, so the revoke is tidiness;
    if the trigger then fails, the default stays and this section says so;
  - on madam-dev, what Supabase's three API roles hold on the function.
- **The checklist:** the cascade from `users`; `ENABLE` and `FORCE`; one
  policy, `entries_own_rows`, `FOR ALL TO madam_app` with `USING` and
  `WITH CHECK`; and `GRANT SELECT, INSERT, UPDATE, DELETE`. It is the first
  table after `users` that needs `UPDATE`. It joins both lists in
  `internal/db/user_tables_test.go`.
- **It is safe with the code already running.** It adds types and one
  table and changes no existing table, so no existing query's Go type
  changes, and the running server never names `entries`. Both in-between
  states are run, not argued, as in Slice 3.

**The queries** (`internal/db/queries/entries.sql`), each filtered by
`user_id`: `GetEntry` (one date), `UpsertEntry` (`INSERT … ON CONFLICT
(user_id, entry_date) DO UPDATE`, returning the row) and `DeleteEntry`.
Each names its columns; none uses `SELECT *` (the prepared-statement lesson
above).

**Types at the boundary.** The Slice 3 decision stands: sqlc's types, no
overrides, converted in `internal/db/convert.go`.

| Column | Expected Go type | Measured? |
|---|---|---|
| `temperature_milli_c` | `pgtype.Int4` | In 0c |
| `measured_at` | `pgtype.Time` | In 0c |
| `secretion_amount` (`SMALLINT`) | `pgtype.Int2` | No |
| `secretion_description`, `notes` (nullable `TEXT`) | `pgtype.Text` | No |
| `bleeding` | `BleedingLevel` | No |
| The five nullable enums | A `Null…` struct each, as `NullTemperatureUnit` is | The shape only |
| `disturbances`, `symptoms` | `[]string` | In 0c |

`make sqlc` confirms or corrects each.

- **`convert.go` gains `EntryValues`,** an entry in plain Go, with
  `EntryFromRow` and `EntryValues.UpsertParams`. "Not said" is a `nil`
  pointer. Handlers never see a `pgtype` value of an entry.
- **The temperature and its time are one optional pair** (`Reading
  *Reading`). "One without the other" then can't be written in Go, as it
  can't be stored. `EntryFromRow` refuses a row that has only one.
- **Both arrays are always written as `[]string{}`,** never `nil`, which
  would be `NULL` (measured in 0c).
- **Which enum values exist comes from the generated code.** `sqlc.yaml`
  gains `emit_enum_valid_method` (*the option's name is to confirm*), so
  the migration is the one list. It is a setting, not a dependency. The two
  array columns have no generated form: their lists are in `fam`
  (`fam-rules.md` §7), and a database test holds them against the `CHECK`.
- Rejected: `emit_pointers_for_null_types`. It would turn `pgtype.Int4`
  into `*int32` and nothing else here (measured in 0c), for two shapes of
  "maybe a number".

### As built in Slice 4 (15 November 2026, PR #53)

Everything above was built as decided: one file, `00004_entries.sql`, with
the six types, the table and its six named `CHECK`s, the trigger, the
grants, forced RLS and the policy; the three queries; `EntryValues`,
`EntryFromRow` and `UpsertParams` in `convert.go`.

**Every expected type was right** (`make sqlc`): `SMALLINT` is
`pgtype.Int2`, a nullable `TEXT` is `pgtype.Text`, each nullable enum a
`Null…` struct. The option is `emit_enum_valid_method`. Both queries that
return a row name all 17 columns, so both return `db.Entry`.

**The trigger, measured:**
- it fires for `madam_app`, which holds no `TRIGGER` privilege and may not
  `EXECUTE` the function (`REVOKE ALL … FROM PUBLIC`): firing a trigger
  needs neither;
- on madam-dev, only `madam_app` and `postgres` hold anything on `entries`,
  and only `postgres` may run `set_updated_at()`. Supabase's API roles hold
  nothing.

**Surprise: a policy with `WITH CHECK (true)` changed nothing a test could
see.** As user A writing a row for user C, locally:

| Statement | Result |
|---|---|
| Plain `INSERT` | Stored |
| `INSERT … RETURNING` | Refused |
| `INSERT … ON CONFLICT DO UPDATE` | Refused |

Postgres also applies `USING` to a new row the statement can read back, and
`UpsertEntry` is both refused kinds. So `TestSchemaChecklist` now requires
`USING` and `WITH CHECK` to be **the same expression**, for every table:
behaviour proves `USING` (I3), and equality carries it to `WITH CHECK`. A
second new test, `TestBothListsNameTheSameTables`, makes `userTables` and
`tableGrants` agree.

**The tag lists are held against the migration:** `entries_test.go` takes
them from `fam` and checks each `CHECK` refuses what `fam` refuses.

**Both in-between states, run before the merge:** the migration's code on
schema version 3 passed; `main`'s code on version 4 passed the API's tests
(its `TestSchemaChecklist` failed by design, naming the unlisted table).
The madam-dev rehearsal also ran **before** the merge: a merged migration
can't be edited, so a Supabase-only failure found afterwards couldn't have
been fixed in the same file.

---

## 7. Hosting: Google Cloud Run

The API is packaged as a **container** and run by Google. It scales to zero when
idle and wakes on the next request.

**Region: `europe-west1` (Belgium)**, decided during setup. Cloud Run's free tier
is a dollar amount computed at **Tier 1** prices; Frankfurt (`europe-west3`) is a
**Tier 2** region, so the same free allowance buys fewer seconds there. Belgium is
Tier 1 and in the EU. At Madam's volume either region would stay free — Belgium
was chosen as the margin of safety, at the cost of slightly more distance to the
database (§5).

### Why Cloud Run

- The always-free monthly allowance, with **request-based billing** (the default):
  **180,000 vCPU-seconds, 360,000 GiB-seconds and 2 million requests**. It resets
  monthly rather than expiring, is aggregated per billing account, and is applied
  as a spending-based discount. Madam's expected use is a few hundred vCPU-seconds a
  month (*estimate*, not measured).
- Automatic HTTPS, no server administration, no certificate management.
- Containers are the industry-standard packaging format and a genuinely portable
  skill.

### What the free tier does *not* cover

Checked against Google's terms and pricing pages in October 2026.

- **Outbound data to Israel.** Cloud Run's free egress is 1 GiB per month **within
  North America** only. Traffic from Belgium to her phone is billed at Premium tier
  internet rates — about $0.12/GiB according to a secondary source; the exact rate
  for Middle East destinations is unverified. Even a pessimistic 50 MB a month is
  well under one cent.
- **Artifact Registry**, where the container images live: free up to **0.5 GB per
  billing account**, then $0.10 per GB per month. Every deploy adds an image and
  nothing deletes old ones automatically. **A cleanup policy keeping the last few
  images is part of the skeleton.**
- **Cloud Build** is billed separately. It is what `gcloud run deploy --source`
  uses behind the scenes. We build the image ourselves (locally or in GitHub
  Actions) and push it, so Cloud Build is not involved, and its API is not
  enabled. *Its free tier was not checked.*
- **Secret Manager** (enabled in 0c): $0.06 per active version per location per
  month, and $0.03 per 10,000 accesses. The free tier covers **6 active
  versions and 10,000 accesses** a month per billing account. **Disabled
  versions count as active; destroyed ones don't.** We use 4 versions since
  Slice 2 (§4; 2 before it), and
  Cloud Run reads the secret once per instance start, so this stays $0. Covered
  by the alert, not by the Cloud Run spend cap.
- **The contract.** Under the Google Cloud Terms of Service (§2.6), Google may
  change Cloud Run's fees at any time; the 30-day notice in that clause applies to
  Workspace-type products only. "Free" is a published price, not a contractual
  promise. The card on file is liable for whatever the bill says.
- **Inactivity termination** (ToS §8.4) needs 60 days with no network activity *and*
  no fees. Daily use and the keepalive job make it irrelevant.

### Cost guardrails (decided and created during setup)

**Budget alerts do not stop spending.** Google's own documentation says an
alerts-only budget does not cap usage — it sends an email. An earlier version of
this document treated "set a budget alert" as protection; it is only a smoke
detector, not a sprinkler. So we use both:

1. **Alerts-only budget, ₪15, on the whole billing account** (`global-alert`).
   Emails at 50%, 90% and 100% of actual spend, plus 100% of forecasted spend.
   It counts savings such as the free tier, so it watches the **real bill**.
   Covers every service, including the ones a cap cannot stop.
2. **Spend cap budget, ₪15, on Cloud Run in the project** (`cloud-run-spend-cap`),
   status **Configured**. When the estimated spend passes the amount, Cloud Run is
   **paused for the rest of the month** until the cap is lifted by hand. It
   resets automatically at the start of the next month.
3. **Minimum instances: 0.** A warm minimum instance is billed while idle — the
   most common way to accidentally pay for a quiet app.
4. **Maximum instances: 2.** The URL and repository are public, and bots will probe
   both. Capping instances caps how fast a flood of requests can spend money.
5. **Request-based billing** (the default). Instance-based billing charges for the
   whole lifetime of every instance and has different free-tier numbers.

The amounts are in shekels because the billing account's currency is ILS; ₪15 is
roughly $4 (exchange rate not checked at the time of writing), in line with the
"about $5" originally planned.

Accepted cost of the cap, chosen by Pe'er: **if it ever triggers, the app goes dark
for the first user** until it is lifted. A dark app is a far better failure than a
surprise bill, and the guardrails above make triggering it unlikely.

Known limits of the spend cap:

- It covers **one service in one project**, so Artifact Registry storage and egress
  are covered by the alert (1) only.
- It does not pause persistent resources such as stored images.
- Google's documentation says it uses **gross, estimated costs, excluding savings
  and credits** — so it counts usage *before* the free-tier discount. A ₪15 cap
  therefore means ₪15 of full-price Cloud Run usage, against an expected gross
  cost of a few cents a month: still a large margin. **Check the first month's
  billing report** to confirm in practice.
- Enforcement isn't instant, because cost reporting lags; a small overshoot past
  the amount can still be billed.
- To lift it: Budgets & alerts → **View spend cap details** → **Lift spend cap**.
  Cloud Run may take up to an hour to return. A budget can't be edited or deleted
  while its cap is enforced.

### As built in Phase 0b

The service is live at `https://madam-966460417479.europe-west1.run.app`. Every
setting below is a flag in `make deploy` (`Makefile`), so Git holds the
configuration and the Console is never used to change it. The exception, since
0c′, is IAM (who may call the app, who may deploy): one-time `gcloud` commands,
each recorded in this section.

**The image** (`Dockerfile`, at the repository root so 0e can add a frontend
stage). Two stages:

- Build: `golang:1.27.4-trixie`, an exact patch tag like the rest of the
  toolchain. The binary is static (`CGO_ENABLED=0`), with `-trimpath` and
  `-ldflags="-s -w"`.
- Runtime: `gcr.io/distroless/static-debian13:nonroot`. It has no shell and no
  package manager, but it does have CA certificates (needed for TLS to Supabase),
  timezone data, and the non-root user 65532 the container runs as. Rejected:
  `scratch` (we'd have to add the certificates and the user ourselves) and Alpine
  (a shell and a package manager are attack surface and CVEs to rebuild for).
- The compressed image is **4.2 MB**.
  *Since 0c* it is 5.28 MB (pgx); *since 0e*, **5.41 MB** in the registry
  (`94d9daf` added the `web` package and chi's compressor, +52 KB; `990685a`
  the embedded frontend, +72 KB). Still distroless, user 65532.
- *Added in 0e:* a third stage comes first, `frontend`, on
  `node:26.14.0-trixie-slim` (the version in `.nvmrc`; Debian, because the
  lockfile's native packages are the glibc ones). It runs `npm ci`, then the
  type check and `vite build`, and the Go stage copies its `dist/` into
  `internal/web/assets/`. Nothing else from it reaches the runtime image.
  `npm ci` there has no cache: 117 s on the laptop, and most of the extra
  CI time (§8.4).
- `.dockerignore` is an **allowlist** (`*`, then `!backend/`). `.env` can't
  enter the build context, so it can't end up in a pushed image. *Since 0e*
  it re-includes the frontend's sources file by file (so `node_modules`,
  `dist` and any `frontend/.env*` stay out; Vite inlines `VITE_*` variables
  into the public bundle), and excludes the laptop's own build in
  `backend/internal/web/assets/`, which would otherwise mix stale chunks in.
  A new frontend config file must be added there; forgetting it fails CI's
  image build.
- Base images are pinned by tag, not digest (the same readability choice as the
  Actions), and Dependabot proposes updates.

**Artifact Registry:** the repository `madam`, Docker format, in `europe-west1`
(the same region as Cloud Run, so pulls don't cross regions). Images are
`europe-west1-docker.pkg.dev/madam-512309/madam/server:<commit>`, never
`:latest`, because a moving tag hides which code is running. The cleanup policy
(`deploy/cleanup-policy.json`): **keep the 5 most recent versions, delete the
rest once older than a day.** A keep rule wins over a delete rule. Five images
is about 20 MB of the free 0.5 GB. Cleanup runs "within approximately one day",
per Google's docs. Deleting an image can't break the live app: Cloud Run
*"keeps this copy of the container image as long as it is used by a serving
revision"* and doesn't pull from the registry when it starts an instance. The
Container Scanning API, which is billed per image, stays off.

The policy is **enforced**, not in dry run. Dry run was skipped on purpose: with
fewer than six images the keep rule protects everything, so a dry run's log
would be empty and prove nothing. To change the policy, run
`gcloud artifacts repositories set-cleanup-policies madam --location=europe-west1 --policy=deploy/cleanup-policy.json --no-dry-run`.
**Pass `--no-dry-run` explicitly.** The help doesn't list it, but leaving out
`--dry-run` *keeps* the previous mode rather than turning dry run off.

**The Cloud Run service `madam`:**

| Setting | Value | Why |
|---|---|---|
| Service account | `madam-run`, **with no roles** | The default compute account has `roles/editor` on the project; code running as it could change almost anything. Each later phase grants only what it needs |
| Access | `allUsers` holds `roles/run.invoker`, set once by 0b's `--allow-unauthenticated`. No longer a deploy flag (0c′, below) | A phone browser must reach it. Authentication is the app's job (Slice 2) |
| Instances | min 0, max 2 | Cost guardrails, above |
| CPU / memory | 1 vCPU / 512 MiB (the defaults) | At 512 MiB the free tier's vCPU-seconds run out before its GiB-seconds, so less memory would save nothing |
| Concurrency | 80 (default) | With a maximum of 2 instances, a lower value only means 429s sooner |
| Request timeout | 30 s (default 300 s) | The server's own write timeout is 10 s; this caps what a stuck request can bill |
| Startup CPU boost | **off** | gcloud turns it on by default for new services, and it's billed. Measured without it |

**The database URL: Secret Manager** (Phase 0c).
- Two secrets, each replicated only in `europe-west1`:
  `madam-database-url` (the app's) and `madam-migrate-url` (for `make
  migrate-prod`, §6). Both are madam-prod's session pooler, ending in
  `?sslmode=verify-full`. **Since 0d they hold different roles:**
  `madam-migrate-url` the owner `postgres`, `madam-database-url` version 3
  the application role `madam_app` (user `madam_app.<project-ref>`). Versions
  1 and 2, both `postgres` URLs, are destroyed.
- `madam-run` holds `roles/secretmanager.secretAccessor` **on
  `madam-database-url` only**, bound on the secret rather than the project. It
  is still `madam-run`'s only permission anywhere, and nothing but the owner
  can read `madam-migrate-url`.
- `make deploy` passes `--set-secrets=DATABASE_URL=madam-database-url:3`. The
  version is **pinned** in the Makefile, so changing the value is a visible
  commit. With `:latest`, any new instance would pick up whatever was last
  added.
- Values are added by Pe'er in his own terminal, never through Claude, with no
  trailing newline and nothing in the shell history:

  ```
  read -rs DBURL && printf %s "$DBURL" | gcloud secrets versions add madam-database-url --data-file=- --project=madam-512309; unset DBURL
  ```

- After a change, **destroy** the old version, don't just disable it: disabled
  versions still count as active for billing. There's a second reason, found
  in 0d: `madam-run`'s access is bound on the *secret*, so it covers every
  version, and an old version stays readable by the app's identity until it's
  destroyed. Destroy it only once the new one is verified live, because
  until then, reverting the pin is the rollback.
- *Switching the role in 0d*, step by step: the migration PR; `make
  migrate-prod`; `\password madam_app` on madam-prod; version 3 added and
  checked with psql (`current_user` = `madam_app`, no `BYPASSRLS`) while the
  app was still pinned to `:2`; the code PR; then a PR moving only the pin, so
  that deploy changed nothing but the credential. A wrong password would not
  have stopped the revision from starting (the pool connects on first use), so
  the psql check before the pin move was the safety net. After the deploy,
  `pg_stat_activity` on madam-prod showed `madam_app` as the only client
  connection besides the checking session. The other `postgres` row was
  `pg_net`'s background worker (`backend_type` `pg_net 0.20.4 worker`, no
  `client_addr`, running since the database started), part of Supabase, not a
  connection.
- Rejected: a plain environment variable. The value would pass through a shell
  or `.env` at every deploy, and anyone with viewer access could read it in the
  revision's settings. 0c′ benefits too: CI deploys with the same, non-secret
  flag.

**`/api/health` runs a database query** and answers `503 database unavailable`
when it fails or takes longer than 3 s. The cause goes to the log, never to the
response. **It must never become a Cloud Run liveness probe**: a Supabase outage
would then restart containers that are working fine. The startup probe stays
Cloud Run's default TCP check. The server listens even when the database is
down; it refuses to start only on a missing or invalid `DATABASE_URL`.

**Where deploys come from:** in 0b and 0c, the laptop, with `make deploy`. It
refuses uncommitted or untracked files, then builds, pushes and deploys, with
the image tagged by commit hash. Docker authenticates with the developer's own
`gcloud` login (`gcloud auth configure-docker`), so no service-account keys
exist. **Since 0c′, every merge to `main` deploys itself** (below), and `make
deploy` is the fallback. A long-lived key in the secrets of a public repository
was rejected outright.

**Reserved paths.** Cloud Run never forwards paths starting with `/_ah/` or
"some paths ending with `z`" to the container, and Google recommends avoiding
all paths ending in `z` ([known issues](https://docs.cloud.google.com/run/docs/known-issues)).
Tested: `/healthz` returns Google's own HTML 404, not ours. The health endpoint
is therefore `/api/health`. The `/api/` prefix also separates the API from the
frontend routes added in 0e.

### As built in Phase 0c′: deploy on merge

Every push to `main` that passes CI deploys itself from GitHub Actions. No key
exists anywhere: GitHub vouches for the job, and Google checks what it says.

**How a merge becomes a deploy**

1. A PR is merged. `main` gets a new commit, and `ci.yml` runs on it.
2. The `ci` job tests that exact commit. Only if it passes does the `deploy`
   job start (`needs: ci`).
3. The `deploy` job asks GitHub for a signed **OIDC token**: a note saying which
   repository, branch, event and workflow file this run is. Only this job may
   ask (`id-token: write`).
4. `google-github-actions/auth` hands the note to Google. The **provider**
   checks GitHub's signature and the **attribute condition**. If both pass,
   Google returns a short-lived token.
5. With it, the job **impersonates** the service account `madam-deployer`
   (up to an hour).
6. The job runs `make deploy`, the laptop's own target: build, push, `gcloud
   run deploy`. The flags exist only there, so CI and the laptop can't drift.

**The words**

| Term | Here |
|---|---|
| OIDC token | GitHub's signed note about the running job. Lives for minutes; can't be forged |
| Workload identity pool | `github`: Google's container for outside identities. Accepts nothing by itself |
| Provider | `madam-deploy`, in the pool: "trust notes signed by GitHub Actions", plus the condition |
| Attribute condition | The rule a note must pass to be exchanged at all (below) |
| Service account | A Google identity for software. `madam-deployer` deploys; `madam-run` is what the app runs as |
| Impersonation | Acting as a service account through a short-lived token, instead of holding its key |

**The condition**, on the provider:

```
assertion.repository_id == '1425598027'
&& assertion.ref == 'refs/heads/main'
&& (assertion.event_name == 'push' || assertion.event_name == 'workflow_dispatch')
&& assertion.workflow_ref == 'peerbenmoshe/madam/.github/workflows/ci.yml@refs/heads/main'
&& assertion.runner_environment == 'github-hosted'
```

| Who tries | Refused by |
|---|---|
| A fork | `repository_id`: GitHub's number for this repository, never reused or changed by a rename |
| Any pull request, from a fork or not | `ref` (`refs/pull/N/merge`) and `event_name` |
| `pull_request_target`, which runs with `ref` = `main` | `event_name` |
| A push to another branch | `ref` and `workflow_ref` |
| Another workflow on `main` (0f's keepalive, say) | `workflow_ref` |
| A self-hosted runner (none exist) | `runner_environment` |

`workflow_ref` names the repository and the file, so renaming either refuses
deploys until the condition is updated: a safe failure.

*Tested before the first deploy (PR #11):* a temporary job asked for a token
from a push to the PR's branch, the same repository, file and event as a
deploy with only the branch different, and from the PR itself. Google refused
both: `unauthorized_client`, "The given credential is rejected by the
attribute condition." It doesn't say which clause failed.

**What `madam-deployer` may do.** Each role is bound on one resource; none is
at project level.

| Role | On | Means |
|---|---|---|
| `iam.workloadIdentityUser`, held by `principalSet://…/github/attribute.repository_id/1425598027` | `madam-deployer` | Jobs from this repository may become it. A second check on the repository, independent of the condition |
| `artifactregistry.writer` | repository `madam` | Push images and tags. Not delete |
| `run.developer` | service `madam` | Read and update (deploy) the service; also delete it. **Not** change who may call it: no `setIamPolicy` |
| `iam.serviceAccountUser` | `madam-run` | Start revisions that run as `madam-run` (`actAs`) |

It has **no secret permission**, and needs none: gcloud doesn't read secrets
when deploying (checked in its source), and every deploy since 0c′ has passed
`--set-secrets` without one. Only `madam-run`, which reads the secret at
instance start, needs access. `run.developer` bound on the service alone is
enough for a deploy (also measured). It has **no keys**:
`gcloud iam service-accounts keys list --iam-account=madam-deployer@madam-512309.iam.gserviceaccount.com --managed-by=user`
lists none. Never create one.

**What that means:** the deployer can run *any* image as `madam-run`, and
`madam-run` can read `madam-database-url`. Whoever can deploy can, in effect,
read the database. That's true of any deploy on merge. What guards it is the
condition plus `main`'s protection (a PR is required; no bypass).

**Public access is a binding, not a flag.** `allUsers` holds `run.invoker` on
the service, set once in 0b; it survives deploys. `gcloud run deploy
--allow-unauthenticated` re-sets that policy on *every* deploy, even when
nothing changes (gcloud's source), and `run.developer` may not, so CI would
warn every time. The flag was removed. To change who may call the app, use
`gcloud run services add-iam-policy-binding` or `remove-iam-policy-binding`
by hand, and record it here.

**Created in 0c′** (project `madam-512309`, number `966460417479`): the APIs
`iam`, `iamcredentials` (issues the impersonation token) and `sts` (exchanges
GitHub's note); the pool, the provider, `madam-deployer`, and the four bindings
above.

**Measured** (the first three automatic deploys, 5 November 2026, PRs #11, #10
and #12): each went live with the image tag equal to the merge commit, and the
audit log names `madam-deployer` as the deployer. Merge to live took about **2
minutes**: `ci` about 1 minute, then `deploy` about 1 minute, of which `gcloud
run deploy` is about 50 s. A change to `tools/go.sum` empties CI's Go cache,
so that run's `ci` took 4 minutes. GitHub identifies a run of this repository
with its newer ID-based subject,
`repo:peerbenmoshe@100029602/madam@1425598027:ref:refs/heads/main`.

| Decision | Choice | Why | Rejected |
|---|---|---|---|
| Identity | Through the service account `madam-deployer` | One place to see and revoke what deploys may do; readable audit logs | Direct federation, roles on a `principalSet` (the auth Action's README now prefers it, to avoid service accounts and their keys; ours has none) |
| Gate | A `deploy` job in `ci.yml`, `needs: ci` | Tests the merged commit itself: the `ci` check isn't strict, so a PR may be behind `main` | A separate workflow on `workflow_run`: it runs the newest `main`, not the tested commit, and is one more event that can go missing |
| One set of flags | CI runs `make deploy` | Drift is impossible | Copying the flags into the YAML |
| gcloud in CI | The runner's preinstalled one (590.0.1 when built) | One dependency fewer; unpinned like the laptop's | `setup-gcloud` with a pinned version, bumped by hand |
| Concurrency | Runs on `main` queue, never cancelled | A deploy isn't cut off midway; the newest waiting run wins | Cancelling everywhere |
| A run that never starts | "Run workflow" (`workflow_dispatch`) on `main` | A merge-to-main run did go missing in 0a; now that would be a missing deploy | Waiting for it to happen again |
| Fallback | `make deploy`, refusing anything but a clean, latest `main` | Actions can be down. The guard stops branch deploys: 0c's live image was `93c33e9`, a branch commit, because squash merging makes a new hash | No guard; no fallback |
| Migrations | Still from the laptop (§6) | The owner credential stays out of GitHub's reach | Running them in the workflow |

**When something goes wrong**

- *A merge started no run.* `gh run list --workflow ci.yml --branch main
  --limit 3` (with `--workflow`: Dependabot's runs share the branch and can
  fill an unfiltered list). If the
  merge commit has no run: Actions → CI → **Run workflow** on `main` (or
  `gh workflow run ci.yml --ref main`). If Actions itself is down: `make
  deploy` from an up-to-date `main`.
- *The deploy job failed.* The old revision keeps serving. If the auth step
  says the token was rejected by the attribute condition, the run wasn't
  `ci.yml` on `main` by push or dispatch. A "permission denied" during `make
  deploy` points at a role above. After fixing something outside Git (IAM),
  use **Re-run failed jobs**.
- *"deploy: only the latest commit on main".* A newer merge landed while this
  run waited; that merge's run deploys it. Nothing to fix.
- *Stop all deploys now:* `gcloud iam service-accounts disable
  madam-deployer@madam-512309.iam.gserviceaccount.com --project=madam-512309`
  (`enable` undoes it).
- *Roll back:* revert the PR on GitHub. Merging the revert deploys the previous
  code. Sending traffic to an old revision by hand would leave the live app
  different from `main`.
- *What's live?* `gcloud run services describe madam --region=europe-west1
  --format='value(spec.template.spec.containers[0].image)'`. The tag should be
  `git rev-parse --short origin/main`.
- *Who deployed?* The **Admin Activity** audit log, which records who asked
  for each change:
  `gcloud logging read 'logName="projects/madam-512309/logs/cloudaudit.googleapis.com%2Factivity" AND protoPayload.methodName:"ReplaceService"' --limit=1 --format='value(timestamp,protoPayload.authenticationInfo.principalEmail)'`.
  Cloud Run's `system_event` log also mentions `ReplaceService`, but it has
  no caller.

### Considered and rejected: Starter Tier

Google's new Starter Tier runs apps with no billing account at all, under separate
terms. It does not fit: it is offered only through Google AI Studio deployments,
regions, IAM, quotas and enabled APIs are fixed by Google, no other APIs can be
enabled in the project, and its terms limit it to business, trade or professional
use. Our own Dockerfile and deployment pipeline need a standard project.

### Costs and unknowns

- A Google Cloud account with a card on file is required.
- **Cold start** on the first request after idle. *Measured in 0b* (4 samples,
  22 October 2026, before any database code), replacing the assumption of "a
  second or two":

  | Measure | Cold | Warm |
  |---|---|---|
  | End to end from the laptop in Israel (`curl`) | 0.67–0.98 s, median 0.81 s | ~0.21 s |
  | Inside Google (request log `httpRequest.latency`) | 0.15–0.37 s | ~2 ms |
  | Container start (`container/startup_latencies` metric) | 181–230 ms (3 of 4 samples appeared in the metric) | n/a |

  An instance shut down 15 minutes after its last request, every time; the
  proof was our own `shut down cleanly` log line. Startup CPU boost was off.

  *Re-measured in 0c* (4 samples, 4 November 2026, same method), with
  `/api/health` now running a query on madam-prod:

  | Measure | Cold | Warm |
  |---|---|---|
  | End to end from the laptop (`curl`) | 0.82–1.11 s, median 0.87 s | ~0.25 s (median of 12) |
  | Inside Google (`httpRequest.latency`) | 0.26–0.48 s, median 0.26 s | 14–16 ms |
  | Container start (`container/startup_latencies`) | 28–303 ms (4 of 4) | n/a |

  The container start didn't grow, because the pool connects on first use. The
  cold *request* gained about 0.05–0.1 s: opening the first connection to
  Frankfurt (TCP, TLS, authentication) takes a few round trips. A warm request
  gained about 12 ms, one round trip.

  **Idle shutdown isn't always 15 minutes.** Three instances shut down after 15
  minutes, but one shut down **7 seconds** after its last request. Fifteen
  minutes is typical, not guaranteed, so a cold start can come sooner than
  expected.

  *Re-measured in 0e* (6 samples, 6 November 2026, same method), with the
  frontend embedded in the binary. Four samples were a cold `/api/health`,
  comparable with 0c; two were a cold page (`/`), which doesn't touch the
  database:

  | Measure | Cold `/api/health` | Cold `/` | Warm |
  |---|---|---|---|
  | End to end from the laptop (`curl`) | 0.87–1.33 s, median 1.03 s | 0.88 s, 1.00 s | ~0.22 s |
  | Inside Google (`httpRequest.latency`) | 0.26–0.70 s, median 0.35 s | 0.33 s, 0.33 s | n/a |
  | Container start (`container/startup_latencies`) | 20–249 ms (6 of 6, both kinds) | | n/a |

  After the cold page, the script (69 KB gzipped) took 0.28–0.29 s more.
  **The embedded frontend doesn't slow the start**: container start is in
  0c's range, and the files are only read when requested. The `/api/health`
  median rose 0.16 s, but the ranges overlap, and the two slow samples
  (0.44 s and 0.70 s inside Google) had normal container starts. So the extra
  time came after the start; our guess, not measured, is the first connection
  to Supabase. Four samples can't tell that from noise.
- Custom domains may need extra setup depending on region.

### Rejected

| Option | Why not |
|---|---|
| AWS App Runner | Since Jul 2025 new accounts get $100–$200 in credits that expire after 6 months or when spent — not free-forever. AWS also has well-known billing traps (data transfer, NAT gateways, idle IPs). Legitimate if the AWS line on a CV matters more than the bill. |
| Azure Container Apps | Works; $200 trial credit for 30 days plus partial free grants. No advantage over Cloud Run here. |
| Fly.io | Simple, no cold starts, ~$2/month. No free tier for new accounts since Oct 2024. Good runner-up. |
| Render (free) | Free web services sleep after 15 minutes and take 30–60 s to wake — she would hit that nearly every morning. Paid is $7/month. |
| Railway | No free tier; Hobby from $5/month. |
| VPS (Hetzner, ~€4.59/mo) | Most learning, most ops work: OS updates, TLS, restarts. Too much surface for a first project. |

AWS Lambda was considered and rejected: it needs an adapter layer and changes how
the app is structured.

**Build a container image from day one** — that is the portability insurance.
Moving hosts later means pointing a new platform at the same image and copying the
environment variables (hours, mostly DNS and config).

---

## 8. Frontend

### 8.1 Framework: React (TypeScript)

Chosen for the largest ecosystem (charting libraries, component libraries), the
strongest CV value, and because the Figma-to-code tooling is built around it.
Pe'er explicitly does not intend to master the frontend right now, so the steeper
learning curve is not a factor.

Rejected: **Svelte** (genuinely pleasanter to learn and write, smaller ecosystem)
and **Vue** (a middle ground, no decisive advantage here).

### 8.2 Styling: Tailwind

Style classes written directly in the markup; currently dominant, and it pairs
naturally with **design tokens** — named variables for every colour, font and
spacing value instead of hardcoded ones.

**Tokens are a deliberate investment**: if a redesign ever happens, named tokens
make it a reskin rather than a rewrite. Changing the palette is then editing a
handful of variables.

**Palette: HotPink `#FF69B4`** (chosen by Pe'er at step 4), on a light background.

Measured contrast, so the limits are known rather than guessed:

- HotPink on white is about **2.6:1**, and lower on cream.
- WCAG asks for **4.5:1** for normal text and **3:1** for graphical objects such as
  chart lines.
- Dark text **on** a HotPink fill is about **7.9:1**, comfortably above both.

So HotPink works as a **fill**: buttons, dot fills, cycle-start markers, accents.
It does **not** work for thin elements on a light background — body text and the
temperature line need a much darker tone to stay readable on a phone at 07:00.

This is an arithmetic limit, not a taste judgement; the taste judgement is the
first user's, and tokens make it cheap to revise.

*As built in 0e:* Tailwind 4's tokens live in one `@theme` block in
`frontend/src/index.css`, and Tailwind's own colour palette is switched off
(`--color-*: initial`), so only the names below exist and `bg-pink-400` is not
a class. Recomputed with the WCAG formula on 6 November 2026; the "7.9:1"
above is pure black on HotPink.

| Token | Value | Use | Contrast |
|---|---|---|---|
| `accent` | `#FF69B4` | fills only | 2.65:1 on `surface` |
| `ink` | `#1A1A1A` | text, borders | 17.4:1 on `surface`, 6.6:1 on `accent` |
| `muted` | `#595959` | secondary text | 7.0:1 on `surface` |
| `surface` | `#FFFFFF` | background | n/a |

Cream would lower every pair, so the background is white. No web fonts: the
system font stack, so nothing is fetched from another origin. Seen working on
Pe'er's phone; the first user's check remains before Slice 6.

*Revised in the design step (8 November 2026).* Pe'er approved a design on a
clickable mock (`design-brief.md`; §11 below). Three things above change:

- **Eleven tokens instead of four,** with the neutrals tinted toward plum.
  The names `accent`, `ink`, `muted` and `surface` stay. `ink` becomes
  `#2B1726` (16.8:1 on `surface`, 6.3:1 on `accent`) and `muted` `#6E5866`
  (6.5:1). A new `berry`, `#A0185A` (7.6:1), carries the temperature line
  and links, which HotPink can't. HotPink stays, as a fill only. The full
  table with contrast is `design-brief.md` §3. The `@theme` block changes in
  the design foundation step (`build-order.md` §4).
- **A web font, self-hosted:** Atkinson Hyperlegible Next, chosen for
  legibility at 07:00. This reverses "no web fonts". That rule existed so
  that nothing is fetched from another origin, and self-hosting keeps it:
  the files are embedded in the binary like the rest of the frontend, so the
  CSP stays `'self'`. The cost is the files' size, not yet measured. Where
  the files come from (an npm package, or committed `.woff2` files) is open
  until that step (`design-brief.md` §10).
- **Light only in v1.** There is no dark theme.

### 8.3 Charting: Recharts (decided at step 4)

**Correction to this document.** An earlier version of this section said
"everything unusual in our spec comes down to custom dot rendering." That was
wrong. The dots are the easy part; the line is where the real constraint is.

What Recharts handles straightforwardly:

- **Hollow rings** for disturbed readings — the `dot` prop accepts a custom
  component, so each point decides whether it draws filled or hollow.
- **Ghost dots** — a second series carrying the raw value, faded, toggled by a
  boolean.
- **Cycle-start lines** — `<ReferenceLine x={date} />`, positioned by data value
  and resize-safe.
- **Tappable dots** — the custom dot component carries its own click handler,
  which is more reliable than the library's dot-event history suggests.
- **Date + cycle day on the X axis** — a custom tick renderer.

**The actual constraint.** `spec-v1.md` §9.2 needs two different behaviours for a
day with no plotted value: a **disturbed** reading is stepped over and its
neighbours connect, while a **missing** day is a true gap. Recharts controls this
with `connectNulls`, a single boolean per line — all holes bridged, or none. There
is no per-point version.

**Chosen solution:** compute the connected runs in the frontend and render the
line as **separate segments**, one per run. Explicit, no tricks, nothing hidden.

Rejected alternatives:

- Giving disturbed days an interpolated value so the path passes through where it
  would have gone anyway. Fewer moving parts, but it only works with straight
  segments rather than curves, the edges (disturbed day beside a gap, or at the
  range boundary) need special care, and it is a trick in a project whose point is
  understanding.
- **visx**, where you build the path yourself and the question never arises — at
  the cost of writing most of the chart by hand. The fallback if Recharts fights
  back.

**Build the graph early**, immediately after the walking skeleton, with fake data.
It is the centrepiece and the only part with a known sharp edge; meeting that edge
while the codebase is small keeps a swap to visx cheap.

### As built in the graph spike (8 November 2026)

**Verdict: Recharts stays.** It passed all six criteria for switching to visx,
which were fixed before looking. The code is on the branch `spike/graph`
(commit `b20b2a1`), pushed but never merged. `main` has no Recharts until Slice
6, which looks the version up again on the day.

**Package.** `recharts` **3.10.1**, released 25 July 2026; nothing stable since
(3.11 is canary). Its peers are `react` and `react-dom` (React 19 is in range)
and **`react-is`**, so `react-is` **19.3.1**, matching React, is added
explicitly. Left to npm, the peer would sit in the lockfile only.

Together they add **39 installed packages**:
- 11 `@types/*` (types only, never in the browser);
- 11 d3 pieces through `victory-vendor`;
- the Redux Toolkit stack (Recharts 3 keeps each chart's state in a small
  store);
- small helpers.

`npm audit` found nothing new, and 0 in runtime packages.

| # | Criterion for visx, fixed in advance | Result |
|---|---|---|
| 1 | The line as segments, from documented components and props only | **Pass**: one `<Line connectNulls>` per run |
| 2 | No loosening of the CSP | **Pass**: 0 violations in every state, under the real headers, in Windows Chrome, Android Chrome and iPhone Chrome (WebKit). A negative control, a deliberate `style` attribute, showed exactly 1 each time |
| 3 | Edge cases E1–E18 render as `fam-rules.md` §7 and `spec-v1.md` §9.2 say | **Pass** (below) |
| 4 | Taps: ≥ 9 of 10 at the 14-day default, on both phones | **Pass**, per-dot: Android 9/10 on a dot and 10/10 on a ghost; iPhone 10/10 and 10/10. Alternating taps on neighbours 22 px apart all landed as aimed |
| 5 | Recharts adds ≤ 150 KB gzipped | **Pass**: script 69.2 → 175.9 KB gzipped (**+106.7**, spike page included); 221 → 588 KB raw |
| 6 | Every colour a token | **Pass**: the computed fill and stroke of every painted shape is one of the four tokens |

**How each piece is done**

- **The line.** `lineSegments(days)` walks the visible days in date order:
  - a day with **no temperature** (no entry, or an entry without one) closes
    the current run;
  - a **disturbed** day is skipped, and the run stays open;
  - any other day joins the run.

  Run *k* puts its value in a field `sK` on its own rows only. Each run is drawn
  by `<Line dataKey="sK" connectNulls dot={false}>`. `connectNulls` is safe
  inside a run, because the only blanks there are disturbed days.

  There is **one row per calendar day**, missing days included, so the
  category axis is a true calendar and a `ReferenceLine` can sit on a gap. A
  one-day run draws no line; the dot layer still draws its dot.
- **Dots.** A dots-only `<Line stroke="none" dot={fn}>` draws them:
  - a **solid dot**: accent fill, ink outline;
  - a **hollow ring**: surface fill, 2 px ink outline;
  - a **ghost**: another dots-only line underneath, muted at 50 % opacity,
    smaller.

  Recharts calls the dot function for every row, with `cy` undefined where
  there is no value, so the function returns nothing there. Dots are clipped to
  the plot area, so the X axis has 10 px of padding to keep edge dots whole.
- **Cycle starts.** A `ReferenceLine` per start, dashed **ink**, with an
  accent-filled triangle on top as its `label`. A 1 px line is a thin
  element, and accent is 2.65:1, below the 3:1 that graphics need (§8.2), so
  accent is used only on the fill.
- **X tick.** A custom tick function draws the date as `d/m` (an assumption;
  the spec names no format) over the cycle day, `?`, or blank. Labels are
  thinned to about 32 px each. On a phone that's every day at 14 days, every
  3rd at 30, and every 7th at 90.
- **Taps.** Each dot and ghost has an invisible **48 px hit circle**, in a layer
  *under* the visible marks, and the marks themselves are clickable too. So a
  tap on a mark gets that mark, even where a neighbour's circle overlaps it.

  Rejected: a chart-level click that reads Recharts' active index. Recharts
  processes moves once per animation frame (`throttleDelay: 'raf'`). On a
  touch screen the click therefore runs before the frame that updates the
  index, and gets the **previous** tap's day. It misfired on Android. If column
  taps are ever wanted, compute the day from the tap's x position.
- **Colours.** Elements Recharts draws get the token as an attribute,
  `stroke="var(--color-ink)"`, which browsers resolve. Our own SVG uses
  Tailwind classes (`fill-accent`, `stroke-ink`).
- **CSP.** Recharts writes styles only through the DOM: its text-measuring
  element uses `Object.assign(el.style, …)` (`util/DOMUtils.js`). Its line
  animation writes `stroke-dasharray` as an SVG attribute. Neither is
  inline style in the CSP's sense, so `style-src 'self'` stays as it is.

**Edge cases checked** (fake data, 90 days):
- **Line:**
  - E1: the line bridges one disturbed day.
  - E2: it bridges two in a row.
  - E3, E4: a gap at one missing day, and at three.
  - E5: an entry without a temperature is a gap.
  - E6: normal, disturbed, missing, normal does **not** connect.
  - E7: a lone reading is a dot with no line.
- **Window edges:**
  - E8: a disturbed first day is a ring at the left edge, and the line starts
    on day 2.
  - E9: the last day's dot is whole at the right edge.
- **Ghosts:**
  - E10: T1 shows a dot at 36.55 and a ghost at 36.62, only with ghosts on.
  - E11: T3 has no ghost.
  - E12: a disturbed early reading shows a ring at 36.45 and a ghost at 36.40.
- **Cycles:**
  - E13: a cycle start on a day with no entry draws its line over a gap.
  - E14: cycle days 41 and 42 appear in the ticks.
  - E15: days before the first start show blank, or `?` with an unknown start.
- **Values and units:**
  - E16: a 38.90 fever is a ring, and the axis stretches to fit it.
  - E17: the axis, dots and popup switch to °F, and 36617 shows as 97.91 °F.
  - E18: a disturbance tag on a day without a temperature is a gap, not a
    ring.

E6 and E18 are **readings**, not rules; `fam-rules.md` doesn't name these
cases. In E6, the bridge would have to cross a missing day. In E18, there is
no reading to step over.

**For Slice 6**
- **Density.** At 90 days a phone has about 4.7 px per day against 9 px dots, so
  the dots merge into a band. Dot size must shrink with the range. Beyond about
  14 days, no tap target can be 48 px wide, whatever the library. A tap then
  means "nearest day", which is a spec question (for example, ‹ › in the
  popup).
- **Animation.** Recharts' draw-on animation runs in real browsers, but stayed
  on its first frame in headless Chrome, which leaves the lines invisible.
  Automated screenshots need `isAnimationActive={false}`. Whether to animate
  at all is a design choice.
- **The window's edge.** Segments are computed inside the visible window. So
  when the day before the window has a reading, the line doesn't enter from the
  left edge.
- **Bundle.** Vite now warns about a chunk over 500 KB. Code-splitting the
  graph is an option, not a need.
- **Testing on a phone.** WSL here is NAT-networked, so phones reached the
  laptop through a temporary Windows port proxy and a firewall rule limited to
  the local subnet. Both were removed afterwards. Headless Chrome on Windows
  won't go narrower than 504 px, so phone widths need a real phone.

### 8.4 Delivery: embedded in the Go binary

TypeScript is a build-time language: the build produces plain HTML, JS and CSS.
Go's `//go:embed` then packs those files into the compiled binary, giving **one
artefact, one URL, and no cross-domain (CORS) configuration**.

During development the frontend dev server runs separately for fast reloads;
embedding happens only in the real build.

Rejected: a separate static host (Cloudflare Pages, Netlify). It would show the
page shell instantly even during a cold start, but costs two deployments and CORS
setup. Reversal later is roughly an afternoon.

### As built in Phase 0e

**How a page reaches the phone**

1. `make frontend` (or the Dockerfile's `frontend` stage) runs `tsc -b`, then
   `vite build`, which writes `frontend/dist/`: `index.html` and
   content-hashed files in `assets/`.
2. The build is copied into `backend/internal/web/assets/`. `go:embed` can't
   reach `../frontend`, because a pattern may not contain `..`. That
   directory is gitignored except an empty, committed `.gitkeep`.
3. `//go:embed all:assets` (`internal/web/web.go`) packs it into the binary.
   `all:` also takes names starting with `_` or `.`, which Go otherwise
   skips; Rollup can emit `_`-prefixed chunks.
4. The router sends `/api/*` to the API and every other `GET` or `HEAD` to
   `web.Handler`, which serves the files.

**Toolchain**, every version exact, looked up on 6 November 2026: Node
**26.13.0** (Active LTS since 28 October 2026; 24 went to maintenance on 20
October) with npm 11.20.0, Vite 8.3.6, React 19.3.1, TypeScript **6.0.3**,
Tailwind 4.3.4, ESLint 10.14.0 with typescript-eslint 8.72.1 and
eslint-plugin-react-hooks 7.1.1, and Prettier 3.9.10. That's 14 direct
packages and 175 installed (`frontend/package.json`).

| Decision | Choice | Why | Rejected |
|---|---|---|---|
| Pinning Node | `.nvmrc` (read by nvm and by CI's `setup-node`) and the Dockerfile's exact `node:26.14.0-trixie-slim`. CI fails if they differ; `make check-node` refuses any other local Node | The laptop, CI and the image run the same Node, which is stricter than Go, where CI takes the newest 1.27.x. Dependabot updates the Dockerfile but not `.nvmrc`, so the failing check is the reminder to update both | A Docker `ARG` from `.nvmrc` (Dependabot can't see it); `engines` + `engine-strict` (a third copy); corepack (no longer shipped since Node 25) |
| Packages | npm with `package-lock.json` and `npm ci`; `frontend/.npmrc` sets `save-exact` and `ignore-scripts` | Nothing extra to install or pin. No package runs code on install, the usual route of npm worms. Verified: install and build need no scripts | pnpm (one more tool to pin), Yarn |
| TypeScript | 6.0.3, not 7.0.2 (`latest`) | typescript-eslint, canary included, requires `typescript <6.1.0`, and its TS 7 issue is open. Vite's template has moved to TS 7 with oxlint; that would lose type-aware lint. Dependabot holds TS majors back | TS 7 + oxlint, which would also contradict §12 |
| Lint and format | ESLint flat config: `@eslint/js` recommended, typescript-eslint `recommendedTypeChecked`, react-hooks recommended; Prettier with defaults | Type-aware rules catch bugs the compiler doesn't. A missing `void` on a promise was flagged as `no-floating-promises` (tried on purpose) | `eslint-plugin-react-refresh`, `globals`, `eslint-config-prettier`, `prettier-plugin-tailwindcss`: each optional, none needed |
| Tailwind | 4, through `@tailwindcss/vite`; tokens in CSS (§8.2) | No JS config, no PostCSS | Keeping the default palette beside ours |
| Recharts | 3.10.1 with `react-is` 19.3.1, both exact, installed in Slice 6 (6 December 2026) in a PR of their own: 39 packages added, none changed, none with an install script, the count the spike measured (§8.3). Absent in 0e | 0e had no chart, and the spike was throwaway. Alone in its PR so the lockfile diff is reviewable; the bundle was byte-identical until a page imported it | Adding it in 0e, before anything used it |
| No build yet | A committed `.gitkeep`. `go build`, `go test` and golangci-lint work on a fresh clone; pages then answer `503 frontend not built`, `/api/` works, and startup logs a warning | Production can't ship that state: the image always builds the frontend, and CI's smoke test checks for the real page | A build tag (two code paths); nothing committed (a fresh clone doesn't compile); Vite writing into `assets/` (deletes `.gitkeep`) |
| Routing | `/api` is a subrouter with its **own NotFound** (plain 404). `GET`/`HEAD /*` goes to the frontend: a file is served as itself; a missing name with an extension, or anything under `/assets/`, is 404; any other path gets `index.html` (client-side routes). Hidden names are 404, paths are cleaned first, and directories are never listed | An unknown API path must never be `200 text/html`: clients and monitoring would read it as success. **chi gives a mounted router its parent's NotFound when it has none of its own** (`mux.go`), so a top-level fallback would silently cover `/api/typo`. Breaking it on purpose made 7 router tests fail. A missing chunk gets 404 so an old tab fails clearly instead of receiving HTML as script | The page as the top-level NotFound |
| Caching | `/assets/*`: `public, max-age=31536000, immutable`. Everything else on the page side: `no-cache`. `/api/*`: `no-store` | Hashed names never change content. `index.html` must be checked on every load to pick up a deploy. API responses will carry health data, and setting `no-store` on the subrouter means no route can forget it | ETags (embedded files have no modification time; `index.html` is 0.4 KB) |
| Compression | chi's `middleware.Compress` on the frontend only; byte ranges ignored | The script is 221 KB, 69 KB gzipped, and egress to Israel is billed. No new dependency. A range of a compressed body would be wrong | Compressing `/api` (BREACH-style risk once responses carry secrets) |
| Security headers | On every response: a CSP of `'self'` only (no inline script or style; `object-src`/`base-uri` `'none'`, `frame-ancestors 'none'`), `nosniff`, `Referrer-Policy: no-referrer`, a `Permissions-Policy`, `COOP same-origin` | A strict CSP is easiest to keep when nothing yet needs loosening; the built page has no inline code. No HSTS: `.app` is HSTS-preloaded as a whole TLD | Adding headers in Slice 2 |
| `make dev` | Builds the server, runs it in the background, runs Vite in the foreground; a `trap` stops the server when Vite exits. Vite (`:5173`) passes `/api/` to `:8080`, so the browser sees one origin, as in production | One command, no dependency. Tested: Ctrl+C stops both, and so does Vite dying alone | `trap 'kill 0'` (also kills make itself); `go run` (`$!` would be the go tool, not the server); `concurrently`; two terminals |
| Smoke test | `deploy/smoke-test.sh BASE_URL`: the page, a deep link, the script (type, `immutable`, gzip), `/api/health` (`no-store`), 404 for `/api`, `/api/`, `/api/nope`, `/api/health/extra`, a missing chunk, `/favicon.ico`, `/.gitkeep`, and the CSP. CI runs it on the image; it also checks production by hand | Tests the real image as deployed, not only the handlers | Unit tests only |

The page itself (`frontend/src/App.tsx`) asks `/api/health` with `no-store`
and a 5 s timeout and shows `ok`, the server's own reason (`database
unavailable`), or "can't reach the server", with a "Check again" button. It
is mobile first: a single column, `max-w-md`, and a 48 px tap target. There is
no router yet.

**Measured** (6 November 2026):
- Bundle: 221 KB of script and 6.8 KB of CSS; **69 KB and 2.2 KB gzipped**.
  The build is reproducible: the script's hashed name was the same on the
  laptop and in CI.
- Image: see §7 (+72 KB compressed).
- CI: the `ci` job went from about 1½ to about 3 minutes (npm install 45 s on
  an empty cache; the image build 71 s, up from about 30 s, because `npm ci`
  inside Docker has no cache). The deploy job builds the image too, so
  **merge to live took about 4½ minutes**, up from about 2.
- Production: the smoke test passed 14/14 at the public URL; the page and a
  deep link work, reload included, on Pe'er's phone.

**Known and accepted:** `npm audit` reports one moderate advisory,
GHSA-g3hv-75wg-m249 (`minimatch` <11.0.1, a denial-of-service through glob
patterns). It is pulled in only by ESLint and typescript-eslint, a dev tool
matching patterns we write, and never reaches the browser. The fix exists only
in `minimatch` 11, and both packages require `^10`. Dependabot's security
update concluded "update not possible" for the same reason. Its alert stays
open and should close by itself once the fix reaches `main`, as 0c′'s `cel-go`
alert did. npm's suggested "fix" is a downgrade to ESLint 9.
*Resolved 28 November 2026:* ESLint 10.15.0 and typescript-eslint 8.73.0
accept `minimatch` 11. Dependabot's weekly update (#65, through the 7-day
cooldown) brought `minimatch` 11.0.9, and the alert closed itself seven
seconds after the merge, as expected.

**Expected to change, not yet verified:**
- ~~`connect-src` gains the Supabase URL in Slice 2, if the browser calls
  Supabase Auth itself.~~ **Done in Slice 2:** it does, and `connect-src` is
  `'self'` plus the project, built from `SUPABASE_URL` (§4).
- ~~`style-src` may need loosening if the spike finds Recharts writing `style`
  attributes as markup.~~ **Settled by the graph spike:** it doesn't. Recharts
  writes styles through the DOM, as React's `style` prop does, which CSP
  allows; 0 violations on three browsers (§8.3).
- HSTS arrives with a custom domain.
- TypeScript 7 arrives once typescript-eslint supports it.

### Decided in the Slice 3 plan (14 November 2026): the onboarding screen

Decisions only; "as built" follows. The screen itself is sketched in
`design-brief.md` §10.

- **Onboarding has no address of its own.** At `/`, a signed-in person sees
  onboarding or the app according to `onboarded_at` in `GET /api/me`. So it
  can't be skipped by typing an address, a reload lands on the right screen,
  and there are no redirect rules. One component owns the account's state
  (loading, failed, not onboarded, onboarded); the placeholder page stops
  asking for it itself. Rejected: `/onboarding` with redirects (a guard in
  each direction, each waiting for `/api/me` first).
- **A 409 `already_onboarded` means "go on":** the page asks `/api/me` again
  and shows the app. It happens when she finished on another device, or
  tapped twice.
- **Its words are in `frontend/src/lib/onboardingText.ts`**, with tests, like
  `authText.ts`: every string on the screen, what is wrong with the form,
  and what each API `code` means for her.
- **The page's today** is the device's calendar date (§3), read from the
  local year, month and day, never through UTC.
- **The lower limit on the date is checked when she submits, not by the date
  box.** *Assumption, to check in the browser:* on a computer, typing a year
  digit by digit passes through year 0002, which a `min` on the box would
  refuse, putting the old value back in the middle of her typing.
- **`lib/api.ts`** gains a `post`, and `ApiError` carries the `code` and
  `field` of §3's error shape.

**How it is checked in a browser** (`deploy/browser-check/`, as in §4):

| Option | For | Against |
|---|---|---|
| Staged only: a made-up session in storage, and the script answers `/api/me` and `/api/onboarding` itself | No account and no email. It reaches the 409, a 422, a lost connection and a slow answer, and it reads the exact JSON the page sends | The page never meets the real server |
| A real test account only | A real token, server and database | One run per account without a reset, and it can't produce the error states |
| **Both** | Staged for every state of the screen, and one real pass: log in, onboard, reload, still past onboarding | A test account on madam-dev, which Pe'er creates once |

The real pass runs against `make docker-run`, so the identity is madam-dev's
and the rows are in the local container. The run first deletes that one
user's rows there, as the owner. The account's email, password and id are in
`.env`, added by Pe'er; a Makefile target hands them to the script
(*how they reach Windows' Node is to verify*).

### As built in Slice 3 (14 November 2026, PRs #48 and #50)

Built as decided.

| Piece | File | What it does |
|---|---|---|
| The words and rules | `lib/onboardingText.ts` | Every string, `onboardingProblems` (what is missing), `onboardingBody` (the exact JSON), `onboardingFailure` (what each of the server's codes means for her). No React |
| The screen | `pages/OnboardingPage.tsx` | Lays those out and sends the answer |
| Which screen | `App.tsx`, `SignedIn` | Reads `GET /api/me` once: onboarding, or the app. Keyed by the user's id |
| The placeholder | `pages/HomePage.tsx` | Only draws. Also where she lands when her account can't be read, with "Try again" and "Log out" |
| Our API | `lib/api.ts`, `lib/apiError.ts` | A `POST`. `ApiError` carries `code` and `field`; the server's `message` is dropped, so it can't reach the screen |
| Today | `lib/date.ts` | `todayISO()`, from the device's local year, month and day; `EARLIEST_DATE` |
| Times | `lib/time.ts`, `components/TimeBox.tsx` | `design-brief.md` §5 and §9 |
| Log out | `lib/useLogOut.ts` | Shared by both signed-in screens |

- **The page's rule for a time is the server's.** `isTimeOfDay` runs the
  same rows as `fam.ParseMinutes` (`fam-rules.md` §12.10). That is a rule
  about spelling, checked twice so she is told next to the field; it is not
  domain logic (§1.3).
- **The date's lower limit is checked on submit,** as planned. In the staged
  check the box accepts year 0002 and the form then refuses it with both
  limits. What a `min` on the box would have done to real typing on a
  computer was not tried.
- **Cost:** the script is 355.05 kB (101.98 kB gzipped), from 348.7 kB
  (100.2 kB) at the end of Slice 2. No dependency was added.
- **Frontend tests:** 44, from 18.

**The browser checks** (`deploy/browser-check/`), four scripts, **150
checks**, all against the built image:

| Script | Checks | Staged? |
|---|---|---|
| `auth-screens.mjs` | 65 | In part. Six are new, for the time box |
| `auth-first-use.mjs` | 31 | In part |
| `onboarding.mjs` | 42 | Entirely: the session, both endpoints' answers, the clock and time zone |
| `onboarding-real.mjs` | 12 | Not at all |

- **How answers are staged:** Chrome's debugging protocol pauses a request
  the page makes (`Fetch.requestPaused`) and the script fulfils it. That is
  also how the exact JSON the page sends is read.
- **How the clock is staged:** `Emulation.setTimezoneOverride`, and a
  replaced `Date` injected before the page's own scripts. At 00:30 on the
  14th in Israel, the page's limit is the 14th although the UTC date is the
  13th.
- **Seen failing:** with `todayISO` changed to the UTC date, the unit test
  failed and so did three checks in the browser.
- **The real pass** runs through `make browser-check`, which first deletes
  the test account's rows from the **local** database. It passed twice in a
  row, so the reset works. `WSLENV` carries the password to Windows' Node
  (*verified with a dummy value holding a space and an `&`*); it is typed
  into the page and never printed.
- **The real pass's screenshot is never committed:** it shows the test
  account's address, and the repository is public. The screenshots folder is
  gitignored; the ones kept as evidence are added with `git add -f`.

### Decided in the Slice 4 plan (15 November 2026): the day screen

Decisions only; "as built" follows. The screen is `design-brief.md` §6.3.

- **A day has an address: `/day/YYYY-MM-DD`.** `App.tsx` stops sending
  every signed-in path to `/`. A path that isn't a real date the page
  accepts goes to `/`. Rejected: a second address, `/today` (two names for
  one screen).
- **The date box is navigation,** as in the approved mock. Picking a date
  opens that day: its entry if it has one (AC-4), a blank form if not. A
  pick *replaces* the address, so the browser's Back leaves the day screen
  in one step. Accepted cost, from the mock: values typed and not saved are
  dropped.
- **After Save or Delete** the address is replaced with `/`, with a toast.
- **Until the graph exists (Slice 6),** the placeholder page has one
  primary button, "Today's entry", which works out today when it is
  tapped. Any other day is reached through the date box.
- **Today is read again,** not kept: at every draw, on submit, and when
  the tab becomes visible again. A day screen that was opened as today and
  is still open the next day shows a notice with "Go to today's entry". It
  never moves by itself, and Save saves the date that the date box shows.
  The server's rule is unchanged (`fam.CheckDate`).
- **The page checks spelling and the 20–50 range first; the server decides
  both questions** (§3). A 409 with a question's code puts the question in
  Save's place, and "yes" sends the same body with the name in `confirmed`.
- **The live line** is `lib/adjust.ts` (§1.3's second exception), fed by
  the day's `fixed_time`.
- **Typed text becomes hundredths in `lib/temperature.ts`:** a comma or a
  dot, one or two decimals. No floating point.
- **The words** are in `lib/dayText.ts`, with tests, like
  `onboardingText.ts`.
- **The cycle-start switch is shown disabled** (Pe'er). It sends nothing;
  Slice 5 makes it live.

**How it is checked in a browser** (`deploy/browser-check/`):

- `day.mjs`, staged throughout, like `onboarding.mjs`: every state of the
  screen, each question, each refusal, the date pick, the notice after
  midnight (by a staged clock), and the sticky Save at 390px.
- `day-real.mjs`, nothing staged. **It doesn't depend on
  `onboarding-real.mjs` having run:** it onboards the test account through
  the API if needed (a 409 means it already is) and deletes the day's entry
  first. So it runs alone or after the other, and the Makefile's reset
  needs no new SQL. Rejected: relying on the order of the scripts;
  onboarding the account with SQL in the reset (a second description of
  what the endpoint writes).

### As built in Slice 4 (15–16 November 2026, PRs #56, #57, #59 and #60)

Everything above was built as decided. The pieces:

| Piece | File |
|---|---|
| The screen | `pages/DayPage.tsx` |
| Its words, rules and requests | `lib/dayText.ts` (with tests) |
| The address | `lib/routes.ts`: `dayPath`, `dayOfPath` |
| Today, kept current | `lib/useToday.ts`: read again on `visibilitychange`, `focus` and every 60 s |
| Typed temperatures | `lib/temperature.ts` |
| The live line's arithmetic | `lib/adjust.ts`, `countsAs` (§1.3) |
| The calls | `lib/api.ts`: `fetchDay`, `saveDay`, `deleteEntry` (a 204 has no body) |
| New components | `TemperatureBox`, `TextArea`, `Toast`, `Disclosure`, `DangerButton`; `OptionButtons` gained `clearable` and `legendHidden`, `Switch` gained `disabled`, `Question` takes the focus |

**Details settled while building:**
- **The screen isn't rebuilt when the date changes,** only reloaded below
  the date box (React's "adjust state during render"). Rebuilt, it would
  take the focus out of the box while a year is typed on a computer.
- **The floor, 01/01/2000, isn't given to the date box as `min`.** A year
  typed on a computer passes through 0002, and `min` would undo each digit.
  The page says the limit instead.
- **Saving sends every field, shown or not:** `PUT` replaces the whole
  entry.
- **A question in Save's place moves the focus to the answer that changes
  nothing** ("Keep it", "No, fix it", "Add a temperature"). Found in a
  screenshot: the taller bar covered the Delete link that had the focus, and
  for the save questions the focus fell to the page when Save went away.
- **"Show all fields" starts open when something under it is saved, and
  opens for a refusal about a field inside it,** so no message is hidden.
- **Space on a chosen radio button fires nothing in Chrome** (measured), so
  `OptionButtons` clears on the key itself.
- **Tailwind 4's `rotate-180` sets CSS's `rotate`, not `transform`.** A
  check reading `transform` sees `none` on a turned chevron.

**The copy of the formula is held by a checksum,** not by vectors alone:
both sides fold the result for 17,285,760 readings (four fixed times ×
every accepted temperature × every minute of the day) into **863312314**,
expected by `internal/fam/copy_test.go` and `lib/adjust.test.mjs`. Building
it showed that rounding with `+ 16` passed every Go test: new vector T7
(`fam-rules.md` §12.1).

**Checked in a browser** (`make browser-check`, against the built image):
339 checks in six scripts, all passing: `auth-screens` 102,
`auth-first-use` 31, `onboarding` 42, `day` 117, `onboarding-real` 12,
`day-real` 35. The staged clock moves a screen open at 23:59 in Israel past
midnight. The real pass saves, asks, edits, saves every extra field and
deletes through the screen, reading the real server after each.

**The browser checks' clicks focus the button first.** A script's
`click()` doesn't move the focus as a tap does, so a check that "the focus
went back" passed with the focusing code removed.

**On Pe'er's Android phone, on production** (16 November 2026): the decimal
keyboard offers both a comma and a dot; the page doesn't zoom when the
temperature is focused; with the keyboard open, the sticky Save bar sits
under it and comes back with a scroll (accepted by Pe'er); "Show all
fields", its answers and Delete work as staged.

### Decided in the Slice 5 plan (28 November 2026): cycles on the day screen

Decisions only; "as built" follows. The words are `design-brief.md` §6.3's.

- **The switch is live.** It starts at the day's `is_start`, and flipping
  it is a change to the form like any other: it forgets earlier answers.
- **Its message is chosen, not computed** (§1.3), from the switch, the
  chosen Bleeding button and GET's `cycle`: "Cycle 5 will start on …",
  "… will no longer start a cycle …", or the suggestion when Bleeding is
  chosen and `suggest_if_bleeding` is true. With a message, the switch is
  framed in `berry` on `blush`.
- **The line under the title** is "Cycle 4, day 8", "Cycle ? (start
  unknown), day ?" (Pe'er), or nothing outside any cycle. "No entry yet."
  stays under it.
- **A day without an entry can save its start alone:** when the form still
  holds nothing, the switch aside, Save sends only `cycle_start`, and the
  toast says "Cycle start saved" or "Cycle start removed". Otherwise Save
  sends the entry with `cycle_start`. Saving an untouched blank day still
  asks "Save without a temperature?".
- **Deleting the entry of a start** says so in its question: "… This can't
  be undone. Cycle 4 still starts on this day." The start stays (§3).
- **"No" to "Did bleeding stop?"** moves the focus to the chosen Bleeding
  button. **"No" now keeps the answers already given**: only a change
  forgets them, and "No" is not a change. (Slice 4's "No" forgot them,
  which made no difference while a save could meet only one question.)
- **The order of PRs keeps the live page working:** the page learns to word
  `bleeding_stopped` before the server can ask it, and it sends
  `cycle_start` only after the server accepts it.

**How it is checked in a browser:**
- `day.mjs`, staged: the frame appears when Bleeding is tapped and not for
  Spotting (AC-5), not at all when `suggest_if_bleeding` is false (AC-6);
  the on and off messages with their dates and numbers; the body of a
  start-only save; 34.20 °C then "Did bleeding stop?"; and **a change
  forgetting the answers,** which Slice 4 couldn't show failing: "Yes" to
  34.20, "No" to the second question, a change of Bleeding, Save, and the
  body sent must hold `"confirmed": []`.
- `day-real.mjs`, nothing staged: the test account onboards as "I don't
  know" and shows "?"; AC-5, AC-6 and AC-7 against the server; AC-8, the
  title line renumbering after a start is marked earlier; a start saved on
  a day without an entry; a deleted entry leaving its start; and how long
  GET now takes, measured rather than guessed.

### As built in Slice 5 (30 November – 1 December 2026, PRs #70, #71 and #73)

Everything above was built as decided, except one check of the real pass
(below). The pieces:

| Piece | File |
|---|---|
| The words: `cycleLine`, `cycleStartMessage`, "Did bleeding stop?", the delete sentence, `savedMessage` | `lib/dayText.ts` (with tests) |
| The body: `dayBody(form, confirmed, day)`, always with `cycle_start` | `lib/dayText.ts` |
| The frame, the message and its live region | `components/Switch.tsx`, `message` |
| "No" back to Bleeding | `questionFor` names each question's `field`; `OptionButtons` takes a `ref` |
| The screen | `pages/DayPage.tsx` |

**Details settled while building:**
- **The start is sent alone only when** the day has no entry, the switch
  differs from what is stored, and the entry would hold nothing. Two
  assumptions, labelled in #73: an untouched blank day that is already a
  start still asks "Save without a temperature?", because the switch wasn't
  flipped; and a time moved without a temperature counts as nothing typed,
  since the time is never saved without one.
- **An existing entry with every answer cleared is still sent,** with the
  switch flipped or not. Sending the start alone would keep the old entry
  without a word. A mutation that survived found the missing case.
- **The message's live region is always on the page,** empty and 0px tall
  when the switch has nothing to say: a region is announced reliably only
  if it existed before its text changed. A switch that never speaks ("Show
  raw readings") has none. While framed, the switch is `aria-describedby`
  its message. Berry on blush is 6.6:1.
- **`/design`'s two cycle-start switches take their words from
  `cycleStartMessage`,** so the gallery can't drift from the screen.

**Checked in a browser** (`make browser-check`, against the built image,
1 December 2026): 413 checks in six scripts, all passing: `auth-screens`
107, `auth-first-use` 31, `onboarding` 42, `day` 150, `onboarding-real` 12,
`day-real` 71.
- `day.mjs` makes Slice 4's untestable change visible: "Yes" to 34.20,
  "No" to "Did bleeding stop?", Save still carries the first answer; a
  change sends `"confirmed": []`, and 34.20 is asked again.
- `day-real.mjs` first clears its eleven days, removes any start on them,
  and saves a None entry the day before them, so older data can't change
  what it sees. Onboarding's start shows as "Cycle 1, day 1".
- **Changed from the plan:** the real pass doesn't onboard as "I don't
  know". `onboarding-real.mjs` always onboards the account first, with a
  known start, and onboarding happens once. "?" is checked at the API
  (`TestCycleFor`, `TestDaySaveAndRead`) and in the staged check.
- **`make browser-check` runs the real passes from Claude's terminal too:**
  the Makefile loads `.env` itself. `run.sh` called alone skips them.

**Breakages,** each type-checked first: 6 and 5 of `dayText`, 4 of the
switch, 8 of the screen (run in the image). All caught.

### Decided in the Slice 6 plan (3 December 2026): the graph

Built in Slice 6; each "As built" note below says what a PR built and
found. The screen is `design-brief.md` §6.1, the popup §6.2; the data is
§3's range.

**Recharts 3.10.1 and `react-is` 19.3.1, exactly as the spike measured**
(Pe'er). Looked up again on 2 December: 3.11.0 to 3.11.3 have shipped since
(17–29 November). 3.11.0 changed how a `Line` with `stroke="none"` falls
back to a fill, which is the spike's dots layer, and 3.11.2 changed the
line animation's last frame. Both touch what the spike measured, and
nothing in 3.11 is needed. Moving later is its own PR.
Dependabot holds both back (`ignore` in `.github/dependabot.yml`, since
9 December, after its npm group proposed 3.11.3 in #91), so that PR is a
decision, not a weekly bump.

**The address holds the window, and the open popup:**

```
/                                  the last 14 days, ending today
/?days=30                          a preset, ending today
/?days=14&to=2026-10-25            a preset, paged back
/?from=2026-10-01&to=2026-11-08    a custom range
…&day=2026-11-05                   the popup, open on that day
```

*As built (Slice 6, PR 6b):* only what differs from the default is
written, so `/` saved yesterday still opens on the latest days. A custom
range always writes both ends. A popup day outside the window is dropped.
`lib/routes.ts` (`graphPath`, `graphOfAddress`) does both directions.

- **Paging and choosing a preset replace the address,** so Back doesn't
  walk back through every page. **Opening the popup pushes, stepping in it
  replaces, and Close goes back,** so a phone's Back button closes the
  sheet (Pe'er).
- **"Show day" pushes `/day/…` with `history.state` saying it came from the
  graph.** Then the day screen's Back, Save and Delete go back in the
  history: to the same window and popup, read again. Opened any other way,
  they replace with `/` as now.
- **A parameter the page can't use** (not a date, a future `to`, over 90
  days) falls back to the default, by replacing the address.
- `lib/routes.ts` reads and writes it, with tests, as it does `/day/…`.
  `router.ts` gains the query string.

**The graph reads again; the popup reads nothing.**
- The popup shows the day from the range answer. Stepping out of the window
  pages the graph, which reads the new window. Rejected: `GET
  /api/days/{date}` per step (six queries and a round trip per swipe).
- The app shows the day screen *instead of* the home screen, so coming back
  from a day mounts the graph again, and it reads again. A start saved on
  the day screen renumbers the graph's days (`build-order.md`, Slice 6).
  The graph also reads again when the tab becomes visible, for a save on
  another device.
- The header ("Cycle 4, day 8.") reads `GET /api/days/{today}` and words it
  with `cycleLine`. The window can be paged away from today.

*As built (Slice 6, PR 9): the popup.*
- **It is the browser's own `<dialog>`, opened with `showModal()`.** The
  page behind it is inert, so Tab stays inside and screen readers know it
  is modal, without a focus trap of our own. The dialog is the scrim and
  the sheet is inside it. It never closes itself: its `cancel` (Escape,
  and a phone's Back where the browser sends it there) asks the page,
  which goes back in the history.
- **Opening pushes the address with the same `fromGraph` state as "Show
  day",** so Close is `leave()`: back when it was opened here, otherwise a
  replace without `day`. Stepping and paging replace, keeping that state.
- **Closing after a step paged the graph keeps the paged window,** by
  correcting the address as Back arrives. That correction must run before
  React reads the address, and the order was measured, not assumed: for a
  Back the browser makes, React renders between one `popstate` listener
  and the next (microtasks run between them). A listener added by the page
  ran too late: the old window was rendered and read once. So `router.ts`
  adds one listener when it loads, before any screen subscribes, and runs
  the corrections from it (`onBrowserMove`).
- **`touch-action: pan-y` isn't inherited.** On the sheet alone, a swipe
  that started over the scrolling details went to the browser and never
  reached the page (`graph.mjs`, with real touch events).

**The X axis is a band, not points.** The spike drew each day at a point,
with padding at the ends. The mock draws columns (`cx = L + cw·(i + ½)`):
today's shading, the cycle-start line at a column's left edge and the
full-height tap targets all need column edges. So `XAxis scale="band"`,
with the dots at the columns' centres.

**The rows under the plot: measured, then picked by Pe'er.** Three ways,
each tried on a throwaway branch, `spike/graph-rows` (never merged), with
screenshots at 14 and 90 days, 390 and 360px. For each: how far a row's
mark sits from its dot, in pixels read from the page; the labels at 90
days; no sideways scroll; no CSP violation.

| Option | For | Against |
|---|---|---|
| A custom X tick, four lines | Recharts places it | It is called only for the ticks it shows, so `interval={0}` and our own thinning; the row labels need room on the left; the start line is drawn twice |
| An HTML grid below the chart, on the plot's margins | HTML text and buttons | A second coordinate system copying Recharts' band arithmetic, off when the Y axis's width changes |
| A child of `LineChart` drawing the rows in the same SVG, from Recharts' hooks for the plot area and the axis's scale | One SVG, as the mock; the start line and today's shading cross plot and rows in one piece | Which hooks 3.10.1 exports is *unverified*: read from its type definitions first |

**Picked: C (Pe'er, 6 December 2026).** 3.10.1 exports `usePlotArea`
(since 3.1), `useXAxisScale` and `useYAxisScale` (since 3.8): on a band
axis, `x(date, {position: "start"})` is a column's left edge and
`"middle"` its centre. In the spike a row's mark sat 0.02px from its dot,
against 0.47px for B. A and B, once fixed, looked the same, but each drew
the start line and today's shading in two halves. Two things the spike
found, for any Recharts component: a colour must be a prop
(`stroke="var(--color-berry)"`), because a class doesn't reach the shape,
and the Y axis needs `interval={0}`, or it drops a label at the edge.

*As built (Slice 6, PR 7):* `components/Chart.tsx`. Recharts lays out the
plot and draws the line's runs; three children of `LineChart` draw the
rest from the hooks: the paper, rows, starts and shading under the line;
the dots, rings and raw readings over it, in Recharts' own `ZIndexLayer`
(SVG has no `z-index`, so Recharts renders each layer in its own group,
in order); and the tap targets on top. `deploy/browser-check/chart.mjs`
measures it on `/design` at 7, 14, 30 and 90 days, 390 and 360px: every
dot and row mark within 0.02px of its column's centre, every vertex of the
line on a dot, start lines and today's shading on the column edges, no
label overlapping another, and every colour painted one of the tokens.
Two things it found:
- **A drawing inside a grid never narrowed.** A grid item is at least as
  wide as its content's minimum, and that was the last drawing's SVG, so
  turning a phone back upright would have left the chart too wide. The
  drawing is now positioned absolutely inside a box of fixed height, so
  its width never counts, and the check narrows the page under it.
- **The temperature labels overlapped** once a fever stretched the axis:
  to 39.0 °C, 29 labels in 236px. The labels thin (below). *Since
  7 December,* the axis also stops growing at 35.80–37.50, and a fever
  is a marker at its edge (below).

*As built (Slice 6, PR 8):* the home screen, `pages/HomePage.tsx`, checked
by `graph.mjs` (staged) and `graph-real.mjs` (the real server). Two more
things the checks found:
- **With no reading at all, nothing was drawn**: not the paper, not the
  axis, not the rows. A new account's first screen. Recharts 3.10.1 uses a
  domain given as numbers without looking at the data only when the axis
  has `allowDataOverflow` (`util/isDomainSpecifiedByUser.js`); otherwise
  it merges it with the data's own domain, which no reading leaves
  undefined, and the axis gets no scale. The Y axis now has it. With
  readings it changes nothing, because every point drawn is inside the
  domain: `axisFor` holds every value, and since the fever marker one
  beyond it is drawn at its edge.
- **At 360px the page was 366px wide**, the presets and ⓘ side by side.
  A phone widens its page to fit what overflows, and `innerWidth` with it,
  so a check that the page is no wider than `innerWidth` passes. The
  checks now compare with 360 itself, and ⓘ has its own row
  (`design-brief.md` §6.1).

A 90-day `GET /api/days` took a median of 4.4–7.4 ms over four runs of
`graph-real.mjs` (ten reads each, after one to warm up), against `make
docker-run` and the local database: less than one day's `GET` (7.8–11.9 ms
in the same runs), which also runs `readEarlier`. Production, through the
pooler, is still unmeasured.

**Taps and keys.**
- One transparent rect per day, the column's full height, each with its own
  click handler. Never Recharts' active index (CLAUDE.md, the graph spike).
- `dayForColumn` (`lib/graph.ts`, tested) is the mock's rule: from 17px per
  day, or on a day with an entry, the column's own day; narrower and
  without an entry, the nearest day with a reading within `max(2,
  ceil(N/14))` columns, else the column's own day.
- **The chart is one tab stop with a moving focus:** ← → move between
  columns, Enter and Space open one. Rejected: a tab stop per column, which
  is 90 at 90 days. Each column has its label ("07/11/2026: 36.32 °C").

**Density,** the mock's numbers: at 17px per day or more, every label and
secretion letter shows, and dots have radius 5.5. Narrower, labels show on
every `ceil(19/cw)`th day counting back from the last, letters go, and
dots are 4 (from 9px) or 2.6. Ghosts are 0.62 of a dot. Day 1's circle
always shows. *Added 6 December 2026 (Pe'er):* once labels thin, the circle
counts as a label, so a cycle-day label closer than 19px to it is hidden.
The rows spike measured the mock's rule letting the circle cover 2 labels at
390px and 5 at 360px over 90 days. All of this is `lib/graph.ts`
(`density`, `dateLabels`, `cycleMarks`), with tests.

**The temperature labels thin** when the axis grows (`axisLabels`,
`lib/graph.ts`, tested): a label needs 16px, so while each 0.1 °C step has
that much room every step is labelled, and otherwise every 0.2, 0.5 or
1.0 °C, always on round values (0.4 °F and so on in °F's 0.2 steps). The
paper's lines stay on every step.

**The axis stops growing, and a fever is a marker** (Pe'er, 7 December
2026, after the first user's look at `/design`). A 38.90 fever stretched
the 90-day axis to 39.0 and squeezed the normal range, where the shift is
read, into the bottom third. `axisFor` still grows a tenth at a time to
fit every value, raw ones included, but **to at most 35.80–37.50 °C**
(96.4–99.6 °F, an assumption like °F's minimum: 35.8 and 37.5 °C rounded
outward to the 0.2 steps). At the limit, labels still thin to every 0.2.
A value outside the axis is **off the scale** (`offScale`, tested):
- the dot becomes an arrowhead inside the plot, tip on the edge, pointing
  out, filled like a dot or hollow like a ring; from 17px a column its
  value is written just inside it on a `sheet` halo;
- the line runs to the tip: the run's point is the value clamped to the
  axis (`onScale`), so a disturbed fever is still skipped;
- a raw reading off the scale isn't drawn: pinned to the edge, it would
  read as the marker;
- the column's tap target and label are unchanged, so the popup (PR 9)
  shows the real reading. That was Pe'er's condition.

Rejected: clipping without a marker (it hides the reading's height and
that there is one); a marker in the margin above the plot (the cycle-start
marker's place); the axis growing without a limit (the old rule).

**No animation of the chart** (`isAnimationActive={false}`).
`design-brief.md` §8 lets motion answer a person's action only, and a line
drawing itself when the page opens is not one. It also ends the headless
first-frame problem (§8.3). The popup rises, and not with "reduce motion".

**The line doesn't enter from the window's edge.** Its runs are computed
inside the window, as in the spike. Entering would need the nearest
reading before the window, a second lookback for a stub of line; the first
visible reading starts the line (`fam-rules.md` §12.14, L8).

**The legend's "Show raw readings" is kept per device** (Pe'er), in
`localStorage`, read and written in `try`/`catch` and off whenever it
can't be read. Settings (Slice 9) may move it into the account. Rejected
for now: a column and an endpoint, with a migration's two PRs, for one
switch; and off on every visit.

**Not in this slice:** the Dates/Cycle toggle, hidden until Slice 7 builds
the cycle view (Pe'er); "Cycles" and "Settings" in the app bar (Slices 8
and 9), so "Log out" stays where it is. Code-splitting the graph's
JavaScript: Vite's warning about a chunk over 500 KB is noted, not acted
on.

**How it is checked in a browser:**
- `graph.mjs`, staged, like `day.mjs`: every preset, the paging limits,
  the custom range's refusals (AC-11), the address, density at 7, 14, 30
  and 90 days, a ring between joined neighbours (AC-10), a gap (AC-13), the
  raw-readings switch (AC-15), no ghost for 36.50 at 07:01 (AC-3), L6 and
  L9, a start over a gap, taps and keys, the popup's stepping, paging and
  swipe, Back and Escape.
- `graph-real.mjs`, nothing staged: the test account's days through the
  real server; AC-3, AC-10, AC-13 and AC-15; a start saved on the day
  screen renumbering the graph on return; and the median time of ten
  90-day requests, measured.

*As built (by PR 9):* `chart.mjs` (added in PR 7; the chart alone on
`/design`) has 129 checks, `graph.mjs` 112 and `graph-real.mjs` 35, at
390 and 360px. The popup's swipes are real touch events
(`Emulation.setTouchEmulationEnabled`), not synthetic pointer events.
A phone's own Back button is the one thing headless Chrome can't press;
`history.back()` stands in, and Pe'er pressed the real one on Android
(11 December 2026).

**The order of PRs,** one concern each, each deployable:
1. these documents;
2. `fam`: `CheckRange`, with R1–R8 first;
3. the query `ListEntriesInRange`, with its isolation tests;
4. `GET /api/days`;
5. Recharts, alone;
6. the page's library: the line's runs (L1–L9), the window, taps and
   density, the address, the words;
7. the chart on `/design`, with made-up data;
8. the home screen's graph, with taps opening the day screen for now;
9. the popup;
10. the record.

Between 5 and 7 comes the rows' measurement, and Pe'er's pick. Before 8
merges, the two first-user checks of `build-order.md` §6, because 8 ships
the graph. Both were answered on 7 December 2026.

### Decided in the Slice 7 plan (12 December 2026): Cycle view

The screen is `design-brief.md` §6.1, the list of cycles §3 above.

**Every date belongs to exactly one stretch.** The known cycles follow each
other without a hole up to today, and at most one stretch comes before them
(`fam-rules.md` §5.4). The page turns `GET /api/cycles` into that list of
stretches, cuts each into parts of at most 90 days, and gets one ordered
list of **pages** with no gaps. ‹ and › move by one page. "Which page holds
this date?" then answers everything else: the address, a step of the popup,
and a start that moved. The rules are in `lib/cyclePages.ts`, plain
functions with tests.

**A cycle longer than 90 days is shown in parts,** counted back from its
last day, so the current cycle opens on its latest 90 days and only the
earliest part is shorter:

| Days in the cycle | Pages (cycle days) |
|---|---|
| 90 | 1–90 |
| 91 | 1, 2–91 |
| 150 | 1–60, 61–150 |
| 200 | 1–20, 21–110, 111–200 |

Rejected: joining several requests into one chart (2.7px a day at 120 days
on a 390px phone, and no upper limit: a forgotten start can mean years);
raising the cap (`fam-rules.md` §9.1 exists for that reason); parts counted
from day 1 (a cycle on day 91 would open on one day).

**The address names a date, read as "the page holding this day":**

```
/?view=cycle                                     the current cycle
/?view=cycle&cycle=2026-10-04                    the page holding 4 October
/?view=cycle&cycle=2026-10-04&day=2026-10-20     the popup, open on that day
/?days=30&view=cycle                             the same, and Dates is on 30
```

| Option | For | Against |
|---|---|---|
| The cycle's number | Short | Another cycle once an earlier start is added (AC-8) |
| Its start date, exactly | Survives renumbering | Nothing once that start is deleted, and the unknown-start cycle needs a word of its own |
| **A date inside it** | Survives both; one lookup for every case | The page may rewrite it, to the page's first day |

- **`cycle` left out is the last page,** so `/?view=cycle` saved today
  still opens on the current cycle next month. The last page never writes
  it.
- **The popup's `day` wins** when it and `cycle` disagree: after a start
  saved through "Show day", that day may be in a cycle of its own.
- **A date before every page** is the first page, and a popup day there is
  no popup (her first entry was deleted). **A date that isn't one, or after
  today,** counts as left out.
- **The Dates window stays in the address** beside `view=cycle`, so going
  back to Dates returns to it, also after a reload or "Show day".
- Choosing a view and ‹ › replace the address; the popup pushes, as in
  Slice 6. So Back never walks through cycles.
- **The correction when the popup closes** (`onBrowserMove`) already writes
  the popup's whole address without its day, so a paged cycle is kept the
  way a paged window is.

**Reading.** Cycle view reads `GET /api/cycles`, then the page's days.
Both again when the tab comes back into view, and on every return from a
day. Dates view doesn't read the cycles.

**A start after the device's today** can exist: she saved it, then flew
west. The page leaves out a stretch that hasn't begun on this device, and
ends the one before it today at the latest.

**Never fewer than 14 columns** in Cycle view (`design-brief.md` §6.1). The
chart gets the number of columns apart from the days; the spare ones are
categories of the band axis without a point. *Assumption until PR 6
measures it:* Recharts draws such a category as it draws a day without a
reading.

**How it is checked in a browser:** `cycle.mjs`, staged, for AC-18 to AC-23
at 390 and 360px, and `cycle-real.mjs` against the real server with an
account that answered "I don't know". `make browser-check` deletes the test
account's local rows a second time before it, because onboarding happens
once and the other real passes answer with a known start.

**The order of PRs,** one concern each, each deployable:
1. these documents;
2. `fam`: the days before the first start, with C18 first;
3. `GET /api/cycles`;
4. the page's library: the pages, ‹ ›, the popup's steps;
5. the page's library: the address and the words;
6. the chart's 14-column minimum, on `/design`;
7. the toggle and ‹ › on the home screen. The popup's arrows stop at the
   page's edge until 8;
8. the popup stepping out, and the real pass;
9. the record.

*As built (PRs #97–#105):*
- **Spare columns:** Recharts draws a category without a point as it draws a
  day without a reading, as assumed (PR #102). Each column is 1/14 of the
  paper: 23.29px at 390px, 21.14px at 360px.
- **Three-digit cycle days** are 21px wide and the labels were 19px apart at
  the least, so from day 100 they ran together, in Dates view too. They are
  now at least 24px apart, at whole steps of the dates' labels
  (`design-brief.md` §6.1, PR #103).
- **A page knows whether a later start ends its stretch** (`ended`). The
  kind of day alone can't tell "Before cycle 1" from an earlier part of "No
  cycle yet".
- **`HomePage` keeps the last list of cycles** while it is read again, so ‹ ›
  stay in place. A failed read says so in the chart's place, as for the
  days.
- **The browser checks:** `cycle.mjs` 74, `cycle-real.mjs` 23, and
  `chart.mjs` 197 (129 before). `run.sh` runs `cycle-real.mjs` only when it
  is named, as `make browser-check` does after its second delete.
- **The bundle** is 730 kB (214 kB gzipped), 5 kB more than after Slice 6.

---

### Decided in the Slice 8 plan (13 December 2026): the Cycles screen

The screen is `design-brief.md` §6.4; the data is §3's `GET /api/cycles`,
statistics included. One request, read when the screen opens and when the
tab comes back into view.

**Its address is `/cycles`.** `App.tsx` adds it to the signed-in paths, as
`/day/…` is, and the server already answers every path that isn't a file
with the app. "Cycles" pushes it with the same `fromGraph` state as "Show
day", so "‹ Graph" is `leave(HOME)`: back to the graph's exact address.
Rejected: a parameter on `/` (`?screen=cycles`), which would make the
graph's address mean two screens.

**A row pushes Cycle view's address** (`graphPath`), so the phone's Back
returns to the list and she can open one cycle after another. Rejected:
replacing `/cycles`, which would make Back skip the list. The cost: the
Dates window she had is not in that address, so choosing Dates there gives
the default 14 days. Nothing on the page scrolls on a move today (`router.ts`);
whether a row far down the list leaves Cycle view scrolled is checked in a
browser, not assumed.

**The bar chart is our own SVG, not Recharts.**

| Option | For | Against |
|---|---|---|
| **Our own SVG, its geometry a plain function** | Bars, a widened last band, break marks and thinned dates are a few lines of arithmetic, tested in Node like `lib/graph.ts`; the mock draws it so | A second drawing beside `Chart.tsx`; the width is measured with a `ResizeObserver`, as `Chart.tsx` does |
| Recharts' `BarChart` | Lays out its own axis | The last band, the cut bars and the label rule would each work against it; the graph was measured on 3.10.1, and this would be new ground |

The geometry is `lib/bars.ts` (`barChart(bars, width)`, with tests): every
rule of `design-brief.md` §6.4 is a number there, and the component only
draws what it returns. Measured with the mock in headless Chrome, before
deciding: a two-digit value is 15.2px wide at 12px/700, "150" 22.8px,
"ongoing" 45.2px, and "01/11/2026" 64.6px at 11px/500. The mock's own rule
overlapped every date from five cycles, at 360 and 390px, and one 150-day
cycle ran its 22 axis labels together.

**What the page does, and what the server does.** The server words nothing
and knows no today (§3). The page's library, `lib/cycleList.ts`, turns the
answer and the device's date into the title, the rows and the bars; the
words are `lib/cyclesText.ts`, with tests, like every screen's.

**How it is checked in a browser:**
- `chart.mjs` gains the bar chart on `/design`: made-up histories of 4, 7,
  14, 27 and 66 cycles, a 150-day one and a current one on day 120, at 390
  and 360px; no two labels overlapping, nothing past the phone's edge,
  every colour a token.
- `stats.mjs`, staged: every title, the numbers and the note (AC-24), the
  bars (AC-25), "Not enough data yet" (AC-12), a row opening Cycle view and
  Back returning (AC-26), AC-8 with a staged answer before and after.
- `stats-real.mjs`, nothing staged: the test account answers "I don't
  know", and the page meets the real `GET /api/cycles` through AC-12 to its
  end, then AC-8 through the day screen. Like `cycle-real.mjs` it needs an
  account with no rows, so `make browser-check` deletes them a third time.

**The order of PRs,** one concern each, each deployable:
1. these documents;
2. `stats` in `GET /api/cycles`, with A8 and A9 first;
3. the page's library: the title, the rows, the words;
4. the bar chart on `/design` (Pe'er looks before it merges);
5. the screen, its link and its rows, with `stats.mjs`;
6. the real pass;
7. the record.

*As built (PRs #108–#114):*
- **In the planned order,** with one PR joined: `cycle-real.mjs` compared
  the whole answer of `GET /api/cycles`, so it failed from #109 on, until
  #112. Only the real pass would have shown it, and it wasn't run for #109.
- **The bar chart** (`lib/bars.ts`, `components/CycleBars.tsx`): as
  decided, plus a white halo under each value, and the break mark's lines
  drawn with `fill="none"`: an SVG `path` fills black by default, which the
  token check caught.
- **Shared, not copied:** the day screen's back link became
  `components/BackButton.tsx`, and the graph's read-again hook
  `lib/useReadAgain.ts`.
- **The toast takes taps.** It floats over any screen for 2.2 s after a
  save; a tap on a row under it does nothing. `stats-real.mjs` waits for it
  to go. Letting taps through is Pe'er's call, not made here.
- **The browser checks:** `chart.mjs` 297 (197 before), `stats.mjs` 31,
  `stats-real.mjs` 20; 1005 in thirteen scripts, all passing.
  `make browser-check` deletes the test account's local rows three times,
  and every pass runs even when an earlier one failed.
- **22 deliberate breakages,** each compiled or type-checked first, all
  caught.
- **The bundle** is 739 kB (216 kB gzipped), 9 kB more than after Slice 7.

### Decided in the Slice 9 plan (13 December 2026): the Settings screen

The screen is `design-brief.md` §6.5; the data is §3's routes.

**Its address is `/settings`,** added to `App.tsx`'s signed-in paths as
`/cycles` is. "Settings" pushes it with `fromGraph`, so "‹ Graph" is
`leave(HOME)` (`BackButton`), exactly as on Cycles. It reads `GET /api/me`
and `GET /api/measurement-times` when it opens and when the tab comes back
(`useReadAgain`). Its address shows nothing else: the open form, a
question and the unit's saving are the screen's own state, gone on Back.

**The day screen in °F.** The day screen has been Celsius only, and throws
on a °F reading (`dayFormFrom`). It now reads the day's `unit` (§3), shows
it beside the box, sends what she types with it, and checks the box
against 68.00–122.00 °F. The live line ("counts as …") needs §3.5's two
conversions in the page:

| Option | For | Against |
|---|---|---|
| **Copy them into `lib/adjust.ts`** | The same screen in either unit | More of the one piece of domain logic the page holds (§1.3); the checksum both sides share must cover raw values between two hundredths, as `adjust.ts`'s comment warns |
| No live line in °F | Nothing copied | A °F user loses the screen's main help |

The copy is the choice, with the Go side's `copy_test.go` and the page's
test computing one checksum over every °F input, as for °C.

**The graph's °F axis** (`lib/graph.ts`, `AXES.fahrenheit`) was written
in Slice 6 as an assumption, unseen. It is looked at in the browser now,
at 14 and 90 days, with a fever.

*As built (PR 10):* `countsAsFahrenheit` converts what she typed to
thousandths as §3.5 does, adjusts with the same numerator, and shows the
result in °F straight from it, so nothing is rounded twice. Whether the
reading counts as adjusted is decided in Celsius (§3.4): 95.00 °F three
minutes late would show as 94.99 °F, yet counts as on time, F3. The
second checksum, **381485103**, folds the shown value and that flag for
31,109,760 readings. Bending the conversion's rounding (`+ 9` to `+ 10`,
or to nothing), the display's (`+ 25` to `+ 24`), or deciding by the °F
value fails it; `+ 8` in place of `+ 9` fails nothing, and rightly: the
two agree for every one of the 5,401 inputs, counted. The form carries the
day's unit, so the problems, the body, the question and the live line
need no new parameter. In the browser the axis read as planned: 97.2 to
98.6 at 14 days, and with a 38.90 °C fever (102.02 °F) at 90 days, 97.2
to 99.6 with the marker at the top edge. The staged graph first drew the
14-day axis down to 96.4: today's entry, saved earlier in the script in
°C, was passed on as °F. That was the staging, not the page.

*As built (PR 11):* three choices the plan left open.
- **No "Change measurement time" while a change waits to start.** When
  the latest period begins after today, a new change would need a last
  day on or after that start (§3's `before_current_period`) and on or
  before today (`date_in_future`): no day is both, so the form could only
  fail. The screen offers "Undo this change" alone until the day comes.
- **The Account group is there whatever the reads do.** "Log out" left
  the graph's app bar for this screen (the bar is now "Cycles Settings"),
  so a failed or slow read must not hide it: the group needs only the
  session, and shows under "Loading…" and under a failure's "Try again".
  The five real passes now log out through `/settings`.
- **The unit is saved on the tap,** with both choices disabled until the
  answer. A failure goes back to the unit the server holds and says why
  under the control; there is nothing to undo, because nothing changed.

`settings.mjs` makes 41 checks on a staged server that keeps her periods
as the real one does (a POST adds one, a DELETE removes the last).

*As built (PR 12):* "Delete account" is the danger button under "Log
out", with §6.5's note under it. The question takes the note's place, so
"Keep my account" puts the focus back on the button, as "Keep it" does
on the day screen.
- **Which failure says "Nothing was deleted".** Only the answers that
  prove it: none at all (§6.5's offline case), a refused token (401), and
  the server's own `internal` or `auth_unavailable`, both sent before the
  commit. Any other answer, a gateway's 502 or 504 without our code,
  could come after the commit, so it says only "Something went wrong. Try
  again.", which is right either way: a second request deletes what is
  left (§4). "Nothing was deleted. Try again." is the 500's wording; §6.5
  words only the offline case.
- **After a 502 `identity_not_deleted`** the message and "Try again"
  replace the button and the question, and "Try again" takes the focus.
  There is no "Delete account" beside it: her data is already gone, and
  asking again would send the same request.
- **"Account deleted" is held by `App.tsx`'s `Account`,** not by
  `SignedIn` with the other toasts: `SignedIn` leaves the page when the
  session ends, and the log-in screen is `SignedOut`'s. Logging out is
  §4's `signOut({ scope: "local" })`; if it throws, the screen says "Try
  again", and the same request answers 204 again.

Pe'er's look changed one thing: in both delete questions keeping is now
the pink answer and deleting the red one (`design-brief.md` §5). He
also deleted an account through the screen on madam-dev, and it worked.

`settings.mjs` gains 13 checks: the question, its colours, "Keep my account", the
offline, 500 and 502 failures, then "Try again" to the log-in screen with
the toast and no session left. A real deletion through the screen is PR
13's `delete-real.mjs`.

*As built (PR 13, first half):* PR 13 became two PRs, one concern each:
`settings-real.mjs` with the fourth delete first, then `delete-real.mjs`
with its throwaway account. The second touches the secret key and a
second identity, and reads more easily alone.
- **AC-9's dates are the spec's own,** 15 March to 2 April 2026, not
  dates counted back from today: they are in the past every year from
  2026 on, and the sentences then read as the criterion does.
- **The adjusted value comes from the range answer,** `GET
  /api/days?from=D&to=D`, the one the graph reads. `GET /api/days/{date}`
  gives the entry as she typed it, with no `reading`. The day screen's
  live line must say the same value as the range, which ties the page's
  copy of the arithmetic to the server's on real rows.
- **"A date in the future" sent to the server is today + 2,** not
  tomorrow: the server refuses only a date that hasn't begun anywhere on
  Earth (`fam-rules.md` §9.1), and tomorrow has begun in UTC+14 for most
  of the day. The form's own refusal is checked with its date box.
- **06:45 from 2 April is checked by its usual time,** not by minutes
  off: whether 15 minutes changes the value depends on rounding, and a
  reading that isn't adjusted carries no `minutes_off`.
- Run on an account that has onboarded, it stops and says to run it
  through `make browser-check`, as `cycle-real.mjs` and `stats-real.mjs`
  do.

`settings-real.mjs` has 37 checks, all passing: AC-9 by the server and on
the day screen, AC-27's three refusals on the form and from the server
(409 `same_time`, 409 `before_current_period`, 422 `date_in_future`,
nothing written), a last day of 1 April, the earlier change's undo
refused (409 `not_latest`) and the latest undone through the screen, and
AC-28 on the day screen, the graph's column and the popup, in °F and
back in °C.

*As built (PR 13, second half):* `delete-real.sh`, `delete-real.mjs` and
`rows-of-user.sql`, last in `make browser-check`. One change from the
plan above, and its reason:
- **The shell gives the throwaway its rows, not the page,** and counts
  them before the deletion as well as after. A count taken only after
  would also be zero if the server were writing somewhere else (a
  `docker-run` with `DB=dev`), or if the query matched nothing. So
  `rows-of-user.sql` must first find `cycle_starts 1 entries 1
  measurement_time_periods 2 users 1`, and the same query then finds
  zeros. The rows are made through our API with the throwaway's token (an
  onboarding with a start on 1 November 2026, an entry on the 10th, a
  change with last day the 5th): fixed past dates, because WSL's clock
  and Windows' time zone can disagree about "yesterday". The page still
  logs in, reads the rows back and deletes through Settings.
- **The key is sent on curl's stdin** (`curl -K -`, a `header = "apikey:
  …"` line from dash's built-in `printf`), so it is in no program's
  arguments. The throwaway's token is sent the same way, and its password
  through a file in a `chmod 700` temporary folder, removed at once.
- **The throwaway has names of its own,** `MADAM_DELETE_EMAIL` and
  `MADAM_DELETE_PASSWORD`. Reusing `MADAM_CHECK_*` would let a direct
  `run.sh "" delete-real.mjs` delete the test account's login, so the
  page script also refuses an address that isn't `@example.com` or is the
  test account's (tried with both: it stops before opening the page).
- **The row count reads the catalog:** every base table in `public` with
  a `user_id` column, counted with `query_to_xml`, plus `users` by its
  `id`. A table added later is counted without a change, and the "after"
  check requires at least four lines, so an empty catalog can't pass.

Checked: the first run passed all 15 checks (4 in the shell before, 8 in
the page, 3 in the shell after; the admin API's `GET` answered 404). Then
once with a `throw` put in before the deletion: the "after" count failed
with `cycle_starts 1 entries 1 measurement_time_periods 2 users 1`, the
admin `GET` with 200, and the `trap` deleted the login (200) and the
rows. madam-dev's user list then held no `delete-check-` address. Pointed
at the test account, which has rows, `rows-of-user.sql` counted them; at a
made-up id, zeros.

**How it is checked in a browser:**
- `settings.mjs`, staged: every state of §6.5 (one period, several, a
  change starting tomorrow), the form's refusals, the sentence, undo, the
  unit flipping back on a failed save, the delete question and both of its
  failures, "Account deleted" on the log-in screen.
- `day.mjs` gains a °F day; `graph.mjs` the °F axis.
- `settings-real.mjs`, nothing staged: AC-9 for real (onboarding at 07:00,
  15 March at 07:45, a change with last date 31 March, then 15 March still
  adjusted against 07:00 and 2 April against 06:30), AC-27 through the
  screen, and AC-28 (97.91 °F back as 97.91 °F). The app can't remove a
  period, so it needs an account with no rows: a fourth delete in
  `make browser-check`.
- `delete-real.mjs`, on an account of its own, last. `run.sh` makes it
  with the admin API (`POST /auth/v1/admin/users`, `email_confirm: true`)
  and an `@example.com` address, so no email is sent and the invite hook
  isn't involved (madam-dev has none; admin creation skips it anyway,
  §4's M8). `curl` sends the secret key from WSL; only the throwaway
  address and a random letters-and-digits password reach Windows' Node.
  The pass logs in, onboards, saves an entry and a start, changes the
  time, and deletes the account through Settings. Then the shell checks:
  no row with that id in any table that has a `user_id` column (read from
  the catalog, so a future table is included) nor in `users`, as the local
  owner; and the admin API's `GET` for the user answers 404. A `trap`
  removes the identity and the rows if the pass fails halfway. `jq` isn't
  installed, so the id is cut from the answer with `sed`.
- **The toast lets taps through** (`pointer-events: none`). It holds
  nothing to tap, and taking taps only got in the way: `stats-real.mjs`
  had to wait for it before tapping a row.

**The order of PRs,** one concern each, each deployable:
1. these documents;
2. the toast;
3. `fam`: the change, undo and history, MC1–MC9, U1–U4, H1–H2 first;
4. migration `00005` alone, then `make migrate-prod` (Pe'er);
5. the measurement-time routes;
6. `PATCH /api/me` and the day's `unit`;
7. a spike on madam-dev, never merged: the admin API and a deleted
   user's token (§4);
8. `DELETE /api/me` with the secret key's wiring (merged after Pe'er has
   made the production secret);
9. the identity check when a row is created;
10. the day screen in °F, with the copy and its checksum;
11. the Settings screen: units, measurement time, log out, the app bar
    (Pe'er looks before it merges);
12. "Delete account" on Settings (Pe'er looks before it merges);
13. the real passes, `settings-real.mjs` and `delete-real.mjs`;
14. the record.

## 9. Environments and deployment timing

**Deploy early.** Before any features, build a **walking skeleton**: a Go API with
one "ok" endpoint, a "hello" page embedded in the binary, in a container, on Cloud
Run, connected to Supabase with one table. No features — just proof the pipe
connects end to end.

Deployment problems (container config, environment variables, permissions,
connection strings) are a different class of problem from coding problems. Meeting
them one at a time on an empty codebase is far cheaper than meeting all of them at
once on launch day.

Also part of the skeleton:

- the **Supabase keepalive job** (section 5), for both projects;
- the **non-owner application role** and the transaction wrapper, so RLS has
  somewhere to stand from the first migration onward;
- the **cost guardrails** (section 7): instance limits and the Artifact Registry
  cleanup policy. The two budgets were already created during setup.

Two environments:

- **Local (laptop):** Go API, frontend dev server, PostgreSQL in a container, fake
  seed data. Fast, and disposable.
  *Decided in Phase 0a:* the container is defined in `compose.yaml` and started
  with `make db-up`, which runs `docker compose up --wait`. That returns only once
  a `pg_isready` healthcheck passes. The check uses TCP (`-h 127.0.0.1`), not the
  Unix socket: during first-time initialisation the image runs a temporary
  socket-only server, so a socket check can report "ready" too early. The port is
  bound to `127.0.0.1` only. Any target can use the `madam-dev` Supabase project
  instead with `DB=dev` (`CLAUDE.md`, Commands).
- **Production (Cloud Run + Supabase):** the real thing, with her real data.

Rules:

- **Never test against production data.** Use a **separate Supabase project for
  development**, clearly named, so a bad migration cannot touch her history. The
  keepalive job should cover this project too.
- **The production database URL never goes into a local `.env`.** Production
  credentials live in Secret Manager (§7), read by Cloud Run at instance start
  and by `make migrate-prod` with the developer's own login. The keepalive
  needs none: it keeps production awake through the public `/api/health` (§5,
  decided in 0f), so no production credential is in GitHub. Migrations reach
  production from the laptop (§6, decided in Phase 0c).
- No staging environment for v1; local plus production is enough for one user.

### Setup checklist

_Status: the setup items below were completed in October 2026 and verified by a
pre-flight check. Items marked **(Phase 0)** belong to the build, not to setup._

- Go (from the official tarball on go.dev — **not `apt`**, which ships an old
  version), Node (via `nvm`), Docker, `gcloud`, `goose`, `sqlc`. ✅
- Google Cloud: create a project, enable the Cloud Run and Artifact Registry APIs,
  install and log in to `gcloud`, create **an alerts-only budget on the billing
  account and a spend cap budget on Cloud Run** in the project. ✅
  **(Phase 0)** Add a Dockerfile, create an Artifact Registry repository in
  `europe-west1` **with a cleanup policy**, push the image, then
  `gcloud run deploy` to `europe-west1` with **min instances 0 and max instances
  2**. ✅ Done in 0b (§7, As built). Environment variables in Cloud Run: the
  first, `DATABASE_URL`, arrived in 0c, from Secret Manager (§7).
- Supabase: two projects (prod and dev), Frankfurt, Data API off. ✅
  **(Phase 0)** The non-owner application role.
- Secrets (database URL, invite code, Supabase keys) live in Cloud Run
  configuration and a local `.env` — **never in Git**. Variable names and
  `.env.example`: done in Phase 0a (`PORT`, `DATABASE_URL`,
  `MADAM_DEV_DATABASE_URL`; see `CLAUDE.md`, Commands). ✅ Later variables are
  named in the slice that first needs them.

---

## 10. Development environment: WSL

**Build inside WSL, in the Linux filesystem** (e.g. `~/projects/madam`), and run
Claude Code from there. Install Go, Node, git, goose and sqlc **inside WSL**, not
on Windows.

**Do not keep the project under `/mnt/c/...`.** Files there cross a translation
layer between two filesystems and are markedly slower for tools that touch many
small files — exactly what Go builds and `node_modules` do. It also causes
line-ending churn in Git and breaks executable permissions on scripts.

Notes:

- Ubuntu 22.04 is fine, with the Go and Node installation caveats above.
- Enable Docker Desktop's **WSL integration** for the distribution, so `docker`
  works from the Ubuntu shell. **Docker Desktop must be running** on Windows;
  otherwise `docker` in Ubuntu only prints a "could not be found" message.
- VS Code with the WSL extension edits WSL files natively (`code .` from inside WSL).
- **Git credentials, SSH keys and the `gcloud` login live inside WSL** and do not
  carry over from the Windows side. One-time setup.

### What's installed (October 2026)

| Tool | Version | Installed via |
|---|---|---|
| Go | 1.27.3 (updated from 1.27.1 in Phase 0a to match CI) | Official tarball, `/usr/local/go` |
| Node / npm | 24 LTS / 11 at setup; **26.13.0 / 11.20.0** since 0e, pinned in `.nvmrc` | `nvm` (shadows a Windows npm that is also on PATH). nvm's default is `lts/*`, the newest LTS installed, so new shells pick up 26 |
| Docker | 29.4 (Desktop 4.71), Compose 5.1 | Docker Desktop with WSL integration |
| goose | 3.29 | `go install` (global copy). The project pins **v3.29.0** in `tools/go.mod` (0c) |
| sqlc | 1.31 | `go install` (global copy). The project pins **v1.31.1** in `tools/go.mod` (0c) |
| golangci-lint | 2.15 | Official install script (global copy). The project pins **v2.15.0**: `make lint` installs that exact binary into `bin/`, and CI uses `golangci-lint-action` with the same version |
| psql | 14 | Ubuntu's `postgresql-client` — older than the server, fine for ad-hoc queries |
| gh | 2.102 | GitHub's apt repository |
| gcloud | SDK 590 | Google's apt repository |
| Claude Code | 2.1.x | Native installer, auto-updating |

**Pinning the dev tools (decided in Phase 0a).** A global `@latest` install lets
the laptop and CI drift apart, so the project pins its own versions:

- **golangci-lint** is pinned as a **binary**. Its docs say `go tool` and `tool`
  directive installs "aren't guaranteed to work" and recommend the binary.
- **goose and sqlc** are `tool` directives in a **separate `tools/go.mod`** at
  the repository root, run through the Makefile, so their large dependency trees
  stay out of the app's `go.sum` (added in 0c; §6, As built).

**Node** (decided in 0e, §8.4) is pinned exactly in `.nvmrc` and in the
Dockerfile's `node:` tag, and CI checks that they agree. `make check-node`
refuses any other Node, with a hint: `nvm use` reads `.nvmrc`. nvm doesn't
switch versions by itself when you `cd` into the repository.

**The `go` line is `go 1.27`**, not the `go 1.27.1` that `go mod init` writes. It
is the minimum language version, so any 1.27.x toolchain satisfies it and nothing
is downloaded automatically. CI reads it from `go.mod`.

### Network quirks of this machine

Found during setup; each one cost real time, so they are written down.

- **DNS:** WSL uses Windows' DNS through DNS tunneling (`nameserver
  10.255.255.254`). A hardcoded `8.8.8.8` broke resolution on networks that block
  outside DNS servers, and was removed.
- **apt over HTTPS:** plain-HTTP connections to Ubuntu's package mirrors failed
  from this laptop, so `/etc/apt/sources.list` uses `https://` mirrors.
- **No IPv6** inside WSL (default NAT networking). Most tools fall back to IPv4
  silently; Supabase's direct connection cannot (§5, Connecting).
- **Outgoing SSH is reset**, on every network tested, from both WSL and Windows,
  including GitHub's SSH-over-443 endpoint. The cause was never found. Git uses
  HTTPS (§12); Postgres connections are unaffected.

---

## 11. Design (done before Slice 3)

*Until 8 November 2026 this section was "The design handoff (optional,
post-v1)":* v1 would get a plain look from Claude, and the first user, a
junior UX/UI designer, might redesign it after v1. **That was reversed in the
design step.** Tokens make colours and fonts cheap to change later, but not
layout and interaction: how the graph handles 90 days on a phone, how the
popup moves between days, how the entry form unfolds. Slices 3–9 build all
of those, and redesigning them after v1 would mean rebuilding screens. Pe'er
also found the shell looked "like some admin-control page".

**How it was done.** Two Claude skills: Anthropic's `frontend-design` plugin
(installed for Pe'er's user only, so nothing in the repository) and the
built-in `dataviz` skill for the charts. Claude wrote a design plan and built
a clickable phone mock with made-up data. Pe'er reviewed it on his phone in
four rounds; he approves the design alone. The result is `design-brief.md`,
and the mock is `docs/design/mock.html`.

**The Figma route stays optional,** unchanged. **She has no Figma plan**, and
nothing in v1 depends on it.

If it does happen: Figma's official MCP server gives Claude Code structured access
to Figma files — components, variables, layout — and can generate code from
selected frames. It also works in reverse, sending live web interfaces into Figma
as editable layers, so she could pull our v1 screens in as a starting point rather
than redrawing them.

Caveats:

- It is not pixel-perfect magic. It works best when her file uses components and
  variables and our code uses matching names — hence the design-token decision in
  section 8.2, which is worth keeping regardless.
- *Unverified:* what a Figma plan would need to allow for MCP usage; some guides
  suggest the official route needs a paid plan. Only worth checking if she decides
  to do it.

Free and worth doing either way: her check that the design reads well on her
phone early in the morning (`build-order.md` §6).

---

## 12. Development practices

### Testing

- Go's standard-library `testing` package; no dependencies needed.
- **Unit tests** for the FAM domain logic — the test vectors in
  `docs/fam-rules.md` §12 are the tests, written before the implementation.
- **Integration tests** for API endpoints against a throwaway PostgreSQL container.
- No frontend tests in v1. *Since 0e* the Go side of serving the frontend
  is tested (`internal/web`, `internal/api/router_test.go`) on an in-memory
  file tree, so no build is needed, and CI's smoke test checks the built
  image (below).
- **Highest-value test: AC-16 isolation** — proven twice, once through the API and
  once directly against the database as the application role with the wrong user
  id set, which is the only thing that proves RLS is active rather than merely
  enabled (`docs/fam-rules.md` §12.7). Runs on every change.

### Code quality

`gofmt` (formatting is not a debate in Go) and `golangci-lint`; Prettier and
ESLint on the frontend. *As built in 0e:* ESLint is type-aware
(typescript-eslint `recommendedTypeChecked`, plus the Rules of Hooks) and
Prettier keeps its defaults; `make lint` and CI run both (`npm run lint`).
`npm run format` rewrites files to Prettier's style.

### CI: GitHub Actions

Build, test, lint. A failing run shows a red X on the pull request. This is what
makes "Claude writes, Pe'er reviews" safe — a second opinion that never gets
tired. Since 0c′ it also deploys every merge to `main` (§7).

*As built in Phase 0a* (`.github/workflows/ci.yml`):

- **Triggers:** every pull request, and pushes to `main`. Not every push to every
  branch, because a PR already runs CI on its branch.
- **One job, named `ci`.** That name is the required status check on `main` (see
  Git workflow below), so **renaming the job blocks every PR** until branch
  protection is updated to match.
- Go comes from the `go` line in `go.mod` (CI installs the newest 1.27.x). The
  golangci-lint version matches the Makefile.
- *Added in 0b:* a last step, **Build image**, runs `docker build` (no push, no
  credentials), so `main` can't receive a Dockerfile that doesn't build.
- *Added in 0c:*
  - A **`postgres:17` service container**, with the same `pg_isready` check
    as `compose.yaml`. Steps wait for it to be healthy, never for a fixed time.
  - **Generated code is current:** runs `make sqlc` and fails if anything
    changed, so hand-edits and a forgotten regeneration can't merge.
  - **Migrate:** runs `make migrate-up`, so a migration that doesn't apply to
    an empty database fails the PR before it can reach production.
  - **Test** with `MADAM_TEST_DATABASE_URL` set, which switches on the tests
    that need a database. They skip when it's unset, and fail when it's set
    but unreachable, so CI can't pass by losing its database. It runs with
    **`-count=1`**: `setup-go` restores Go's test-result cache, and Go can't
    see the database, so a docs-only change produced `(cached)` passes for
    the database tests too. In 0d that could hide a broken RLS migration.
  - The Go cache now also keys on `tools/go.sum`. On a cold cache the first
    run took about 4 minutes, mostly compiling sqlc and goose.
- *Changed in 0d:* the tests connect as **`madam_app`**
  (`MADAM_TEST_DATABASE_URL`), the role the server uses, so the isolation test
  I3 sees Row Level Security. **Migrate** still runs as the owner `madam`,
  then sets `madam_app`'s throwaway password with the runner's `psql`.
- *Added in 0c′* (how it works: §7, As built in Phase 0c′):
  - A second job, **`deploy`**, after `ci`, only on `main`. It's skipped on
    PRs and isn't a required check.
  - A **`workflow_dispatch`** trigger: the "Run workflow" button.
  - Runs on `main` are **never cancelled** by a newer one; they queue.
- *Added in 0e* (why: §8.4), in the same `ci` job so the required check is
  unchanged, before the Go steps:
  - `setup-node` with `node-version-file: .nvmrc` and npm's download cache
    keyed on `frontend/package-lock.json`.
  - **Node versions agree:** `.nvmrc` must equal the Dockerfile's `node:`
    tag.
  - **Frontend install** (`npm ci`), **Frontend lint** (ESLint, then
    Prettier's check), and **Frontend type check and build** (`make
    frontend`, which also copies the build into `internal/web/assets`). So
    `go build`, the tests and golangci-lint all see the real frontend.
  - After **Build image**: **Smoke test image** runs the image on the
    runner's network against the service Postgres, waits until it answers,
    and runs `deploy/smoke-test.sh`. "Nothing under `/api/` reaches the
    page" is therefore checked on every PR against the image that would
    deploy.

**Dependabot** (Phase 0a): weekly version updates, one grouped PR per ecosystem
(`gomod` in `/backend`, `github-actions`, since 0b `docker` for the
Dockerfile's base images, and since 0c `gomod` in `/tools`), configured in
`.github/dependabot.yml`.
*Since 0e:* **`npm` in `/frontend`**, with a **7-day cooldown** (a release
is proposed only once it is a week old, because compromised npm versions are
usually found and pulled within days) and TypeScript majors held back until
typescript-eslint supports 7. *Since Slice 6:* Recharts and `react-is` are
held back entirely (§8, the graph). The `docker` entry holds back Node majors (odd
majors are never LTS; a major move is a decision). A Dependabot PR that moves
the `node:` tag fails "Node versions agree" until `.nvmrc` is updated on the
same PR. Dependabot's own runs also appear on `main`
(`gh run list --branch main`), so look for CI's run with `--workflow ci.yml`:
in 0e, four Dependabot runs crowded an unfiltered list, and the merge's CI
run looked missing when it wasn't.
Dependabot alerts and security updates are also switched on in the repository
settings. Actions are pinned to major tags (`@v7`), not commit SHAs, so the diffs
stay readable.

**Known flakiness, unexplained:** on this repository GitHub has sometimes failed to
start a run, or reported a finished run as still in progress for up to half an
hour (`build-log.md`, Phase 0a). Check `gh run list` and the step timestamps
before suspecting the workflow. Since 0c′ a run that never starts is a deploy
that never happens: start it with "Run workflow" on `main` (§7).

*Added in 0f:* the **Supabase keepalive**, `.github/workflows/keepalive.yml`
(what it keeps awake and with which credential: §5, Mitigation). It's a
separate file because a schedule in `ci.yml` would run the whole CI four times
a day.

- **Schedule:** `41 2,8,14,20 * * *` (UTC), plus `workflow_dispatch` for
  testing by hand. GitHub's docs: the schedule "can be delayed during periods
  of high loads… High load times include the start of every hour… some queued
  jobs may be dropped." Hence :41, and four runs a day: Supabase asks for "a
  few user requests to the database each day", and a dropped run then doesn't
  matter. Scheduled workflows run only on the default branch. *Observed on
  the first day:* nothing ran at 14:41 UTC, and the first scheduled run
  started at 19:00 UTC, which isn't a slot. Expect hours of delay, and judge
  the schedule by days, not by slots.
- **Two jobs,** `production` and `dev`, so a failure names the project.
  **Never name a job `ci`**, the required check. There's no `pull_request`
  trigger, so the workflow never posts a check on a PR and can't become
  required by accident.
- **Least privilege:**
  - `permissions: {}`. The run log still shows `Metadata: read`, which GitHub
    always grants. `dev` adds `contents: read` for a sparse checkout of
    `backend/certs`, with `persist-credentials: false`.
  - There is **no `id-token`** permission, so the workflow can't ask for the
    token deploys use. The deploy condition (§7) also names `ci.yml` only,
    re-read in 0f.
- **Actions:** only `actions/checkout@v7`, by major tag like the rest.
  Dependabot's `github-actions` entry already covers every workflow file. The
  jobs use the runner's `curl` and `psql`.
- **Failing safely:**
  - `timeout-minutes: 5` per job. curl and psql retry a couple of times, 30 s
    apart, to ride out a blip, so a paused project still fails within about
    two minutes. The next run, six hours later, is the real retry.
  - A guard refuses the secret unless it's a `postgres://` or `postgresql://`
    URL with `verify-full`, like the server (`cmd/server/db.go`), so a bad
    value can't quietly try a local socket.
- **Who hears about a failure:** "Notifications for scheduled workflows are
  sent to the user who initially created the workflow". The recipient changes
  to whoever later edits the cron line or re-enables the workflow. Email
  needs Settings → Notifications → System → Actions → Email (opt-in), ideally
  with "Only notify for failed workflows".
- **Finding its runs:** `gh run list --workflow keepalive.yml` (`--event
  schedule` for scheduled ones only). Run it by hand with `gh workflow run
  keepalive.yml --ref main`.

### Git workflow

- `main` is always deployable and protected; no direct pushes. Branch protection:
  a pull request is required (no approvals, since there is one person), linear
  history, and no bypass for admins. **Required status check: `ci`**, added in
  Phase 0a. It's tied to the GitHub Actions app, so no other tool can post a
  `ci` result that satisfies it. It's *not* strict: a PR doesn't have to be
  rebased onto the latest `main` before merging, which saves Dependabot PRs from
  forcing each other to rebase.
- One **short-lived branch per chunk of work**: `feature/daily-entry`,
  `fix/ghost-toggle`. Branch when a change takes more than one commit, is
  experimental, or might be thrown away. Branches are deleted automatically after
  merging — long-lived branches are how solo projects rot. The PR page keeps the
  full history, and "Restore branch" is there if ever needed.
- **Merge via pull request, even solo.** The PR page is where diffs get reviewed
  and "why" gets asked, and where CI runs.
- **Squash merge only** (the other merge methods are disabled in the repository
  settings), so each feature lands as one clean commit. Reverting a feature means
  reverting that one commit.
- Small commits, clear messages ("Add adjusted-temperature calculation", not "stuff").
- `.gitignore` excludes `.env`, binaries and `node_modules`. **No secrets in Git, ever.**
- Git talks to GitHub **over HTTPS**, with `gh` as the credential helper, and
  commits are **signed with an SSH key** so GitHub marks them verified. Commits use
  GitHub's noreply email address, so no personal email is published in the
  history. (SSH transport to GitHub is reset from the development laptop; §10.)
- Tag `v1.0.0` when she starts relying on it.

Rejected: **git-flow** (permanent `develop` branch, release branches) as overkill
for one person.

### Repository visibility

**Public from day one.** _Changed during setup. This section previously said
"private during the build; public at v1 after a review pass."_

Why it changed: on GitHub's free plan, **protected branches exist only on public
repositories**, so "private" and "`main` is protected" could not both be true
without paying. Starting public is also common practice, and the repository never
holds user data — that lives in Supabase, never in Git.

What the original reasoning protected against still stands: **secrets committed
to a public repo are in the history forever**, and public repos are scanned by
bots within minutes. The defences, all in place before the first commit:

- `.gitignore` excludes `.env` and every `.env.*` except `.env.example`, from the
  first commit onward. Tested: a dummy `.env` did not appear in `git status`.
- GitHub **secret scanning and push protection** reject pushes that contain
  recognised secret formats. Verified **enabled** on the repository.
- **Claude Code is denied reading `.env` files** by `.claude/settings.json`
  (committed). Tested: a read attempt was blocked. It is a guardrail, not a vault:
  it covers Claude's file tools and the shell commands Claude Code recognises, not
  a script that opens the file by itself.
- Secrets live only in a local `.env` and in Cloud Run configuration (§9) — never
  in the documents, `CLAUDE.md`, or test fixtures.
- **If a secret is ever pushed: rotate it first**, then clean the history.
  Rotation is the actual fix; once bots have seen a secret, rewriting history is
  only tidying.

The documents refer to **"the first user"**, never by name or relationship, for
the same reason: everything committed is public, permanently.

The review pass before v1 (`build-order.md` Slice 10) stays, as a final sweep
rather than a gate: scan history for secrets, confirm every query filters by user,
confirm RLS policies exist on every table, check the README.

### Decided in the Slice 10 plan (15 December 2026): the review pass

Approved by Pe'er. The sweep's list is `build-order.md` §4 Slice 10; this
says how each item is done, and why.

**Scanning the history for secrets: our own search, not a scanner.**
- *What it reads:* a `git clone --mirror` of GitHub's repository, made in
  a scratch folder. A mirror has every ref GitHub serves, and that is more
  than a clone's: besides `main` and the four `spike/*` branches, GitHub
  keeps **`refs/pull/N/head` for every pull request** (132 on 14 December
  2026). Squash merging means each one holds commits that `main` never
  had, and deleting the branch doesn't delete them. Also every PR's
  description and comments, read with `gh`, which are just as public.
- *What it looks for:* our own formats. `sb_secret_`; `whsec_` (the hook's
  signing secret); a `postgres://` or `postgresql://` URL with a password
  before its `@`; JWTs (`eyJ`); `PRIVATE KEY` blocks and `"private_key"`
  (a Google service-account file); `AIza` (a Google API key); GitHub
  tokens (`ghp_`, `gho_`, `github_pat_`); any `r-*.png` ever committed;
  and personal email addresses.
- *Committed* as `deploy/scan-history.sh`, so it runs again before
  sign-up opens beyond the invite code (`build-order.md` §5).
- *Alongside:* GitHub's own secret scanning, enabled since setup, which
  covers the full history for its partners' formats. It had **no alerts**
  on 14 December 2026.
- *Rejected:* **gitleaks** (around 150 rules, so it finds formats we
  didn't think of; but it is third-party code run over the repository, a
  new dependency even through its Docker image). **trufflehog** checks
  whether a found key still works by **sending it to the provider**, which
  is the one thing a scan must never do.

**What counts as a finding.**
- *A credential* (a key, a password, a signing secret, a live token):
  rotate it first, as above. Rewriting history can't do much here anyway,
  because the `refs/pull/*` copies can't be deleted by us, only by
  GitHub's support.
- *Personal data* (the first user's name or relationship, Pe'er's
  personal address, the test account's address, real readings): removed
  going forward. Whether to also rewrite history is Pe'er's call.
- *Not findings, and recorded as looked at:* `sb_publishable_` keys
  (served to every visitor by `/api/config`), project refs and the Cloud
  Run URL (public by design), the local container's throwaway password,
  and the made-up sessions in the browser checks.
- *The invite code* has no format to search for, and only Pe'er knows
  it, so only he can search for it.

**Leaving `/design`: three uses, three answers.**
- *A doorway* (onboarding, day, graph, cycle, stats and settings, and
  `auth-first-use.mjs`'s second tab). They open `/design` only to have a
  page of the app's origin that runs no app code, so they can put a
  made-up session into `localStorage` before the app starts. They will
  open **an unknown `/api/` path** instead: same origin, no app code, and
  a JSON 404 that `router_test.go` and the smoke test already keep that
  way. *Assumed, and measured first:* Chrome gives a 404 page its own
  `localStorage`. *Rejected:* CDP's `DOMStorage.setDOMStorageItem` before
  the origin has a page (unmeasured); `Page.addScriptToEvaluateOnNewDocument`
  (it puts the session back after every Log out); the log-in page
  (auth-js is running there and could touch the session at the same
  moment).
- *The gallery's checks* in `auth-screens.mjs` (61 `check(` calls in the
  source, some inside loops). Each one is listed in the PR as already
  done on a real screen, moved to the script of the screen that uses the
  component, or dropped because no screen can reach that state, with the
  reason.
- *`chart.mjs`* (67 `check(` calls in the source): the alignment, the
  colour audit, Cycle view's widths and the bars. It becomes **staged**,
  like `graph.mjs`: it answers `/api/me`, `/api/days` and `/api/cycles`
  itself with the same made-up days, moved from `DesignPage.tsx` into the
  script, and measures the real home graph, Cycle view and Cycles screen.
  *Rejected:* adding the measurements to `graph.mjs`, `cycle.mjs` and
  `stats.mjs` (already long, and about behaviour, not geometry); a test
  library with a fake DOM (it lays nothing out, and it's a dependency); a
  test-only image that keeps the page (the checks must see the image that
  ships, with its CSP).
- The gallery's own `p-*` screenshots are pictures of a page that will
  no longer exist, so they leave the repository with it.

**The `user_id` filter: a one-time read, and a lasting test.**
- *RLS and `FORCE`* are already a test: `TestSchemaChecklist` reads the
  catalog on every PR. It is also run against madam-dev (`make
  test-integration DB=dev`). On production, `make migrate-prod` shows
  goose's status before it asks anything; Pe'er cancels at the question.
  That shows the same migrations, and nothing pending, without reading a
  row.
- *The queries* (24 `-- name:` entries in six files on 14 December 2026)
  are read once, and each one's filter is recorded in `data-model.md`.
- *A test with no database* then keeps it true: comments stripped, every
  statement that names a table holding user data must filter by
  `user_id` (by `id` on `users`; for an `INSERT`, write it). `Ping`,
  `SetUserID` and `CurrentRole` touch no table. It would have failed for
  the `DeleteCycleStart` bug of Slice 5. A quick scan of the files for
  this plan was fooled by semicolons inside comments, which is why a
  one-time read isn't enough.
- *Considered:* recording which named queries run during the isolation
  tests (sqlc puts `-- name:` into each query's text) and failing if any
  never ran as the wrong user. A stronger proof, at the cost of a wrapper
  around the database connection. Not now.

**The README and the licence.**
- *The README* says what Madam is; that it is **invite-only, built for
  one person, and holds health data**, so the live link shows the log-in
  screen and sign-up needs a code; that it draws the chart and doesn't
  say which days are fertile (`spec-v1.md` §14), and isn't a medical
  device. Then how her data is protected, how it was built (these
  documents, `fam-rules.md`'s vectors, the browser checks, the build
  log), how to run it (with your own Supabase project), and the licence.
  It has no "built with" line.
- *The live URL is in it.* It is already public in
  `deploy/browser-check/README.md`, and two instances at most and the
  spend cap (§7) limit what a bot can cost.
- *Its screenshots* are `p-*` files only (made-up data), linked where
  they already are, each looked at before it is used. Never `r-*`.
- *The licence* is **MIT**, for the code and the documents. The font,
  Atkinson Hyperlegible Next, comes from `@fontsource-variable` with its
  own SIL Open Font License 1.1; no font file is committed, and the
  README names it.

**What `v1.0.0` waits for.** §12 already says when: "when she starts
relying on it". On 15 December 2026 she doesn't yet, so Slice 10 can be
done without the tag. Pe'er says when; Claude then makes an annotated tag
on that merge and drafts the release notes from the build log. Before it:
- *Every check on a phone that she will use.* **She uses an iPhone**, so
  every iPhone item in `CLAUDE.md`'s verification list blocks the tag:
  Save under the home bar, a focused box zooming, the time box, the
  graph's swipe, sheet and Back, and whether the session survives a week
  unused. So do Settings, °F, Cycle view and the Cycles screen on a real
  phone.
- *Not before it:* production's timings (measuring them means requests
  against real accounts), and what belongs to the legal check before
  sign-up opens (`build-order.md` §5: logs and backups after a deletion,
  a hook that never answers, spam for others). The first month's bill is
  due now, and is checked in this slice, but doesn't hold the tag.

**The CLAUDE.md trim, in its own PR, last.** It is 597 lines, and says it
is "short on purpose".
- *The verification list* moves to `build-order.md` §6, which already
  points at it.
- *Most of "Non-obvious things that will bite you"* moves to a new
  `docs/pitfalls.md`, grouped by area (database and RLS, Supabase, Cloud
  Run and deploying, auth, the frontend and the checks). One file kept
  them findable; spreading them through this document would bury them
  in a file of over 4,600 lines.
- *It keeps* the table of documents, the stack, the layout, the commands,
  the conventions, how to work with Pe'er, and the few pitfalls that do
  harm silently, one line each.

**The order of the PRs.** Claude merges 1–3, 8 and 10, and stops for
Pe'er before 4–7, 9, 11 and the tag. Each of 4–7 runs the whole `make
browser-check`, the real passes included, and the pictures are looked at.
1. This plan.
2. `deploy/scan-history.sh`, and what it found.
3. The `user_id` test, and the table of queries.
4. The checks' doorway off `/design`, and which screenshots are kept
   (`deploy/browser-check/README.md`).
5. The gallery's checks onto the real screens.
6. `chart.mjs` staged on the real screens.
7. `/design` removed: `DesignPage.tsx`, its route, its screenshots and the
   documents' mentions.
8. `LICENSE`.
9. `README.md`.
10. The slice's record.
11. The CLAUDE.md trim.

### As built in Slice 10: the history scan (15 December 2026)

`deploy/scan-history.sh`, run on 15 December 2026, read **138 refs and
306 commits** in 54 seconds. Only 129 of those commits are on `main`; the
rest are in pull requests' refs and the spikes. With every PR's text,
that came to 131,168 lines. (A run an hour earlier, with this slice's
first PR still open, read 140 refs: an open PR adds a branch and a
`refs/pull/N/merge`.) It found **no finding**:
- **No real credential.** It flagged 12 candidates, and each one is made up:
  - The two `whsec_` values are base64 for `local-hook-secret` (the
    Makefile's local default) and `ci-hook-secret` (CI's smoke test).
  - The two `sb_secret_` values are fixtures in `config_test.go` and
    `identity_test.go`.
  - The eight database URLs are the local container's `madam` and
    `madam_app` passwords, and made-up `u:…@db.example.com` URLs in
    `cmd/server/db_test.go`.
- **No personal data.** No personal email address anywhere, and no
  `r-*.png` ever committed.
- **No JWT, private key, Google key or token, GitHub token or Supabase
  access token.**
- **GitHub's own secret scanning:** no alerts.

How it reads, and why each part is there:
- **Only added lines.** A deleted line was added by an earlier commit, so
  the history is read once.
- **It never prints a candidate in full.** A database URL keeps its user
  and host, and its password shows only when it is a placeholder or the
  local throwaway. Everything else keeps its first 10 characters, which
  was enough to recognise every fixture above. The same text in a pull
  request's commit and in its squash on `main` is counted, not repeated.
- **It exits 1 when there is any candidate,** so it can't be read as a
  pass by accident. Today's 12 make that its normal answer, and the list
  above is what to compare a later run with.
- **Needs** `git`, `gh` logged in, and an `awk` with `{n,}` intervals
  (GNU awk on this machine).

---

## 13. Open items after setup

Decided at step 4 and no longer open: the charting library (§8.3), the free plan
(§5), the palette (§8.2), the Figma handoff (§11), Row Level Security
(`data-model.md` §9), and repository visibility (§12). Decided during setup: the
Cloud Run region and the cost guardrails (§7), the Supabase region and project
options (§5). Decided in the design step: the visual design and a self-hosted
font (§8.2, §11, `design-brief.md`).

**Still genuinely open:**

- **Supabase restore window** — docs say one year, older sources say 90 days.
  Re-check before relying on it. (Re-checked in 0f, 7 November 2026: still one
  year in the docs.)
- **Palette contrast in practice** — the numbers in §8.2 and `design-brief.md`
  §3 set the limits; the first user should confirm the result is readable on
  her phone.

**Moved to the build's verification list** (answers require measuring, not
deciding — also listed in `CLAUDE.md`):

- The first month's billing report: confirm the spend cap measured gross usage and
  the bill stayed at zero (§7).

*Answered in the invite-code spike:* the typed invite code reaches Supabase's
"before user created" hook as `user.user_metadata.invite_code` (§4, As built
in the invite-code spike).

*Answered in Phase 0d:* creating the non-owner application role (§5, Database
roles; `data-model.md` §9).

*Answered in Phase 0c:* how Cloud Run connects and the Belgium–Frankfurt latency
(§5, Connecting), table ownership (§5, Database roles), and the pgx/sqlc type
mappings and `-infinity` round-tripping (`data-model.md` §10).
