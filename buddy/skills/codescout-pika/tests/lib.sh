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

# run_on <db> <SQL>: run the SQL on the db with :since_id=0 and :home_project='home'.
run_on() {
    local file
    file=$(mktemp /tmp/pika-query.XXXXXX.sql)
    printf '%s;\n' "$2" > "$file"
    sqlite3 -batch "$1" ".parameter set :since_id 0" ".parameter set :home_project 'home'" ".read $file"
    rm -f "$file"
}

# count_of <heading prefix> [<filter on the result columns>]: the rows the section returns on $DB.
count_of() {
    local sql
    sql=$(section "$1" ) || return 1
    run_on "$DB" "SELECT COUNT(*) FROM ($sql)${2:+ WHERE $2}"
}
