-- name: CreateFirstMeasurementTime :exec
-- CreateFirstMeasurementTime writes onboarding's row: the fixed measurement
-- time that applies to every date until a later change, which is what
-- valid_from = '-infinity' means (docs/fam-rules.md §4). The literal is
-- here, in SQL, so no Go code builds an infinite date. The primary key makes
-- a second such row for the user impossible. Run it through Store.InUserTx:
-- the policy's WITH CHECK refuses any user_id but the request's.
INSERT INTO measurement_time_periods (user_id, valid_from, measurement_time)
VALUES (sqlc.arg(user_id), '-infinity', sqlc.arg(measurement_time));

-- name: ListMeasurementTimePeriods :many
-- ListMeasurementTimePeriods returns the user's fixed measurement times,
-- oldest first, so onboarding's '-infinity' row comes first. Run it through
-- Store.InUserTx: Row Level Security hides every other user's rows even if
-- the user_id asked for is someone else's.
SELECT valid_from, measurement_time
FROM measurement_time_periods
WHERE user_id = sqlc.arg(user_id)
ORDER BY valid_from;

-- name: AddMeasurementTime :exec
-- AddMeasurementTime writes a change of the fixed measurement time, from
-- valid_from on (docs/fam-rules.md §4). The handler has already checked
-- the change with fam.Schedule.Change, under LockUser, so the row starts
-- after every row she has. Run it through Store.InUserTx: the policy's
-- WITH CHECK refuses any user_id but the request's.
INSERT INTO measurement_time_periods (user_id, valid_from, measurement_time)
VALUES (sqlc.arg(user_id), sqlc.arg(valid_from), sqlc.arg(measurement_time));

-- name: DeleteLatestMeasurementTime :execrows
-- DeleteLatestMeasurementTime is undo (docs/fam-rules.md §4): it removes
-- the user's change that starts on valid_from, only if no later change
-- exists and never onboarding's -infinity row, and returns how many rows
-- it removed (0 or 1). The handler checks both first with
-- fam.Schedule.CheckUndo; the query says them again so that a mistake
-- there can't open a gap in the middle of her history
-- (docs/data-model.md §4.4). Both halves filter by user_id: the later row
-- that blocks an undo must be hers. Run it through Store.InUserTx.
DELETE FROM measurement_time_periods AS this
WHERE this.user_id = sqlc.arg(user_id)
  AND this.valid_from = sqlc.arg(valid_from)
  AND this.valid_from <> '-infinity'
  AND NOT EXISTS (
      SELECT 1
      FROM measurement_time_periods AS later
      WHERE later.user_id = sqlc.arg(user_id)
        AND later.valid_from > sqlc.arg(valid_from)
  );
