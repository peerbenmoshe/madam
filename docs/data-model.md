# Madam — Data Model

_Status: decided by Pe'er in step 3. Source of truth for tables, columns and
constraints. `spec-v1.md` remains the source of truth for behaviour._

_Amended at step 4 (rules and setup):_
- _**§9 is reversed.** Row Level Security **is** part of our isolation, from day one, as a second layer behind the `user_id` filter. The step-3 version of §9 said the opposite; it was written before that decision and is superseded._
- _**`updated_at` is set by a database trigger** (§4.2), not by application code._
- _**The 20–50 °C `CHECK` is kept**, and gains a twin in Go so the user never meets the database error (§4.2, §7)._
- _§10's open items are down to two, both requiring measurement rather than decision._

_Amended in Phase 0c (Nov 2026): the `users` table exists (migration `00001`).
§8.2, §9 and §10 record what was measured: the pgx/sqlc type mappings,
`-infinity` round-tripping, and who owns tables on Supabase, including that its
`postgres` role bypasses RLS and that Supabase grants its API roles access to
new tables._

_Amended in Slice 1 (8 November 2026): `users` gains a planned column,
`cycle_start_unknown`, for the onboarding answer (§4.1, §6.2). Slice 3's
migration adds it._

_Amended in the Slice 3 plan (14 November 2026): migration `00003` will add
that column and create `cycle_starts` and `measurement_time_periods`. §4.3
and §4.4 gain each table's grants, §4.4 a `CHECK` on the time, §7 three rows,
and §10's last open item is decided: sqlc's `pgtype.*` types stay
(`tech-stack.md` §6)._

_Amended after Slice 3 (14 November 2026): migration `00003` is built and in
production. §4.3, §4.4 and §9 say what was built and measured, and the ERD
shows `cycle_start_unknown`._

_Amended after Slice 4 (16 November 2026): migration `00004` is built and in
production. §4.2 and §9 say what was built and measured; §9's checklist now
requires a policy's `USING` and `WITH CHECK` to be the same expression._

_Amended in the Slice 5 plan (28 November 2026): §4.3 says what the day
screen writes to `cycle_starts`, and that Slice 5 needs no migration._

_Amended after Slice 5 (1 December 2026): §4.3 says what was built and
measured on `cycle_starts`._

_Amended in the Slice 7 plan (12 December 2026): §6.2 names the days before
the first cycle start. No migration._

_Amended in the Slice 9 plan (13 December 2026): §4.4 gains migration
`00005`, which grants `madam_app` `DELETE` on `measurement_time_periods` for
undo; §8.8 says what account deletion does with a token still held
elsewhere. Units and deletion need no migration: `madam_app` already holds
`UPDATE` and `DELETE` on `users`._

_Amended in Slice 10 (15 December 2026): §9 records every query read, and
the test that keeps each one filtered by its user. No migration._

---

## 1. Principles

Three rules decide almost every choice below.

1. **Store facts, derive opinions.** The database holds what was measured and
   what the user declared. Cycle days, cycle lengths, adjusted temperatures,
   late/early status and every statistic are computed on read. (`project-brief.md`,
   Principle 1.)
2. **If the database can enforce it, the database enforces it.** A constraint
   survives a bug in the application; a comment does not.
3. **One representation per meaning.** No column where two different values mean
   the same thing (e.g. `NULL` and `{}` for an empty set), because that is where
   queries silently miss rows.

Four tables, no surrogate IDs, no soft deletes.

---

## 2. ERD

```mermaid
erDiagram
    users ||--o{ entries : "records"
    users ||--o{ cycle_starts : "marks"
    users ||--o{ measurement_time_periods : "sets"

    users {
        uuid id PK "= Supabase Auth user id"
        temperature_unit temperature_unit "default celsius"
        timestamptz onboarded_at "NULL until onboarding done"
        boolean cycle_start_unknown "the onboarding answer"
        timestamptz created_at
    }

    entries {
        uuid user_id PK,FK
        date entry_date PK
        integer temperature_milli_c "nullable, thousandths of degC"
        time measured_at "nullable, paired with temperature"
        bleeding_level bleeding "NOT NULL default none"
        secretion_category secretion_category "nullable"
        sensation sensation "nullable"
        smallint secretion_amount "nullable, 1-3"
        text secretion_description "nullable"
        cervix_firmness cervix_firmness "nullable"
        cervix_position cervix_position "nullable"
        text_array disturbances "NOT NULL default empty"
        text_array symptoms "NOT NULL default empty"
        intercourse_record intercourse "nullable"
        text notes "nullable"
        timestamptz created_at
        timestamptz updated_at "set by trigger"
    }

    cycle_starts {
        uuid user_id PK,FK
        date start_date PK
        timestamptz created_at
    }

    measurement_time_periods {
        uuid user_id PK,FK
        date valid_from PK "first row = -infinity"
        time measurement_time
        timestamptz created_at
    }
```

**What is deliberately not in the diagram:**

- **Supabase's `auth.users`.** It lives in the auth provider and holds email and
  password hash only. Our `users.id` carries the same UUID, but there is no
  foreign key between them — see §8.1.
- **Cycles.** A cycle is not a table. It is the span between one `cycle_starts`
  row and the next. See §6.2.
- **A settings table.** Settings are columns on `users`. See §8.6.
- **RLS policies and the `updated_at` trigger.** Both live in goose migrations
  alongside the tables; see §9 and §4.2.

---

## 3. Enum types

Closed sets are Postgres `ENUM` types, so an invalid value is rejected by the
database and sqlc generates a Go type with named constants — a misspelling fails
to compile instead of failing at runtime.

| Type | Values |
|---|---|
| `temperature_unit` | `celsius`, `fahrenheit` |
| `bleeding_level` | `none`, `spotting`, `bleeding` |
| `secretion_category` | `clear_stretchy`, `milky`, `sticky` |
| `sensation` | `dry`, `creamy`, `wet` |
| `cervix_firmness` | `firm`, `soft` |
| `cervix_position` | `high_open`, `low_closed` |
| `intercourse_record` | `none`, `protected`, `unprotected` |

**The two array columns are `TEXT[]` with a `CHECK`, not enum arrays.** Adding a
value to a Postgres enum is easy; removing or renaming one is not, and
`spec-v1.md` §5.1 explicitly calls the disturbance list tunable. A `CHECK`
constraint can be altered in a single migration. Symptoms follow the same
pattern for consistency between the two array columns.

Allowed values:

- `disturbances`: `alcohol`, `poor_sleep`, `illness`, `medication`, `travel`,
  `vacation`, `new_thermometer`, `uti`, `yeast_infection`
- `symptoms`: `breast_tenderness`, `bloating`, `pms`

Disturbances and symptoms stay **separate columns**. They look alike but mean
different things: a disturbance changes how the reading is drawn (hollow ring,
line skips it), a symptom is only recorded. Merging them would force the drawing
code to know which members of one set are the chart-affecting ones.

---

## 4. Tables

### 4.1 `users`

| Column | Type | Null | Notes |
|---|---|---|---|
| `id` | `UUID` | no | **PK.** The UUID issued by Supabase Auth. |
| `temperature_unit` | `temperature_unit` | no | Default `celsius`. |
| `onboarded_at` | `TIMESTAMPTZ` | yes | `NULL` until onboarding is finished. |
| `cycle_start_unknown` | `BOOLEAN` | no | Default `false`. `true` when onboarding answered "I don't know". Added by migration `00003` (Slice 3). It means nothing while `onboarded_at` is `NULL`. |
| `created_at` | `TIMESTAMPTZ` | no | Default `now()`. |

No email, no password, no name — identity is the auth provider's job and
duplicating the email here would only create two versions of the truth.

`onboarded_at` exists to solve one specific problem from `spec-v1.md` §8.4:
"no cycle starts because she chose *I don't know*" and "no cycle starts because
she hasn't finished onboarding" otherwise look identical.

`cycle_start_unknown` solves the next problem down (Slice 1): once onboarding
has finished, entries before the first cycle start show `?` after "I don't know"
but blank after a known date followed by backfilling (`fam-rules.md` §5.2–§5.3).
Both leave the same rows behind, so the answer itself has to be stored.

### 4.2 `entries`

One row per user per date (`spec-v1.md` §5.3).

| Column | Type | Null | Notes |
|---|---|---|---|
| `user_id` | `UUID` | no | **PK**, FK → `users(id)` `ON DELETE CASCADE`. |
| `entry_date` | `DATE` | no | **PK.** The date the entry is *about*. |
| `temperature_milli_c` | `INTEGER` | yes | Raw measured value in **thousandths of °C**. 36.62 °C → `36620`. |
| `measured_at` | `TIME` | yes | Actual measurement time, minute precision. |
| `bleeding` | `bleeding_level` | no | Default `none`. |
| `secretion_category` | `secretion_category` | yes | |
| `sensation` | `sensation` | yes | |
| `secretion_amount` | `SMALLINT` | yes | `CHECK` between 1 and 3. |
| `secretion_description` | `TEXT` | yes | Free text (colour, texture, stretch). |
| `cervix_firmness` | `cervix_firmness` | yes | |
| `cervix_position` | `cervix_position` | yes | |
| `disturbances` | `TEXT[]` | no | Default `'{}'`. |
| `symptoms` | `TEXT[]` | no | Default `'{}'`. |
| `intercourse` | `intercourse_record` | yes | |
| `notes` | `TEXT` | yes | |
| `created_at` | `TIMESTAMPTZ` | no | Default `now()`. |
| `updated_at` | `TIMESTAMPTZ` | no | **Set by a trigger** (see below). |

Constraints beyond the column types:

```sql
PRIMARY KEY (user_id, entry_date)

-- temperature and its measurement time live or die together
CHECK ((temperature_milli_c IS NULL) = (measured_at IS NULL))

CHECK (secretion_amount BETWEEN 1 AND 3)

CHECK (disturbances <@ ARRAY['alcohol','poor_sleep','illness','medication',
       'travel','vacation','new_thermometer','uti','yeast_infection']::TEXT[])

CHECK (symptoms <@ ARRAY['breast_tenderness','bloating','pms']::TEXT[])

-- unit-bug backstop, mirrored in Go (see below)
CHECK (temperature_milli_c BETWEEN 20000 AND 50000)

-- a reading's time is a whole minute of the day (added in the Slice 4 plan)
CONSTRAINT measured_at_is_a_minute_of_the_day CHECK (
    measured_at < TIME '24:00' AND EXTRACT(SECOND FROM measured_at) = 0
)
```

In the migration (`00004`, Slice 4) every one of these has a name, so an
error says which rule refused.

*As built in Slice 4 (15 November 2026, PR #53; in production the same
day).* The six names: `reading_has_a_temperature_and_a_time`,
`temperature_is_possible`, `measured_at_is_a_minute_of_the_day`,
`secretion_amount_is_1_to_3`, `disturbances_are_known`,
`symptoms_are_known`. A test shows each refusing, and removing any of them,
or weakening it by one step (a bound moved by a thousandth, half of the
minute rule, one tag left out), made a test fail. `updated_at` is set by the trigger
`entries_set_updated_at`, which runs `public.set_updated_at()`; nobody but
the owner may call that function directly, and it still fires for
`madam_app` (`tech-stack.md` §6). Grants: `SELECT`, `INSERT`, `UPDATE`,
`DELETE`, the first table after `users` with `UPDATE`.

**Why `measured_at` has its own `CHECK` (decided in the Slice 4 plan,
15 November 2026, by Pe'er).** The column is "minute precision", and until
now nothing held it to that. A Postgres `TIME` can also hold seconds,
microseconds and `24:00:00`, and `db.MinutesFromPg` refuses all three, so
one such row, written by hand in `psql`, would make its day unreadable. It
is the twin of `measurement_time_periods`' constraint (§4.4). Go only ever
writes whole minutes, so this is a backstop, like the 20–50 °C `CHECK`. A
`NULL` time passes, as it must: an entry may have no reading.

**Why `bleeding` is `NOT NULL DEFAULT 'none'`.** It could have been nullable, with
`NULL` meaning "she didn't say." `spec-v1.md` §8.3 already chose otherwise: the
"Did bleeding stop?" prompt exists specifically to stop a *forgotten* bleeding
value from causing a false new-cycle suggestion later. That prompt only makes
sense if a skipped field saves as `none`. Accepted consequence: a day where she
logged only a temperature asserts "no bleeding," and §8.3 is the safety net.

**Why `temperature_milli_c` and `measured_at` are paired.** `spec-v1.md` §6 says
adjustment applies only to entries with a temperature, so a stored time with no
temperature is data the domain logic would have to learn to ignore. The `CHECK`
means that state cannot exist.

**The 20–50 °C `CHECK`: kept, and mirrored in Go (step 4).** It is not the §5.3
rule. §5.3's 35.00–39.00 °C bounds produce a *question*, never a rejection, and
live in Go only. The 20–50 range catches a different animal: a unit bug in our own
code. A conversion multiplying by 100 instead of 1000 would try to store `3662`,
which fails immediately instead of quietly drawing a nonsense graph for a month.

Because a database constraint violation surfaces as an ugly error rather than a
sentence a person can read, **the API applies the same bounds first** and rejects
with a clear message (`spec-v1.md` §5.3, AC-17). The `CHECK` therefore becomes a
backstop the user should never meet — it exists for the case where the bug is in
our own conversion code rather than in her typing.

**`updated_at` is set by a trigger (step 4).** A `BEFORE UPDATE` trigger on
`entries` sets it to `now()`. The alternative — writing `updated_at = now()` into
every `UPDATE` in the `.sql` files — is visible but forgettable, and forgetting it
fails silently, leaving a timestamp that quietly lies. Principle 2 applies: the
database can enforce this, so it does.

Accepted cost, and the reason it is called out in `CLAUDE.md`: **the trigger is
invisible from the code.** Nothing in Go or in any query mentions `updated_at`,
so anyone reading the codebase has to be told it exists.

Nothing in `spec-v1.md` reads `updated_at`. It is there for debugging — "was this
row written in March, or edited last week?"

### 4.3 `cycle_starts`

| Column | Type | Null | Notes |
|---|---|---|---|
| `user_id` | `UUID` | no | **PK**, FK → `users(id)` `ON DELETE CASCADE`. |
| `start_date` | `DATE` | no | **PK.** Day 1 of a cycle. |
| `created_at` | `TIMESTAMPTZ` | no | Default `now()`. |

A cycle start is **not** a flag on an entry. It stands alone, so a cycle can start
on a day with no entry at all — which is not a hypothetical: `spec-v1.md` §8.2's
"no false suggestion over a gap" rule describes exactly that day.

No `updated_at`: a start date is inserted or deleted, never edited. "Moving" a
cycle start (§8.1) is a delete plus an insert in one transaction.

**Consequence for the day-entry screen.** The "cycle starts on this day" toggle
writes to a different table than the rest of the form. Saving a day can therefore
be two writes, and they must both succeed or both fail — one transaction. Since
every request already runs inside a transaction for RLS (§9), this comes free.

**As built in migration `00003`** (Slice 3, 14 November 2026). Row
Level Security is `ENABLE`d and `FORCE`d, with one policy `FOR ALL TO
madam_app` whose `USING` and `WITH CHECK` compare `user_id` to the request's
user id, by the same expression as `users`' policy (§9). `madam_app` is
granted **`SELECT`, `INSERT` and `DELETE`**, and no `UPDATE`: the paragraph
above is the reason, and now the database enforces it. `DELETE` is granted
now although Slice 5 is the first to use it. Granting it later would be a
migration holding one `GRANT`, with its own two-PR round to production
(`tech-stack.md` §6).

**Decided in the Slice 5 plan** (28 November 2026). The day screen's switch
adds or removes the start on the one date it shows, in the same transaction
as that day's entry (`tech-stack.md` §3). It never moves one: moving is two
saves on two days, each leaving a consistent set of starts (`fam-rules.md`
§6.2). **No migration is needed.** The primary key `(user_id, start_date)`
makes "add it if it isn't there" an `INSERT … ON CONFLICT DO NOTHING`, and
the grants above already cover it and the `DELETE`. The two new lookups on
`entries` (her most recent entry before a date, her first entry) are served
by its primary key `(user_id, entry_date)`.

**As built in Slice 5** (29 November 2026, PR #68). The four queries as
decided, each filtered by `user_id`, and no migration. One thing measured:
**the `user_id` filter on `DeleteCycleStart` matters even under RLS.**
Without it, A calling it with B's id can't reach B's row, but deletes A's
own start on that date: RLS narrows the rows to A's, and only the filter
narrows them to none. The isolation test checks that A's start survives.
"Both or neither" for a day's two writes is a test of `InUserTx`: two
writes, then an error, and neither row is there.

### 4.4 `measurement_time_periods`

| Column | Type | Null | Notes |
|---|---|---|---|
| `user_id` | `UUID` | no | **PK**, FK → `users(id)` `ON DELETE CASCADE`. |
| `valid_from` | `DATE` | no | **PK.** First date this time applies. |
| `measurement_time` | `TIME` | no | The fixed measurement time. |
| `created_at` | `TIMESTAMPTZ` | no | Default `now()`. |

**Start dates only — there is no end date.** Each row runs until the day before
the next row's `valid_from`; the latest row runs forever. Overlapping periods are
not prevented, they are *inexpressible*, which is a stronger guarantee than a
constraint and needs no extension.

**The first row uses `valid_from = '-infinity'`** (a literal Postgres `DATE`
value). Written at onboarding, it means "this time applied since forever," so any
date she backfills from before sign-up still has a measurement time to adjust
against.

Note what `-infinity` does and does not mean: if she later changes her
measurement time, the `-infinity` row stays first and keeps covering the old
dates. That is `spec-v1.md` §7's guarantee that changing the time never rewrites
past values.

The user-facing flow asks for "the last date the previous time applied";
`valid_from` is that date **+ 1 day**. The conversion happens once, in the
handler.

**As built in migration `00003`** (Slice 3, 14 November 2026):

- **A `CHECK` on `measurement_time`: whole minutes, and before 24:00.** A
  Postgres `TIME` can hold `24:00:00` and microseconds; a fixed time is a
  minute of the day, 00:00 to 23:59, which is `fam.Minutes`. Principle 2
  (§1): the database can enforce it, so it does, and reading a row into
  `fam.Minutes` can then fail only on a row nobody could have written.
- Row Level Security as on `cycle_starts` (§4.3). `madam_app` is granted
  **`SELECT` and `INSERT` only**: the spec only ever adds a period (§7 of
  `spec-v1.md`). If Slice 9's change flow turns out to need a correction,
  that is a grant to add then.
- **The `-infinity` row is written once, by onboarding**, in the same
  transaction that sets `onboarded_at` (`tech-stack.md` §3). The primary key
  already makes a second one impossible.
- The `CHECK` as written: `measurement_time < TIME '24:00' AND
  EXTRACT(SECOND FROM measurement_time) = 0`. Tested: 24:00, 07:00:30 and
  07:00:00.000001 are refused, 23:59 is stored.
- **Deleting the user still deletes her periods,** although `madam_app` has
  no `DELETE` here: a foreign key's cascade runs as the table's owner, not
  with the caller's privileges. Measured locally and on madam-dev.

**Planned for migration `00005`** (Slice 9 plan, 13 December 2026): `GRANT
DELETE ON measurement_time_periods TO madam_app`, for undoing the latest
change (`spec-v1.md` §7, `fam-rules.md` §4). This is the correction the
note above foresaw. Rejected: `UPDATE`, to edit the latest change's time in
place. An undo followed by a new change does the same, and leaves every row
as it was written.

- **Nothing in the database says "only the latest".** A `DELETE` policy
  can't easily compare a row with the user's other rows, and a trigger
  would be logic in PL/pgSQL with no Go tests. The handler checks it under
  the same row lock as a change (`tech-stack.md` §3), and the query deletes
  only a row with no later one (`AND NOT EXISTS (… valid_from > $from)`), so
  even a handler bug can't open a gap in the middle.

*As built (Slice 9, PR #119):* as planned, alone in its PR, and applied on
production by Pe'er with `make migrate-prod` before the undo route merged
(#120). With the grant revoked, `TestSchemaChecklist` fails; the Down
leaves `DELETE` refused and the Up allows it. `make migrate-prod` first
refused to run: `git status` listed `.claude/worktrees/`, an old Claude
Code checkout, so that folder is now ignored (#123).
- **The `-infinity` row can't be deleted through the app:** the query
  names a finite date, and `'-infinity'` is never one (§9.2 of
  `fam-rules.md`). The query also says `valid_from <> '-infinity'`, as a
  second fence.
- The migration's PR comes alone, then `make migrate-prod`, then the code
  that deletes (`tech-stack.md` §6). Until then, an undo on production
  would be "permission denied".

---

## 5. Indexes

**None beyond the primary keys.** In Postgres a primary key creates a B-tree
index, and because ours are `(user_id, entry_date)` and `(user_id, start_date)`,
that index already serves the queries the app actually makes:

- the graph's `WHERE user_id = $1 AND entry_date BETWEEN $2 AND $3` — a range scan
  over the leading columns of the PK;
- cycle lookups by user, ordered by date;
- the one-entry-per-date rule (AC-4), which *is* the primary key rather than a
  separate unique constraint sitting next to one.

Extra indexes cost write time and space for no measurable read benefit at this
data volume (one user producing roughly 365 rows a year). If a query ever gets
slow, `EXPLAIN ANALYZE` first, index second.

RLS note: policies filter on `user_id`, which is the leading column of every
primary key here, so the policies ride on the index that already exists.

---

## 6. Derived values

Nothing in this section is stored. `docs/fam-rules.md` is the authoritative
statement of the arithmetic; this section explains why it is shaped the way it is.

### 6.1 Adjusted temperature

`spec-v1.md` §6: `adjusted = raw + 0.05 °C × (fixed − measured in minutes) / 30`,
early adds, late subtracts, displayed to 0.01 with **half-up** rounding.

The correction is not always a whole number of thousandths (a 1-minute delta is
1.667), so the intermediate value must stay exact and be rounded **once**,
directly to the displayed hundredths. Rounding twice — to thousandths, then to
hundredths — can produce a different answer.

Done entirely in integers:

```
delta      = fixed_minutes - measured_minutes      // positive = early
numerator  = 3*temperature_milli_c + 5*delta       // = exact adjusted value × 3
display_hundredths = (numerator + 15) / 30         // Go integer division
```

The `+ 15` before dividing by 30 is what makes the truncation behave as half-up.
*Caveat:* Go's integer division truncates toward zero, which equals floor only for
positive numerators. Body temperatures are always positive, so this is safe here,
and the unit test should say so out loud.

Checks against the acceptance criteria:

| Case | raw | delta | numerator | result |
|---|---|---|---|---|
| AC-1, 45 min late | 36620 | −45 | 109635 | 3655 → **36.55 °C** |
| AC-2, 30 min early | 36400 | +30 | 109350 | 3645 → **36.45 °C** |
| AC-3, 1 min late | 36500 | −1 | 109495 | 3650 → **36.50 °C** = raw, no ghost |

AC-1 resolves the question `spec-v1.md` §6 left open: 36.545 displays as **36.55**.

**Fahrenheit** is display and input only. Conversion happens from the same exact
intermediate, never from the already-rounded Celsius value, so the user never sees
a number rounded twice.

**Late/early is derived, never stored.** A reading counts as adjusted when
`display_hundredths` differs from the raw value rounded to hundredths. If they
match, there is no ghost dot and no indicator (AC-3).

### 6.2 Cycles

A cycle is a span, not a row:

- **Cycle day** of a date = that date − the most recent `start_date` on or before
  it, + 1.
- **Cycle length** = next `start_date` − this `start_date`. The current cycle has
  no length and is excluded from stats (§10 of `spec-v1.md`).
- **Cycle number** = the position of the `start_date` in the user's ordered list,
  starting at 1.
- **The unknown-start cycle** is not stored itself: it is "everything from the
  first entry up to the day before the first `cycle_starts` row," and it exists
  only when `cycle_start_unknown` is true and the user has no cycle start
  covering her early entries (`fam-rules.md` §5.2). *Amended in Slice 1:* the
  onboarding answer is stored (§4.1), because `onboarded_at` can't tell
  "I don't know" from a known start date followed by backfilled entries.

- **The days before the first start** are one stretch, from the first entry:
  the unknown-start cycle, or no cycle at all, by the same stored answer
  (`fam-rules.md` §5.4).

Because all of it is computed from `cycle_starts`, inserting or deleting one row
renumbers and recomputes everything automatically (AC-8). There is nothing to
migrate and nothing that can fall out of sync.

---

## 7. What the database enforces vs what Go enforces

| Rule | Enforced by |
|---|---|
| One entry per date (AC-4) | **Database** — primary key |
| Valid enum values | **Database** — enum types |
| Valid array members | **Database** — `CHECK` |
| Temperature and time paired | **Database** — `CHECK` |
| Secretion amount 1–3 | **Database** — `CHECK` |
| `updated_at` freshness | **Database** — `BEFORE UPDATE` trigger |
| Deleting a user deletes everything | **Database** — `ON DELETE CASCADE` |
| No overlapping time periods | **Structure** — inexpressible by design |
| A fixed time is a whole minute, 00:00–23:59 (§4.4) | **Database** — `CHECK`, with Go refusing first so the message is readable |
| A reading's time is a whole minute, 00:00–23:59 (§4.2; from Slice 4) | **Database** — `CHECK`, with Go refusing first so the message is readable |
| A cycle start is never edited, a time period never edited or deleted | **Database** — `madam_app` isn't granted the statement (§4.3, §4.4) |
| No date before 1 January 2000 | **Go** (`tech-stack.md` §3) |
| Impossible temperature, 20–50 °C (AC-17) | **Go first**, with a database `CHECK` as backstop |
| Per-user isolation (AC-16) | **Go** — every query filters by `user_id` — **and the database**, via forced RLS (§9) |
| No future dates (§5.3) | **Go** |
| Unusual-temperature question, 35–39 °C (§5.3) | **Go** |
| "Did bleeding stop?" (§8.3) | **Go** (backend, per `tech-stack.md` §1.3) |
| New-cycle suggestion rules (§8.2) | **Go** |
| Measurement-time guardrails (§7) | **Go** |

**Why "no future dates" is not a `CHECK`.** `CHECK (entry_date <= CURRENT_DATE)`
is not a constraint on the data, it is a constraint on *when you write it*. A row
that was legal yesterday stays in the table, but the identical row can no longer
be inserted — which makes restoring a backup or re-running a migration behave
unpredictably. The rule is real; it just is not a database-shaped rule.

**Why the two temperature rules sit on different rows.** 35–39 °C catches a human
typo and only ever asks a question, so it cannot be a constraint at all. 20–50 °C
catches a unit bug in our own code and refuses, so it can be both — and is, with
Go providing the readable message and the `CHECK` providing the guarantee.

---

## 8. Decisions, and what was rejected

### 8.1 Identity: our own `users` table, no FK to `auth.users`

Supabase's own documentation suggests referencing `auth.users` directly. We do
not, because local development runs a plain PostgreSQL container
(`tech-stack.md` §9) which has no `auth` schema — that schema is created by
Supabase's machinery, not by our goose migrations. A foreign key to it would mean
the schema on the laptop can never match production, which is exactly the drift
goose exists to prevent. It also means swapping auth providers later touches the
middleware and nothing else.

Accepted cost: nothing at the database level guarantees that a `users.id` exists
in `auth.users`. Deleting an identity directly in the Supabase dashboard would
leave an orphan row. The account-deletion flow calls both sides, so this only
happens through manual dashboard work.

### 8.2 Temperatures as integer thousandths

Rejected: `NUMERIC(4,2)`. **Go has no decimal type** — not in the standard
library. `NUMERIC` arrives from pgx as `pgtype.Numeric` (a big integer plus an
exponent), so every piece of domain logic either wrestles with that type or pulls
in a third-party decimal library. An `INTEGER` column arrives as `int32` and the
adjustment becomes ordinary integer arithmetic, which cannot drift and is far
easier to review while still learning Go. The formula is integral in spirit
anyway: "5 hundredths per 30 minutes."

Thousandths rather than hundredths because of Fahrenheit: one step of 0.01 °F is
0.0056 °C, *finer* than 0.01 °C. Stored in hundredths, a user typing 97.91 °F
would be shown 97.92 °F back — the app silently changing a number she entered,
which contradicts the honesty principle. Thousandths make the round trip
invisible, at a cost of one extra digit.

Accepted cost: `36620` is not self-describing the way `36.62` is. The unit lives
in the column name, in this document, and in `CLAUDE.md`'s list of traps. Anyone
forgetting it is wrong by a factor of a thousand.

*Verified in Phase 0c:* `INTEGER NOT NULL` arrives as `int32`, and a nullable
`INTEGER` as `pgtype.Int4`. The full table is in §10.

### 8.3 Half-up rounding

Rejected: banker's rounding (half-even). The bias it protects against is at most
0.005 °C, an order of magnitude below the ±0.05–0.1 °C accuracy of the
thermometer itself. Half-up buys something real instead: a person can check the
app's arithmetic with a pencil and get the same answer.

Worth knowing for later: if rule-based shift detection (Option C) is ever built,
a consistent half-up nudge could theoretically flip a borderline threshold day.
It is one constant in one function, covered by tests.

Also rejected: displaying three decimals. The paper chart's own grid is 0.05 °C,
so three decimals would be false precision dressed as honesty.

### 8.4 One wide `entries` table

Rejected: splitting the "show all fields" columns into a 1:1 `entry_details`
table. The instinct is that empty columns waste space, but Postgres stores NULLs
as a bit in a per-row bitmap — eight unused columns cost about a byte. The split
would add a join to every read, a second write to every save, and a permanent
"does the details row exist?" case. A 1:1 split earns its keep when one side is
huge or read in genuinely different situations; both the day popup and the day
screen want the whole row.

### 8.5 Arrays instead of junction tables

Rejected: `entry_disturbances(entry_id, tag)`. The deciding case is the graph: the
home view loads up to 90 days and needs, per day, "is there any disturbance?" for
the hollow ring. With an array that is one query returning one row per day. With a
junction table it is a second query or an `array_agg` join — generatable by sqlc,
but the simplest read path in the app becomes noticeably fiddlier to review.

A junction table would win if tags ever needed attributes of their own (severity,
a per-tag note) or if users could define custom tags. Neither is in the spec or
the future-ideas list. **If custom tags ever become a goal, this decision flips.**

Also rejected: one boolean column per tag. The spec calls the tag list tunable,
and that design makes every tweak a schema migration plus code changes everywhere.

### 8.6 Settings on `users`, not a `user_settings` table

Same fork as §8.4, same reasoning: a 1:1 table costs a join on every read and a
row-existence case forever, while adding a column later is a four-line migration.
The v1 settings screen has three items, two of which are already their own tables.

Reversible in well under an hour if settings ever grow to the point where `users`
feels cluttered.

### 8.7 Natural keys, no surrogate IDs

Because the array decision removed every junction table, **nothing in the schema
points at an entry**, which makes natural composite keys practical. The
uniqueness rule the spec needs *is* the primary key rather than a second
constraint alongside an ID, and the API addresses days by date
(`GET /api/entries/2026-03-15`), so there is no ID for the frontend to carry.

Rejected: UUID primary keys. UUIDs earn their keep when IDs are publicly exposed
and a neighbouring ID would leak something. Ours are scoped per user and addressed
by date, so there is nothing to enumerate, and random UUIDs are worse for index
locality for no benefit.

Accepted cost: if something ever needs to reference a *specific* entry — an
attachment, or the non-goal "multiple entries per date" becoming a goal — a
surrogate key has to be added by migration. A `BIGINT` identity column now would
have been cheap insurance against a change the spec says is not wanted.

### 8.8 Hard delete, `ON DELETE CASCADE`

No `deleted_at` anywhere. `spec-v1.md` §2 promises that account deletion
permanently wipes the user's data, and a row that is still there but hidden is not
that promise.

Accepted cost of cascade: the complete list of what gets deleted lives in the
schema, so a table added in v2 that forgets its cascade would silently survive
account deletion — the worst possible thing to get wrong on health data. The
mirror-image flaw of explicit deletes in Go is forgetting a line of code. Neither
is self-maintaining, so **"does it cascade?" goes on the checklist for every new
table** — alongside "does it have an RLS policy?" (§9).

Account deletion is two steps in one flow: delete the `users` row (cascading
everything), then call Supabase to delete the identity (`tech-stack.md` §4).

*Found in the Slice 9 plan (13 December 2026):* deleting the identity doesn't
revoke an access token already issued. Our server checks tokens offline
(`tech-stack.md` §4), so for the rest of its life (an hour, by default) such
a token is still accepted, and the two handlers that create the `users` row
(`GET /api/me`, `POST /api/onboarding`) would create it again: an empty
account, which onboarding could then fill, with no login behind it. So when
`EnsureUser` actually inserts a row, the server first asks Supabase whether
the token's user still exists, and refuses if not. That happens about once
per account, at its first request (`tech-stack.md` §4).

---

## 9. Row Level Security

**Decided at step 4: RLS is in from day one, as a second isolation layer.**

This section previously argued the opposite — that RLS was not our mechanism and
should not be assumed to be. That was written before the decision and is
superseded. The reasoning below replaces it.

### What it adds

AC-16 (per-user isolation) is the highest-stakes rule in the project. Today it is
guaranteed by one thing: **every query filters by `user_id`**, reviewable by
reading the `.sql` files (`tech-stack.md` §6). That is a good guarantee, and it
depends entirely on nobody ever forgetting.

RLS makes the database enforce the same rule independently. If a query omits its
`WHERE user_id = $1`, the policy returns nothing instead of returning everyone's
rows. The lock on the door, plus a lock on the safe.

### What it requires

Postgres RLS filters rows using information the *connection* carries. Our Go API
connects with a single application role, so the database cannot tell users apart
on its own — the application must tell it, per request.

1. **A per-request setting.** Every request that touches user data opens a
   transaction and sets the authenticated user id, transaction-locally, before
   any query runs. The policies read that setting. This is the transaction
   wrapper in `tech-stack.md` §1.4, and it is the *only* path to user data.
   (Planned as `SET LOCAL`; built as `set_config(..., true)`, which does the
   same but takes the id as a parameter. See "As built in Phase 0d".)
2. **A non-owner application role, and `FORCE ROW LEVEL SECURITY`.** This is the
   trap worth spelling out: in PostgreSQL, superusers and roles with `BYPASSRLS`
   always bypass row security, and **table owners normally bypass it too** unless
   the table is altered with `FORCE ROW LEVEL SECURITY`. Connect as the owner
   without `FORCE` and you have RLS that is enabled, visible in the dashboard, and
   doing absolutely nothing. We do both: a role that does not own the tables, and
   `FORCE` on every table anyway.
3. **Policies with both `USING` and `WITH CHECK`.** `USING` decides which existing
   rows can be read or changed; `WITH CHECK` decides which rows may be inserted.
   Write only `USING` and a user can insert rows they could never read back.
4. **Policies live in goose migrations**, so the laptop and production are
   identical, and so a new table without a policy is visible in review.

### How it is proved

Enabling RLS and *seeing the app still work* proves nothing — that is exactly the
symptom of the owner-bypass trap. AC-16's second test therefore runs a query **as
the application role with the wrong user id set** and asserts zero rows
(`docs/fam-rules.md` §12.7, case I3). That test is the only evidence the policies
are live.

### Accepted costs

- **A new failure mode:** a request that skips the wrapper gets zero rows rather
  than an error. Loud, but confusing the first time. It is called out in
  `CLAUDE.md` as the first thing to suspect.
- **One-time setup friction on Supabase.** *Measured in Phase 0c* on madam-dev,
  after goose applied `00001` as `postgres` through the session pooler:
  - **Tables and types are owned by `postgres`**, the role the migrations
    connect as.
  - **`postgres` is not a superuser, but has `BYPASSRLS`.** So connecting as
    `postgres` means RLS is skipped entirely, **even with `FORCE`**. The
    non-owner application role is therefore *required* for RLS to do anything,
    not a second precaution. It must be created `NOBYPASSRLS`.
  - **`postgres` has `CREATEROLE`**, so the application role can be created in a
    goose migration and stay in Git. *Not yet done*: creating it and giving it
    a password without putting the password in Git is 0d's problem.
  - **Supabase grants its API roles (`anon`, `authenticated`, `service_role`)
    every privilege on new tables in `public`**, through default privileges.
    "Automatically expose new tables: off" did not prevent it. The grants are
    dormant while the Data API is off, because nothing can act as those roles.
    0d should still `REVOKE` them and change the default privileges, so that
    switching the Data API on later can't expose a table.
- **It is additive, never a replacement.** Every query still filters by `user_id`.
  If the Supabase role setup proves impractical, RLS can be dropped without
  weakening anything that exists today.
- **Not revocable by us:** `supabase_admin`'s own default privileges in
  `public` still grant the API roles everything. They apply only to objects
  `supabase_admin` creates there, never to ours (created by `postgres`), and
  `postgres` may not act for `supabase_admin` (supautils reserves the
  membership). Measured on madam-dev in 0d.

### As built in Phase 0d

Migration `00002_isolate_users.sql`:

- **The role `madam_app`:** `LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE
  NOREPLICATION NOBYPASSRLS`, owning nothing, created **without a password**
  (the repository is public; how it gets one is in `tech-stack.md` §5,
  Database roles).
- **Its privileges:** `USAGE` on `public`, and `SELECT, INSERT, UPDATE, DELETE`
  on `users`. Never `TRUNCATE`, which ignores RLS; no `REFERENCES` or
  `TRIGGER`. **No default privileges** for `madam_app`: each new table's
  migration grants explicitly, so a forgotten grant fails as "permission
  denied" in CI rather than silently granting on a table that forgot its
  policy. Nothing on `goose_db_version`.
- **RLS:** `ENABLE` and `FORCE` on `users`, and one policy:

  ```sql
  CREATE POLICY users_own_row ON public.users FOR ALL TO madam_app
      USING      (id = (SELECT NULLIF(current_setting('madam.user_id', true), '')::uuid))
      WITH CHECK (id = (SELECT NULLIF(current_setting('madam.user_id', true), '')::uuid));
  ```

  - **`madam.user_id`**, not `app.…`: a custom setting needs a dotted prefix,
    and Supabase already uses `app.settings.*` on this database.
  - `current_setting(name, true)` is `NULL` when the setting was never made on
    the connection, but **`''` once an earlier transaction on that
    connection made it**. `''::uuid` is an error, so without `NULLIF` a query
    that skipped the wrapper would fail or return nothing depending on which
    pooled connection it got. Measured: the test's reused-connection case
    failed with `22P02 invalid input syntax for type uuid: ""` until `NULLIF`
    was added.
  - The `(SELECT …)` makes Postgres evaluate the expression once per
    statement instead of once per row.
  - `TO madam_app`: any other role subject to RLS sees nothing.
- **Supabase's API-role grants revoked**, on Supabase only (a `DO` block that
  does nothing where the roles don't exist, and fails if only some do): all
  privileges on tables, sequences and functions in `public`, and `postgres`'s
  default privileges for them. Measured on madam-dev before the migration:
  `anon`, `authenticated` and `service_role` held every privilege, `TRUNCATE`
  included, on `users`, `goose_db_version` and its sequence. After it, only
  `postgres` and `madam_app` hold any. Nothing in Supabase needs them: they are
  PostgREST's roles, the Data API is off, and Auth connects as
  `supabase_auth_admin`, scoped to the `auth` schema. An HTTP "before user
  created" hook (Slice 2) needs no database grants.
- Tables are written `public.users`, because Supabase also has `auth.users`.

**The setting is safe with the session pooler.** Each pgx connection keeps one
server connection for its lifetime, and the pool hands it to request after
request. `set_config(..., true)` is transaction-local: it ends at `COMMIT` or
`ROLLBACK`, so the next request on that connection starts with nothing set. A
connection released in the middle of a transaction is destroyed by pgxpool,
not reused (`pgxpool/conn.go`, `Release`). A session-level `SET` would carry
one user's id into another user's request; that is why it is never used.
`set_config` rather than `SET LOCAL` because `SET` can't take a bind
parameter: the id travels as a typed value (`$1::uuid`), never as SQL text.

**The wrapper** is `Store.InUserTx` (`internal/db/store.go`): `pgx.BeginFunc`,
then `SetUserID` as the first statement, then the handler's queries; commit on
success, rollback on error or panic. The identity comes from the
`Authenticator` interface (`internal/api/auth.go`) through `RequireUser`
middleware. Until Slice 2 only a test stub implemented it, in a `_test.go`
file, so no build of the server could fake an identity. *Since Slice 2* the
server's is `JWTVerifier` (`internal/api/jwt.go`), which takes the id from a
verified Supabase token and nothing else; the stub is still only in tests.
The `users` row is created by the first authenticated `GET /api/me`
(`tech-stack.md` §4).

**The proof** is `TestIsolation` (`internal/db/isolation_test.go`), run as
`madam_app` locally, in CI and on madam-dev. It refuses to run as a role that
is a superuser or bypasses RLS, then checks: a user sees their own row (so
zero rows elsewhere means something); **I3**, `GetUser(B)` as A returns no
rows although its `WHERE` matches B; `WITH CHECK` refuses a row under another
id (`42501`); and a query without the wrapper sees nothing, on a fresh
connection and on one an earlier transaction used. It was seen failing first:
as the owner, the guard refused; as `madam_app` with RLS switched off, I3,
`WITH CHECK` and both no-setting cases failed; with the policy lacking
`NULLIF`, the reused-connection case errored.

**In production** (5 November 2026): `00002` was applied to madam-prod with
`make migrate-prod`, and the app has connected as `madam_app` since revision
`madam-00011` (`tech-stack.md` §7). `postgres` holds ADMIN on `madam_app`
(from `CREATEROLE`, PG16+) but neither INHERIT nor SET, so it can manage the
role without acting as it.

### As built in Slice 3

Migration `00003_onboarding.sql` gives `cycle_starts` and
`measurement_time_periods` the same treatment as `users`: `ENABLE` and
`FORCE`, and one policy each (`cycle_starts_own_rows`,
`measurement_time_periods_own_rows`), `FOR ALL TO madam_app`, with the
`users` policy's expression on `user_id`. The grants differ per table and
are in §4.3 and §4.4.

**The proof now covers every table, and the checklist checks itself**
(`internal/db/user_tables_test.go`, as `madam_app`, locally, in CI and on
madam-dev):

- `TestIsolationOfUserTables` runs `TestIsolation`'s cases for each table in
  its `userTables` list: a user sees her own row; **I3**; `WITH CHECK`
  refuses a row under another id; a query without the wrapper sees nothing,
  on a fresh connection and on a used one.
- `TestSchemaChecklist` reads the catalog. Every table in `public` must be
  listed in `tableGrants` with exactly the privileges `madam_app` holds, and
  every table of ours must have forced RLS, exactly one policy `FOR ALL TO
  madam_app` with `USING` and `WITH CHECK`, and a foreign key to `users`
  with `ON DELETE CASCADE`. **A table that arrives without its line there
  fails the test.**
- `TestDeletingAUserDeletesHerRows` deletes a user and counts.

Each was seen failing: RLS disabled, `NO FORCE`, a policy without `WITH
CHECK`, `USING (true)`, `WITH CHECK (true)`, a policy `TO PUBLIC`, an extra
grant (`UPDATE`, `DELETE`, `TRUNCATE`), a missing one, no cascade, and a
table nobody listed. Two of those are worth knowing:

- **`NO FORCE` and a policy without `WITH CHECK` change no behaviour** for
  `madam_app`. It isn't the owner, and Postgres applies `USING` to inserts
  when `WITH CHECK` is absent. Only the catalog check sees them. They still
  matter: they are what protects the day the role or the policy changes.
- **`USING (true)` and `WITH CHECK (true)` pass the catalog check** and are
  caught only by behaviour. So both kinds of test are needed.

**On Supabase** (madam-dev, after `00003`): only `postgres` and `madam_app`
hold any privilege on a table in `public`. The API roles got nothing on the
new tables, so `00002`'s revocation of the default privileges holds for
tables created later.

**In production** since 14 November 2026 (`make migrate-prod`).

### As built in Slice 4

Migration `00004_entries.sql` gives `entries` the same treatment: `ENABLE`
and `FORCE`, one policy `entries_own_rows FOR ALL TO madam_app` with the
same expression on `user_id`, and the grants of §4.2. It is in both lists
of `user_tables_test.go`, and I1 and I2 hold through the API as well
(`tech-stack.md` §3).

**One line above stopped being true for this table.** `WITH CHECK (true)`
is no longer caught by behaviour on `entries`. Measured as user A writing a
row for user C: a plain `INSERT` is stored, but `INSERT … RETURNING` and
`INSERT … ON CONFLICT DO UPDATE` are refused, because Postgres also applies
`USING` to a new row the statement can read back. `UpsertEntry` is both.
So **`TestSchemaChecklist` now requires `USING` and `WITH CHECK` to be the
same expression** on every table. Behaviour proves `USING` (I3), and the
equality carries it to `WITH CHECK`. `TestBothListsNameTheSameTables` makes
`userTables` and `tableGrants` name the same tables.

**On Supabase** (madam-dev, after `00004`): only `postgres` and `madam_app`
hold anything on `entries`, as after `00003`.

**In production** since 15 November 2026 (`make migrate-prod`).

### As built in Slice 10: every query read, and a test

The review pass (`build-order.md` §4 Slice 10) read all 24 named queries
in `backend/internal/db/queries/` on 15 December 2026. 21 touch a table
holding user data, and each one filters by its user:

| File | Queries | Filter |
|---|---|---|
| `users.sql` | `CreateUser`, `EnsureUser` | writes `id` from `sqlc.arg(id)` |
| | `GetUser`, `CompleteOnboarding`, `DeleteUser`, `SetTemperatureUnit`, `LockUser` | `WHERE id = sqlc.arg(id)` |
| `entries.sql` | `UpsertEntry` | writes `user_id`; its `ON CONFLICT (user_id, entry_date)` can only meet the same user's row |
| | `GetEntry`, `DeleteEntry`, `GetMostRecentEarlierEntry`, `GetFirstEntryDate`, `ListEntriesInRange` | `WHERE user_id = sqlc.arg(user_id)` |
| `cycle_starts.sql` | `CreateCycleStart`, `EnsureCycleStart` | write `user_id` |
| | `ListCycleStarts`, `DeleteCycleStart` | `WHERE user_id = sqlc.arg(user_id)` |
| `measurement_time_periods.sql` | `CreateFirstMeasurementTime`, `AddMeasurementTime` | write `user_id` |
| | `ListMeasurementTimePeriods` | `WHERE user_id = sqlc.arg(user_id)` |
| | `DeleteLatestMeasurementTime` | both references: `this.user_id` and, inside `NOT EXISTS`, `later.user_id` |

The other three touch no table: `Ping` (`health.sql`), `SetUserID` and
`CurrentRole` (`session.sql`), as `CLAUDE.md` says.

**`TestEveryQueryFiltersByUser`** (`internal/db/query_filter_test.go`)
keeps this true with no database:
- **Which tables:** every table `tableGrants` lets the application role
  use, so the chain runs from the catalog (`TestSchemaChecklist`) to the
  query files.
- **How it reads:** comments are removed first. Every mention of a user
  table must follow `FROM`, `JOIN`, `UPDATE` or `INTO`. A table named twice
  in one query must be aliased each time. Each reference needs its own
  `column = sqlc.arg(column)`, and an `INSERT` must write the column.
- **Proof it can fail:** `TestFilterProblemsCatchesEachMistake` has 20
  cases, the Slice 5 delete among them. Two mutations of the real files
  each failed it, naming the query and the filter: `DeleteCycleStart`
  without its filter, and `DeleteLatestMeasurementTime` without the inner
  `later.user_id` alone.
- **Its limit:** it reads text. A filter made useless by an `OR` beside
  it would pass. Behaviour is proved by the isolation tests (AC-16), the
  caller's own rows included.

**RLS and `FORCE`:** `TestSchemaChecklist` passed against the local
container and against madam-dev (`make test-integration DB=dev`, 15
December 2026), with the rest of the suite.

---

## 10. Open items

Closed at step 4: `updated_at` (trigger, §4.2), the 20–50 °C `CHECK` (kept and
mirrored in Go, §4.2), and RLS (in, §9).

**Closed in Phase 0c, by measurement.** sqlc v1.31.1 generated a scratch table
shaped like `entries` (with `sql_package: pgx/v5`), and a Go program
round-tripped values through Postgres 17 with pgx v5.12.0:

| Postgres | Go | Notes |
|---|---|---|
| `INTEGER NOT NULL` | `int32` | |
| `INTEGER` (nullable) | `pgtype.Int4` | `*int32` with sqlc's `emit_pointers_for_null_types`; the only type here that option changes |
| `DATE` | `pgtype.Date` | Even `NOT NULL`. Read back at midnight UTC |
| `TIME` | `pgtype.Time` | Microseconds since midnight: 06:30 is `23400000000` |
| `TEXT[]` | `[]string` | `'{}'` reads back as an empty slice, `NULL` as `nil` |
| `UUID` | `pgtype.UUID` | |
| `TIMESTAMPTZ` | `pgtype.Timestamptz` | Even `NOT NULL` |

- **A `nil` Go slice is written as `NULL`,** so inserting one into the
  `NOT NULL` `disturbances` or `symptoms` columns fails with a not-null
  violation. Code must send `[]string{}` for "none". That is exactly the
  "one representation per meaning" of §1, now enforced by the database.
- **`-infinity` round-trips:** written and read back as
  `pgtype.Date{InfinityModifier: pgtype.NegativeInfinity, Valid: true}`, and
  stored as the literal `-infinity`. The sentinel-date fallback isn't needed.
- ~~**Not decided yet:** whether to override any of these (pointers instead of
  `pgtype.*`, or `time.Time` for `NOT NULL` dates). That's for the first slice
  whose queries use them (Slice 3).~~ **Decided in the Slice 3 plan
  (14 November 2026): no overrides.** `pgtype.Date` is the only one of these
  that can hold `-infinity`, so it has to stay for `valid_from`, and one
  representation of a date is better than two. The conversions to and from
  `fam.Date` and `fam.Minutes` are a handful of functions in
  `internal/db/convert.go` (`tech-stack.md` §6).

**Since Slice 3 all three tables that exist are built** (`users`,
`cycle_starts`, `measurement_time_periods`); `entries` is Slice 4's.

Table ownership and the application role are recorded in §9.
