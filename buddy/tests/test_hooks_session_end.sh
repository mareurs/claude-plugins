#!/usr/bin/env bash
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PLUGIN_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
DISPATCH="$PLUGIN_ROOT/hooks/hook_dispatch.py"

PASS=0; FAIL=0
fail() { echo "FAIL: $1"; FAIL=$((FAIL+1)); }
pass() { echo "PASS: $1"; PASS=$((PASS+1)); }

WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT
mkdir "$WORK/.git"

# Seed a by-ppid entry for our own PPID
mkdir -p "$WORK/.buddy/by-ppid/$$"
echo "11111111-1111-4111-8111-111111111111" > "$WORK/.buddy/by-ppid/$$/session_id"
echo "TIME" > "$WORK/.buddy/by-ppid/$$/started_at"
SESSION_DIR="$WORK/.buddy/11111111-1111-4111-8111-111111111111"
mkdir "$SESSION_DIR"
printf '{}\n' > "$SESSION_DIR/state.json"

EVENT='{"cwd":"'"$WORK"'","session_id":"11111111-1111-4111-8111-111111111111"}'
echo "$EVENT" | python3 "$DISPATCH" session-end >/dev/null 2>&1 || true

[ ! -d "$WORK/.buddy/by-ppid/$$" ] \
  && pass "by-ppid entry for own PPID removed" || fail "by-ppid entry not removed"

[ -f "$SESSION_DIR/state.json" ] \
  && pass "session state retained for resume" || fail "session state removed at SessionEnd"

# Seed an entry for a different PPID — must NOT be touched
mkdir -p "$WORK/.buddy/by-ppid/77777"
echo "other" > "$WORK/.buddy/by-ppid/77777/session_id"
echo "$EVENT" | python3 "$DISPATCH" session-end >/dev/null 2>&1 || true
[ -d "$WORK/.buddy/by-ppid/77777" ] \
  && pass "other PPID entries untouched" || fail "other PPID was wrongly removed"

echo
echo "Total: $((PASS+FAIL))  Pass: $PASS  Fail: $FAIL"
[ "$FAIL" -eq 0 ]
