#!/usr/bin/env bash
# The predicate matrix runs against a real codescout usage.db without error, read-only and with no copy
# (it is over 1 GB). The counts are observational: they are printed, never asserted.
set -euo pipefail
command -v sqlite3 >/dev/null || { echo "SKIP: sqlite3 not found"; exit 0; }

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source "$SKILL_DIR/tests/lib.sh"
USAGE_DB="$HOME/work/claude/codescout/.codescout/usage.db"

[[ -f "$USAGE_DB" ]] || { echo "SKIP: $USAGE_DB not found"; exit 0; }

DB="$USAGE_DB"
echo "Meadow check, read-only, against $USAGE_DB:"
for heading in "Iron Law 1" "Iron Law 2" "Iron Law 3" "Iron Law 4" "Tool bug candidates" "Failed command re-run"; do
    count=$(count_of "$heading") || exit 1
    printf '  %-24s %s candidates\n' "$heading" "$count"
done
echo "PASS: every predicate of queries.sql runs against a real usage.db (counts are observational, not asserted)"
