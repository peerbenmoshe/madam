package db_test

import (
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"testing"
)

// CLAUDE.md's rule: every query that reads or writes a table holding user
// data filters by user_id (by id on users). Row Level Security keeps one
// user from another's rows, but not from her own: a query missing its
// filter, called with another user's id, still reaches the caller's rows
// (DeleteCycleStart, Slice 5). So the filter is read from the query files
// themselves (docs/tech-stack.md §12, Decided in the Slice 10 plan). It
// needs no database.
//
// It reads text, not a parse tree, so it is strict about form: every
// mention of a user table must follow FROM, JOIN, UPDATE or INTO; a table
// named twice in one query is aliased each time; and the filter compares
// the column with the argument of the same name. A filter that is there
// but made useless (an OR beside it) would pass; the isolation tests
// (AC-16) are what prove behaviour.

// userDataColumn names, for each table that holds user data, the column
// its queries must filter by. The tables are tableGrants' (which
// TestSchemaChecklist keeps equal to the catalog) that the application
// role may use, so a new table can't be left out.
func userDataColumn() map[string]string {
	columns := map[string]string{}
	for table, grants := range tableGrants {
		if grants == nil {
			continue
		}
		columns[table] = "user_id"
		if table == "users" {
			columns[table] = "id"
		}
	}
	return columns
}

// namedQuery is one "-- name:" block of a .sql file.
type namedQuery struct {
	file, name, sql string
}

var queryName = regexp.MustCompile(`^-- name: (\w+) `)

// readQueries returns every named query in dir's .sql files, with its
// comments removed.
func readQueries(t *testing.T, dir string) []namedQuery {
	t.Helper()
	files, err := filepath.Glob(filepath.Join(dir, "*.sql"))
	if err != nil {
		t.Fatalf("listing %s: %v", dir, err)
	}
	var queries []namedQuery
	for _, file := range files {
		text, err := os.ReadFile(file)
		if err != nil {
			t.Fatalf("reading %s: %v", file, err)
		}
		for line := range strings.Lines(string(text)) {
			if m := queryName.FindStringSubmatch(line); m != nil {
				queries = append(queries, namedQuery{file: filepath.Base(file), name: m[1]})
				continue
			}
			if len(queries) == 0 {
				continue
			}
			if i := strings.Index(line, "--"); i >= 0 {
				line = line[:i] + "\n"
			}
			queries[len(queries)-1].sql += line
		}
	}
	return queries
}

var (
	// A word of SQL: a name, possibly schema-qualified, or a keyword.
	sqlWord = regexp.MustCompile(`[A-Za-z_][A-Za-z0-9_.]*`)
	// Words that end a table reference instead of being its alias.
	notAnAlias = map[string]bool{
		"where": true, "set": true, "values": true, "on": true, "order": true,
		"group": true, "limit": true, "returning": true, "join": true, "inner": true,
		"left": true, "right": true, "full": true, "cross": true, "using": true,
		"for": true, "default": true, "select": true, "union": true,
	}
)

// filterProblems returns what is wrong with one query's filtering, or
// nothing. columns maps each user-data table to its column.
func filterProblems(sql string, columns map[string]string) []string {
	lower := strings.ToLower(sql)
	words := sqlWord.FindAllStringIndex(lower, -1)
	word := func(i int) string {
		if i < 0 || i >= len(words) {
			return ""
		}
		return lower[words[i][0]:words[i][1]]
	}

	type reference struct{ table, alias, keyword string }
	var refs []reference
	var problems []string
	for i := range words {
		table := strings.TrimPrefix(word(i), "public.")
		if _, ok := columns[table]; !ok {
			continue
		}
		keyword := word(i - 1)
		if !slices.Contains([]string{"from", "join", "update", "into"}, keyword) {
			problems = append(problems, fmt.Sprintf("names %s after %q, where this test can't tell what it does: use FROM, JOIN, UPDATE or INTO", table, keyword))
			continue
		}
		alias := ""
		next := i + 1
		if word(next) == "as" {
			next++
		}
		if a := word(next); a != "" && !notAnAlias[a] && keyword != "into" {
			// Only an alias if nothing but spaces separate it from the table.
			between := lower[words[i][1]:words[next][0]]
			if strings.TrimSpace(strings.ReplaceAll(between, "as", "")) == "" {
				alias = a
			}
		}
		refs = append(refs, reference{table: table, alias: alias, keyword: keyword})
	}

	perTable := map[string]int{}
	for _, r := range refs {
		perTable[r.table]++
	}
	space := regexp.MustCompile(`\s+`)
	flat := space.ReplaceAllString(lower, " ")
	for _, r := range refs {
		column := columns[r.table]
		arg := fmt.Sprintf("sqlc.arg(%s)", column)
		if r.keyword == "into" {
			// INSERT INTO t (… column …) VALUES (… sqlc.arg(column) …):
			// the row written belongs to the argument.
			cols := regexp.MustCompile(`insert into (?:public\.)?` + r.table + ` \(([^)]*)\)`).FindStringSubmatch(flat)
			if cols == nil || !slices.Contains(splitNames(cols[1]), column) || !strings.Contains(flat, arg) {
				problems = append(problems, fmt.Sprintf("inserts into %s without writing %s from %s", r.table, column, arg))
			}
			continue
		}
		if perTable[r.table] > 1 && r.alias == "" {
			problems = append(problems, fmt.Sprintf("names %s more than once: give each one an alias, so each one's filter can be seen", r.table))
			continue
		}
		var want []string
		if r.alias != "" {
			want = []string{r.alias + "." + column}
		} else {
			want = []string{column, r.table + "." + column}
		}
		found := false
		for _, w := range want {
			if regexp.MustCompile(`(^|[^a-z0-9_.])` + regexp.QuoteMeta(w) + ` ?= ?` + regexp.QuoteMeta(arg)).MatchString(flat) {
				found = true
			}
		}
		if !found {
			problems = append(problems, fmt.Sprintf("reads or changes %s without %s = %s", r.table, want[0], arg))
		}
	}
	return problems
}

func splitNames(list string) []string {
	var names []string
	for n := range strings.SplitSeq(list, ",") {
		names = append(names, strings.TrimSpace(n))
	}
	return names
}

// TestEveryQueryFiltersByUser reads queries/*.sql.
func TestEveryQueryFiltersByUser(t *testing.T) {
	columns := userDataColumn()
	if len(columns) == 0 {
		t.Fatal("no user-data tables in tableGrants")
	}
	queries := readQueries(t, "queries")
	if len(queries) == 0 {
		t.Fatal("found no queries in queries/*.sql")
	}
	touching := 0
	for _, q := range queries {
		if strings.TrimSpace(q.sql) == "" {
			t.Errorf("%s: %s has no SQL", q.file, q.name)
		}
		for _, p := range filterProblems(q.sql, columns) {
			t.Errorf("%s: %s %s", q.file, q.name, p)
		}
		for table := range columns {
			if regexp.MustCompile(`\b` + table + `\b`).MatchString(strings.ToLower(q.sql)) {
				touching++
				break
			}
		}
	}
	t.Logf("%d queries, %d of them on user data", len(queries), touching)
}

// TestFilterProblemsCatchesEachMistake shows the check above fails for each
// mistake it exists for, and passes the forms our queries use.
func TestFilterProblemsCatchesEachMistake(t *testing.T) {
	columns := map[string]string{"users": "id", "entries": "user_id", "cycle_starts": "user_id"}
	cases := []struct {
		name, sql string
		ok        bool
	}{
		{"a filtered select", "SELECT x FROM entries WHERE user_id = sqlc.arg(user_id)", true},
		{"a filtered select, table-qualified", "SELECT x FROM entries WHERE entries.user_id = sqlc.arg(user_id)", true},
		{"no filter at all", "SELECT x FROM entries WHERE entry_date = sqlc.arg(entry_date)", false},
		{"the delete of Slice 5", "DELETE FROM cycle_starts WHERE start_date = sqlc.arg(start_date)", false},
		{"the column against another argument", "DELETE FROM cycle_starts WHERE user_id = sqlc.arg(other_id)", false},
		{"a where that filters nothing", "SELECT x FROM entries WHERE true", false},
		{"users by id", "UPDATE users SET a = 1 WHERE id = sqlc.arg(id)", true},
		{"users by something else", "UPDATE users SET a = 1 WHERE onboarded_at IS NULL", false},
		{"users filtered by user_id, which users doesn't have", "SELECT 1 FROM users WHERE user_id = sqlc.arg(user_id)", false},
		{"an insert that writes the user", "INSERT INTO entries (user_id, d) VALUES (sqlc.arg(user_id), sqlc.arg(d))", true},
		{"an insert that doesn't", "INSERT INTO entries (d) VALUES (sqlc.arg(d))", false},
		{"an insert of users by id", "INSERT INTO users (id) VALUES (sqlc.arg(id)) ON CONFLICT (id) DO NOTHING", true},
		{"both references aliased and filtered",
			"DELETE FROM cycle_starts AS this WHERE this.user_id = sqlc.arg(user_id) AND NOT EXISTS (SELECT 1 FROM cycle_starts AS later WHERE later.user_id = sqlc.arg(user_id))", true},
		{"the inner reference unfiltered",
			"DELETE FROM cycle_starts AS this WHERE this.user_id = sqlc.arg(user_id) AND NOT EXISTS (SELECT 1 FROM cycle_starts AS later WHERE later.start_date > this.start_date)", false},
		{"named twice without aliases",
			"DELETE FROM cycle_starts WHERE user_id = sqlc.arg(user_id) AND NOT EXISTS (SELECT 1 FROM cycle_starts WHERE start_date > sqlc.arg(d))", false},
		{"a join with its own filter",
			"SELECT 1 FROM entries e JOIN cycle_starts c ON c.start_date = e.entry_date WHERE e.user_id = sqlc.arg(user_id) AND c.user_id = sqlc.arg(user_id)", true},
		{"a join without one",
			"SELECT 1 FROM entries e JOIN cycle_starts c ON c.start_date = e.entry_date WHERE e.user_id = sqlc.arg(user_id)", false},
		{"schema-qualified", "SELECT x FROM public.entries WHERE entry_date = sqlc.arg(d)", false},
		{"a table named where the test can't tell", "TRUNCATE entries", false},
		{"no user table", "SELECT 1::integer AS ok", true},
	}
	for _, c := range cases {
		problems := filterProblems(c.sql, columns)
		if c.ok && len(problems) > 0 {
			t.Errorf("%s: want no problem, got %q", c.name, problems)
		}
		if !c.ok && len(problems) == 0 {
			t.Errorf("%s: want a problem, got none", c.name)
		}
	}
}

// TestCommentsDontCount: a filter written only in a comment is no filter.
// readQueries removes comments before the check reads a query.
func TestCommentsDontCount(t *testing.T) {
	dir := t.TempDir()
	sql := "-- name: Sneaky :many\n-- WHERE user_id = sqlc.arg(user_id)\nSELECT x\nFROM entries -- user_id = sqlc.arg(user_id)\nWHERE entry_date = sqlc.arg(d);\n"
	if err := os.WriteFile(filepath.Join(dir, "sneaky.sql"), []byte(sql), 0o600); err != nil {
		t.Fatal(err)
	}
	queries := readQueries(t, dir)
	if len(queries) != 1 || queries[0].name != "Sneaky" {
		t.Fatalf("want one query named Sneaky, got %+v", queries)
	}
	if strings.Contains(queries[0].sql, "user_id") {
		t.Errorf("a comment survived: %q", queries[0].sql)
	}
	if len(filterProblems(queries[0].sql, map[string]string{"entries": "user_id"})) == 0 {
		t.Error("want a problem for a filter that is only in comments, got none")
	}
}
