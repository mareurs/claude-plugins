#!/usr/bin/env bash
# Test post-tool-use hook (via hook_dispatch.py): integration. Verifies the
# dispatcher invokes the Python helper layer and produces the expected
# session-state side effects under realistic event payloads.
#
# Y-B safety net: locks current behavior so future I-05 (bash↔python
# heredoc refactor) can prove byte-equivalence without regression.

set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PLUGIN_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
DISPATCH="$PLUGIN_ROOT/hooks/hook_dispatch.py"

PASS=0; FAIL=0
fail() { echo "FAIL: $1${2:+ — $2}"; FAIL=$((FAIL+1)); }
pass() { echo "PASS: $1"; PASS=$((PASS+1)); }

WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT
mkdir -p "$WORK/.git"  # project boundary: keeps the fixture its own project root

SID="sid-postool-aaa"
SESSION_DIR="$WORK/.buddy/$SID"
STATE="$SESSION_DIR/state.json"

RECORDED="$PLUGIN_ROOT/../tests/fixtures/claude-code-payloads"
mk_event() {
    # The recorded payload $1, in the session and the project of this test.
    python3 -c 'import json,sys; print(json.dumps({**json.load(open(sys.argv[1])), "session_id": sys.argv[2], "cwd": sys.argv[3]}))' \
        "$RECORDED/$1.json" "$SID" "$WORK"
}

# --- Test 1: state.json appears after first event, counting the call ---
mk_event bash-pass | python3 "$DISPATCH" post-tool-use >/dev/null 2>&1 || true

[ -f "$STATE" ] && pass "state.json written" || fail "state.json missing"
COUNT=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["signals"]["tool_call_count"])' "$STATE" 2>/dev/null || echo -1)
[ "$COUNT" -eq 1 ] && pass "tool_call_count is 1 after the first event" \
    || fail "tool_call_count after the first event" "count=$COUNT"

# --- Test 2: a second event counts again, and nothing else is written per call ---
mk_event write | python3 "$DISPATCH" post-tool-use >/dev/null 2>&1 || true
COUNT=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["signals"]["tool_call_count"])' "$STATE" 2>/dev/null || echo -1)
[ "$COUNT" -eq 2 ] && pass "tool_call_count is 2 after the second event" \
    || fail "tool_call_count after the second event" "count=$COUNT"
[ ! -e "$SESSION_DIR/narrative.jsonl" ] && pass "no narrative.jsonl is written" \
    || fail "narrative.jsonl was written"

# --- Test 3: malformed JSON does not crash the hook (exit 0) ---
RC=0
echo 'this is not json' | python3 "$DISPATCH" post-tool-use >/dev/null 2>&1 || RC=$?
[ "$RC" -eq 0 ] && pass "malformed JSON exits 0 (silent failure)" \
    || fail "malformed JSON exit code" "rc=$RC"

# --- Test 4: empty stdin does not crash ---
RC=0
echo -n '' | python3 "$DISPATCH" post-tool-use >/dev/null 2>&1 || RC=$?
[ "$RC" -eq 0 ] && pass "empty stdin exits 0" || fail "empty stdin exit code" "rc=$RC"

# --- Test 5: missing session_id does not crash; falls back to 'unknown' ---
EVENT_NO_SID='{"cwd":"'"$WORK"'","tool_name":"Read","tool_input":{"file_path":"/x"},"tool_response":{},"timestamp":1700000100}'
RC=0
echo "$EVENT_NO_SID" | python3 "$DISPATCH" post-tool-use >/dev/null 2>&1 || RC=$?
[ "$RC" -eq 0 ] && pass "missing session_id exits 0" || fail "missing session_id exit code" "rc=$RC"
[ -f "$WORK/.buddy/unknown/state.json" ] && pass "missing session_id routes to 'unknown' dir" \
    || fail "missing session_id did not create unknown/state.json"

echo
echo "Total: $((PASS+FAIL))  Pass: $PASS  Fail: $FAIL"
[ "$FAIL" -eq 0 ]
