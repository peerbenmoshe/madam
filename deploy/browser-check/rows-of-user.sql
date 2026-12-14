-- How many rows one user has in each table, as the owner, who sees every
-- row: `users` by its id, and every table in public with a user_id
-- column, read from the catalog, so a table added later is counted
-- without changing this file. One line per table: "name count".
-- delete-real.sh runs it before and after a deletion, with
-- psql -v id=<uuid>. psql puts :'id' in as a quoted value, never as SQL.
SELECT c.table_name || ' ' || (xpath('/row/n/text()',
         query_to_xml(format('SELECT count(*) AS n FROM %I.%I WHERE user_id = %L::uuid',
                             c.table_schema, c.table_name, :'id'), false, true, '')))[1]::text
FROM information_schema.columns c
JOIN information_schema.tables t USING (table_schema, table_name)
WHERE c.table_schema = 'public' AND c.column_name = 'user_id' AND t.table_type = 'BASE TABLE'
UNION ALL
SELECT 'users ' || count(*) FROM users WHERE id = :'id'::uuid
ORDER BY 1;
