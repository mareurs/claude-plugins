#!/usr/bin/env bash
# The predicate matrix runs against a copy of a real codescout usage.db without error. The counts
# are observational: they are printed, never asserted. The real database is not written.
set -euo pipefail

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$SKILL_DIR/tests/lib.sh"
USAGE_DB="$HOME/work/claude/codescout/.codescout/usage.db"

[[ -f "$USAGE_DB" ]] || { echo "SKIP: $USAGE_DB not found"; exit 0; }

DB=$(mktemp /tmp/pika-smoke.XXXXXX.db)
trap 'rm -f "$DB" "$DB-wal" "$DB-shm"' EXIT
sqlite3 "$USAGE_DB" ".backup '$DB'"

sqlite3 "$DB" < "$SKILL_DIR/sql/v1-bootstrap.sql"

TABLE_PRESENT=$(sqlite3 "$DB" "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='pika_observations';")
[[ "$TABLE_PRESENT" == "1" ]] || { echo "FAIL: pika_observations not created"; exit 1; }

VERSION=$(sqlite3 "$DB" "SELECT MAX(version) FROM pika_schema_version;")
[[ "$VERSION" == "2" ]] || { echo "FAIL: schema version is $VERSION, expected 2"; exit 1; }

echo "Meadow check against a copy of $USAGE_DB:"
for heading in "Iron Law 1" "Iron Law 2" "Iron Law 3" "Iron Law 4" "Tool bug candidates" "Failed command re-run"; do
    printf '  %-24s %s candidates\n' "$heading" "$(count_of "$heading")"
done
echo "PASS: every predicate of queries.sql runs against a real usage.db (counts are observational, not asserted)"
