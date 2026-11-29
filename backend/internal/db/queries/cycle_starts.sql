-- name: CreateCycleStart :exec
-- CreateCycleStart marks start_date as day 1 of a cycle for the user. Run it
-- through Store.InUserTx: the policy's WITH CHECK refuses any user_id but
-- the request's.
INSERT INTO cycle_starts (user_id, start_date)
VALUES (sqlc.arg(user_id), sqlc.arg(start_date));

-- name: ListCycleStarts :many
-- ListCycleStarts returns the user's cycle start dates, oldest first. Run it
-- through Store.InUserTx: Row Level Security hides every other user's rows
-- even if the user_id asked for is someone else's.
SELECT start_date
FROM cycle_starts
WHERE user_id = sqlc.arg(user_id)
ORDER BY start_date;

-- name: EnsureCycleStart :exec
-- EnsureCycleStart makes start_date a cycle start for the user, and does
-- nothing if it already is one: the day screen's switch turned on, saved
-- again or not (docs/data-model.md §4.3). Only a row with this user_id can
-- conflict, because the conflict is on (user_id, start_date). Run it
-- through Store.InUserTx: the policy's WITH CHECK refuses any user_id but
-- the request's.
INSERT INTO cycle_starts (user_id, start_date)
VALUES (sqlc.arg(user_id), sqlc.arg(start_date))
ON CONFLICT (user_id, start_date) DO NOTHING;

-- name: DeleteCycleStart :exec
-- DeleteCycleStart makes start_date no longer a cycle start for the user.
-- A date that isn't one changes nothing and is not an error. Run it through
-- Store.InUserTx: Row Level Security lets a request delete no row but its
-- own.
DELETE FROM cycle_starts
WHERE user_id = sqlc.arg(user_id)
  AND start_date = sqlc.arg(start_date);
