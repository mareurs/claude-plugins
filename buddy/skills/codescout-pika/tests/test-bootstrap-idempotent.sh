#!/usr/bin/env bash
set -euo pipefail
command -v sqlite3 >/dev/null || { echo "SKIP: sqlite3 not found"; exit 0; }

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TMPDB=$(mktemp /tmp/pika-bootstrap-test.XXXXXX.db)
trap 'rm -f "$TMPDB" "$TMPDB-wal" "$TMPDB-shm"' EXIT

# Seed a minimal tool_calls table so FK targets exist
sqlite3 "$TMPDB" <<SQL
CREATE TABLE tool_calls (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    tool_name  TEXT NOT NULL,
    called_at  TEXT NOT NULL DEFAULT (datetime('now')),
    latency_ms INTEGER NOT NULL,
    outcome    TEXT NOT NULL,
    overflowed INTEGER NOT NULL DEFAULT 0,
    error_msg  TEXT,
    codescout_sha TEXT, project_sha TEXT, session_id TEXT,
    input_json TEXT, output_json TEXT, cc_session_id TEXT
);
SQL

# Run bootstrap three times
for i in 1 2 3; do
    sqlite3 "$TMPDB" < "$SKILL_DIR/sql/v1-bootstrap.sql"
done

# Assert both schema versions are recorded once each (v1 and the recency columns of v2)
COUNT=$(sqlite3 "$TMPDB" "SELECT COUNT(*) FROM pika_schema_version WHERE version IN (1, 2);")
[[ "$COUNT" == "2" ]] || { echo "FAIL: expected 2 schema-version rows (1 and 2), got $COUNT"; exit 1; }

# Assert pika_observations table exists with expected columns
COLS=$(sqlite3 "$TMPDB" "PRAGMA table_info(pika_observations);" | awk -F'|' '{print $2}' | sort | tr '\n' ',')
EXPECTED="bug_id,cc_session_id,created_at,h_id,id,kind,last_seen,notes,predicate,recent_count,recurrence,resolved_at_sha,reviewed_at,severity,subkind,t_id,tool_call_id,u_id,verdict,"
[[ "$COLS" == "$EXPECTED" ]] || { echo "FAIL: column mismatch"; echo "got:      $COLS"; echo "expected: $EXPECTED"; exit 1; }

echo "PASS: bootstrap idempotent + schema correct"
