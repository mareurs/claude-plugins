#!/usr/bin/env bash
# Runs the predicate matrix of sql/queries.sql, as written there, against hand-made fixtures.
# Each section is cut out of queries.sql itself, so a query cannot drift from what the test checks.
set -euo pipefail
command -v sqlite3 >/dev/null || { echo "SKIP: sqlite3 not found"; exit 0; }

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$SKILL_DIR/tests/lib.sh"
DB=$(mktemp /tmp/pika-predicate-test.XXXXXX.db)
trap 'rm -f "$DB" "$DB-wal" "$DB-shm"' EXIT

# The columns of tool_calls the predicates read (src/usage/db.rs of codescout).
sqlite3 "$DB" <<SQL
CREATE TABLE tool_calls (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    tool_name  TEXT NOT NULL,
    called_at  TEXT NOT NULL DEFAULT (datetime('now')),
    latency_ms INTEGER NOT NULL,
    outcome    TEXT NOT NULL,
    overflowed INTEGER NOT NULL DEFAULT 0,
    error_msg  TEXT,
    codescout_sha TEXT, project_sha TEXT, session_id TEXT,
    input_json TEXT, output_json TEXT, cc_session_id TEXT,
    err_family TEXT,
    command_exit INTEGER, command_timed_out INTEGER, command_held INTEGER,
    client_name TEXT
);
SQL
sqlite3 "$DB" < "$SKILL_DIR/sql/v1-bootstrap.sql"
sqlite3 "$DB" < "$SKILL_DIR/tests/fixtures.sql"

# expect <heading prefix> <wanted rows> [<filter on the result columns>]
expect() {
    local got
    got=$(count_of "$1" "${3:-}") || exit 1
    [[ "$got" == "$2" ]] || { echo "FAIL: '$1'${3:+ where $3} expected $2 row(s), got $got"; exit 1; }
}

expect "Iron Law 1" 1             # a whole-file read of src/lib.rs; the ranged reads, .md and .bak rows do not match
expect "Iron Law 2" 1             # a structural keyword in a source edit; the .md edit does not match
expect "Iron Law 3" 1
expect "Iron Law 4" 1
SESS_SQL=$(section "Iron Law 4") || exit 1
SESS=$(run_on "$DB" "SELECT cc_session_id FROM ($SESS_SQL)")
[[ "$SESS" == "sess-B" ]] || { echo "FAIL: iron_law_4 expected sess-B, got $SESS"; exit 1; }
expect "Tool bug candidates" 1    # the errored symbols call; the small successful grep is the de-flood control
expect "Failed command re-run" 1  # sess-G only: sess-H changed the command, sess-I's exit was never recorded
expect "Silent param-drop" 1 "tool_name = 'read_file' AND input_key = 'bogus_param'"
expect "Silent param-drop" 0 "tool_name LIKE 'call:%'"

echo "PASS: every predicate of queries.sql matches exactly its fixture rows"
