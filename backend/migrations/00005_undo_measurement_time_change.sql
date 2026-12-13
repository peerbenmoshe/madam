-- +goose Up

-- Undo of the latest measurement-time change (docs/spec-v1.md §7,
-- docs/fam-rules.md §4). 00003 granted SELECT and INSERT only, because a
-- period was only ever added; a mistyped time could then never be
-- corrected for the dates it covers. Undo removes the latest change, so
-- madam_app now needs DELETE.
--
-- The existing policy, measurement_time_periods_own_rows, is FOR ALL, so
-- it already limits a DELETE to the user the transaction wrapper named.
-- "Only the latest" and "never the -infinity row" are not the database's
-- to say: the query says both (DeleteLatestMeasurementTime), and the
-- handler checks them first (docs/data-model.md §4.4).
--
-- Still no UPDATE: a row is written once and stays as written. An undo
-- followed by a new change does what an edit would.
GRANT DELETE ON public.measurement_time_periods TO madam_app;

-- For local use only. Nothing runs down migrations against production.
-- +goose Down
REVOKE DELETE ON public.measurement_time_periods FROM madam_app;
