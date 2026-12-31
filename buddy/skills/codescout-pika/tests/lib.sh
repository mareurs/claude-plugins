# Shared by the predicate tests. Source it; set SKILL_DIR first.

QUERIES="$SKILL_DIR/sql/queries.sql"

# section <heading prefix>: the SQL of the `-- === <prefix>` block of queries.sql, comments and the
# closing `;` removed. An empty result is a failure: a heading that matches nothing must not pass.
section() {
    local body
    body=$(awk -v h="$1" 'index($0, "-- === " h) == 1 {on=1; next} /^-- === / {on=0} on' "$QUERIES" \
        | grep -v '^[[:space:]]*--' | sed -e 's/;[[:space:]]*$//')
    [[ -n "${body//[[:space:]]/}" ]] || { echo "FAIL: queries.sql has no query under '-- === $1'" >&2; return 1; }
    printf '%s' "$body"
}

# run_on <db> <SQL>: run the SQL, read-only, on the db with :since_id=0 and :home_project='home'. The parameters go
# through -cmd: sqlite3 3.55.0 ends `.parameter set` with status 1, and as an argument that stops it
# before the query, with no output.
run_on() {
    printf '%s;\n' "$2" | sqlite3 -batch -readonly -cmd ".timeout 5000" -cmd ".parameter set :since_id 0" -cmd ".parameter set :home_project 'home'" "$1"
}

# count_of <heading prefix> [<filter on the result columns>]: the rows the section returns on $DB. No
# number is a failure: a query that did not run must not pass.
count_of() {
    local sql count
    sql=$(section "$1" ) || return 1
    count=$(run_on "$DB" "SELECT COUNT(*) FROM ($sql)${2:+ WHERE $2}") || return 1
    [[ "$count" =~ ^[0-9]+$ ]] || { echo "FAIL: '$1' gave no count, got '$count'" >&2; return 1; }
    echo "$count"
}
