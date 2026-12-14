-- name: CreateUser :exec
-- CreateUser adds the request's own users row. Run it through
-- Store.InUserTx: the policy's WITH CHECK refuses any id but the request's.
INSERT INTO users (id) VALUES (sqlc.arg(id));

-- name: GetUser :one
-- GetUser reads one users row by id, which is this table's user id, so the
-- WHERE is its "filter by user_id" (CLAUDE.md). Run it through
-- Store.InUserTx: Row Level Security then hides every other user's row even
-- if the id asked for is someone else's.
SELECT id, temperature_unit, onboarded_at, created_at, cycle_start_unknown
FROM users
WHERE id = sqlc.arg(id);

-- name: EnsureUser :execrows
-- EnsureUser adds the request's own users row unless it already exists, so
-- it is safe to run on every GET /api/me (docs/tech-stack.md §4): the first
-- authenticated request creates the row, and later ones change nothing. It
-- returns 1 when it created the row, so the handler can ask Supabase whether
-- the login still exists before committing (Slice 9: a deleted account's
-- token must not create it again). Run it through Store.InUserTx: the
-- policy's WITH CHECK refuses any id but the request's.
INSERT INTO users (id) VALUES (sqlc.arg(id))
ON CONFLICT (id) DO NOTHING;

-- name: CompleteOnboarding :execrows
-- CompleteOnboarding records that onboarding is finished and what it
-- answered about the cycle start (docs/fam-rules.md §5.2). It is also the
-- gate that makes onboarding happen once: it changes the row only while
-- onboarded_at is NULL, and returns how many rows it changed. Zero means
-- already onboarded, and the caller must write nothing else. Two requests at
-- once are safe: the second waits for the first one's row lock, then finds
-- no row to change. Run it through Store.InUserTx.
UPDATE users
SET onboarded_at = now(),
    cycle_start_unknown = sqlc.arg(cycle_start_unknown)
WHERE id = sqlc.arg(id)
  AND onboarded_at IS NULL;

-- name: DeleteUser :exec
-- DeleteUser removes the user's own row, and with it everything of hers:
-- every table that holds user data references users with ON DELETE CASCADE
-- (docs/data-model.md §8.8). DELETE /api/me calls it, before it deletes
-- her login at Supabase (docs/tech-stack.md §4). Run it through
-- Store.InUserTx: Row Level Security lets a request delete no row but its
-- own.
DELETE FROM users
WHERE id = sqlc.arg(id);

-- name: SetTemperatureUnit :exec
-- SetTemperatureUnit saves the unit the user sees and types temperatures
-- in (docs/spec-v1.md §11). Stored temperatures never change: they are
-- Celsius thousandths whatever this says (docs/fam-rules.md §3.5). Run it
-- through Store.InUserTx: Row Level Security lets a request change no row
-- but its own.
UPDATE users
SET temperature_unit = sqlc.arg(temperature_unit)
WHERE id = sqlc.arg(id);

-- name: LockUser :one
-- LockUser locks the user's own row until the transaction ends, and
-- returns its id (pgx.ErrNoRows when she has no row). A measurement-time
-- change or undo takes it before reading her periods, so a second request
-- at once waits, then reads the first one's row (docs/tech-stack.md §3).
-- FOR UPDATE needs the UPDATE privilege, which madam_app has on users. Run
-- it through Store.InUserTx: Row Level Security hides, and so never
-- locks, any other user's row.
SELECT id
FROM users
WHERE id = sqlc.arg(id)
FOR UPDATE;
