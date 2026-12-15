# Madam

A mobile-friendly web app that replaces a paper basal body temperature
chart, for the fertility awareness method. Each morning she logs her
temperature, and optionally bleeding, cervical secretion and notes. Madam
draws the chart, numbers her cycles and keeps their statistics.

<p>
  <img src="deploy/browser-check/screenshots/p-graph-home.png" width="200" alt="The graph: the last 14 days of temperatures on chart paper, with rows for the date, cycle day, bleeding and secretion">
  <img src="deploy/browser-check/screenshots/p-cycle-finished.png" width="200" alt="Cycle view: one whole cycle, its start marked, the temperatures rising in its second half">
  <img src="deploy/browser-check/screenshots/p-day-existing.png" width="200" alt="A day's entry: the temperature, the time it was measured and what it counts as, the cycle-start switch, bleeding and secretion">
  <img src="deploy/browser-check/screenshots/p-cycles.png" width="200" alt="The Cycles screen: average, shortest, longest and latest length, a bar for every cycle, and the list">
</p>

*The pictures are made-up data, drawn by the browser checks.*

**It draws the chart. It doesn't say which days are fertile,** and it isn't
a medical device. Reading the chart stays with the person who keeps it
(`docs/spec-v1.md` §14).

## Who it's for

Madam is built for one person and **holds health data**, so it is
invite-only. The live app is at
<https://madam-966460417479.europe-west1.run.app>, but you'll see the log-in
screen there: creating an account needs an invite code. It is built to be
opened to more people later, with each account kept apart from the others.
Opening it publicly waits for a legal and privacy check (GDPR, and Israel's
Privacy Protection Law).

## How her data is protected

- **Every account is kept apart in the database itself.** PostgreSQL's row
  level security is on and forced on every table holding her data. The app
  connects as a role that owns nothing and can't bypass it, and sets the
  account's id for each transaction. Every query also filters by that id
  itself, and a test reads every query and fails one without the filter
  (`docs/data-model.md` §9).
- **It stays in the EU:** the database in Frankfurt (Supabase), the server
  in Belgium (Google Cloud Run). The connection between them verifies the
  database's certificate.
- **Sign-in is Supabase Auth.** The server checks each request's token
  itself, and the page talks only to its own server and to Supabase (a
  strict Content Security Policy).
- **Deleting the account deletes everything:** her rows, then her login.
- **No secret is in this repository or in GitHub.** Production's live in
  Google's Secret Manager, and deployments sign in without stored keys
  (Workload Identity Federation). `deploy/scan-history.sh` searches
  everything GitHub serves, pull requests included, for anything that
  looks like a secret.
- What it is not: **end-to-end encrypted.** The server can read her data,
  as it must to draw the chart. Whether Supabase's logs or backups keep
  anything after a deletion is not yet checked; it is part of the legal
  check above.

## How it was built

Written down before it was coded, in `docs/`:

| Document | What it holds |
|---|---|
| `fam-rules.md` | The chart's rules: the exact arithmetic and conditions, and the test vectors every rule is tested against |
| `spec-v1.md` | What the app does: screens, flows, acceptance criteria |
| `data-model.md` | Tables, columns, constraints and why |
| `tech-stack.md` | Every technical decision, what was rejected, and what was measured |
| `design-brief.md` | How every screen looks and behaves to the touch |
| `build-order.md` | What was built in what order, and its acceptance criteria |
| `build-log.md` | What was decided and learned in each phase |

The rules live in Go with no HTTP and no SQL (`backend/internal/fam`), so
each rule is a plain unit test. Every screen is also driven in a real,
headless Chrome at phone width, over made-up data and against the real
server (`deploy/browser-check/README.md`). Every merge to `main` is tested
and deployed by GitHub Actions.

**Stack:** Go with chi, sqlc and goose · Supabase PostgreSQL and Auth ·
React, TypeScript, Tailwind and Recharts, embedded in the Go binary ·
Google Cloud Run.

## Running it

You need Go (the version in `backend/go.mod`), Node (exactly the version in
`.nvmrc`), Docker, `psql`, and your own Supabase project for sign-in. The database
runs locally in Docker; Supabase is only needed for Auth.

1. Copy `.env.example` to `.env`, and fill in your project's URL,
   publishable key and secret key (`MADAM_DEV_SUPABASE_URL`,
   `MADAM_DEV_PUBLISHABLE_KEY`, `MADAM_DEV_SECRET_KEY`). The file says
   where each is in Supabase's dashboard. Its Auth settings (the site URL
   and the redirect for password resets) are in `docs/tech-stack.md` §4.
2. `make db-up` starts the local PostgreSQL, and `make migrate-up` creates
   the tables.
3. `make dev` runs the server and the page; open <http://localhost:5173>.

`make test` runs the Go and the page's tests; the other commands are
listed in `CLAUDE.md`. The sign-up
invite code is a Supabase "before user created" hook pointing at the
server. Without it, sign-up is open (`docs/tech-stack.md` §4).

## Licence

MIT (`LICENSE`), for the code and the documents. The font, Atkinson
Hyperlegible Next, comes from `@fontsource-variable` under its own SIL Open
Font License 1.1.
