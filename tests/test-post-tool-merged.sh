#!/bin/bash
# tests/test-post-tool-merged.sh
#
# cs-liveness and cs-verified-relocate run inside cs-post-tool.mjs: one hook process after a
# codescout call instead of two (on Windows each hook entry is a shell plus node, 1-2 s on a VDI).
# Each check's own rules stay in cs-liveness.test.sh and cs-verified-relocate.test.mjs; the
# registration is asserted in tests/test-hooks-json-registration.sh. This file pins what the merge
# adds: each check runs for the tools it did before, the relocated result comes out as one document,
# and one missing check does not stop the other.
source "$(dirname "${BASH_SOURCE[0]}")/lib/fixtures.sh"

echo "── post-tool checks merged into cs-post-tool ──"
HOOK="$HOOK_DIR/cs-post-tool.mjs"

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/tmp"
SID="sess-0001"

# The breaker file lives under TMPDIR; every call below uses the sandbox one.
run() { printf '%s' "$1" | env TMPDIR="$TMP/tmp" CLAUDE_CODE_SESSION_ID="$SID" node "${2:-$HOOK}" 2>/dev/null; }
breaker_path() { env TMPDIR="$TMP/tmp" node --input-type=module -e "import {breakerFile} from '$HOOK_DIR/lib.mjs'; process.stdout.write(breakerFile('$SID'));"; }
BREAKER="$(breaker_path)"
arm() { printf '2' > "$BREAKER"; }
call_json() { jq -n -c --arg t "$1" --arg s "$SID" '{hook_event_name:"PostToolUse", tool_name:$t, session_id:$s, cwd:"/tmp", tool_input:{}, tool_response:[{type:"text",text:"ok"}]}'; }

# 1. A codescout tool of the liveness list answers: the redirect breaker is cleared.
arm; run "$(call_json mcp__codescout__symbols)" >/dev/null
[ ! -e "$BREAKER" ] && pass "a liveness tool of codescout clears the breaker" || fail "a liveness tool of codescout clears the breaker" "breaker file still there"

# 2. The same tool name on another MCP server clears it too, as the old matcher allowed.
arm; run "$(call_json mcp__other__symbols)" >/dev/null
[ ! -e "$BREAKER" ] && pass "a liveness tool name on another server clears the breaker" || fail "a liveness tool name on another server clears the breaker" "breaker file still there"

# 3. A codescout tool outside the list does not clear it (it was matched by relocate only).
arm; run "$(call_json mcp__codescout__zzz_not_in_list)" >/dev/null
[ -e "$BREAKER" ] && pass "a codescout tool outside the list leaves the breaker alone" || fail "a codescout tool outside the list leaves the breaker alone" "breaker was cleared"
rm -f "$BREAKER"

# 4. A verified advice is relocated: ONE document with the rewritten result and the context.
ADVICE='verify callers: references(symbol=f, path=src/lib.rs)'
BODY=$(jq -n -c --arg a "$ADVICE" '{status:"ok", replaced_lines:"10-12", advice:{text:$a, verified:true}}')
IN=$(jq -n -c --arg b "$BODY" --arg s "$SID" '{hook_event_name:"PostToolUse", tool_name:"mcp__codescout__edit_code", mcp_server:{name:"codescout", source:"dynamic"}, session_id:$s, cwd:"/tmp", tool_input:{}, tool_response:[{type:"text",text:$b}]}')
OUT=$(run "$IN")
if [[ "$(printf '%s' "$OUT" | jq -s 'length' 2>/dev/null)" == "1" \
   && "$(printf '%s' "$OUT" | jq -r '.hookSpecificOutput.hookEventName' 2>/dev/null)" == "PostToolUse" \
   && "$(printf '%s' "$OUT" | jq -r '.hookSpecificOutput.additionalContext' 2>/dev/null)" == *"$ADVICE"* \
   && "$(printf '%s' "$OUT" | jq -r '.hookSpecificOutput.updatedToolOutput[0].text' 2>/dev/null)" != *'"advice"'* ]]; then
  pass "a verified advice is moved into hook context in one document"
else
  fail "a verified advice is moved into hook context in one document" "$OUT"
fi

# 5. The merged answer equals the standalone hook's answer, byte for byte.
ALONE=$(run "$IN" "$HOOK_DIR/cs-verified-relocate.mjs")
[ "$OUT" = "$ALONE" ] && pass "the merged answer equals cs-verified-relocate's own" || fail "the merged answer equals cs-verified-relocate's own" "merged=$OUT alone=$ALONE"

# 6. No advice: no output.
OUT=$(run "$(call_json mcp__codescout__symbols)")
[ -z "$OUT" ] && pass "a result without advice draws no output" || fail "a result without advice draws no output" "$OUT"

# 7. Another server's tool with the same shape is not relocated (relocate checks the server).
OTHER=$(printf '%s' "$IN" | jq -c '.mcp_server.name="other" | .tool_name="mcp__other__edit_code"')
OUT=$(run "$OTHER")
[ -z "$OUT" ] && pass "a result of another server is not relocated" || fail "a result of another server is not relocated" "$OUT"

# 8. Fail open: a missing check is skipped and the other still answers.
COPY="$TMP/hooks-copy"
cp -r "$HOOK_DIR" "$COPY"
rm "$COPY/cs-liveness.mjs"
arm
OUT=$(run "$IN" "$COPY/cs-post-tool.mjs"); RC=$?
if [[ "$RC" == "0" && "$(printf '%s' "$OUT" | jq -r '.hookSpecificOutput.additionalContext' 2>/dev/null)" == *"$ADVICE"* && -e "$BREAKER" ]]; then
  pass "without cs-liveness the relocation still answers (exit 0)"
else
  fail "without cs-liveness the relocation still answers (exit 0)" "rc=$RC out=$OUT"
fi
rm -f "$BREAKER"
rm "$COPY/cs-verified-relocate.mjs"
arm
OUT=$(run "$(call_json mcp__codescout__symbols)" "$COPY/cs-post-tool.mjs"); RC=$?
cp "$HOOK_DIR/cs-liveness.mjs" "$COPY/cs-liveness.mjs"
[[ "$RC" == "0" ]] && pass "with neither check present the entry exits 0" || fail "with neither check present the entry exits 0" "rc=$RC out=$OUT"
rm -f "$BREAKER"

# 9. Unreadable input: exit 0, no output.
OUT=$(printf 'not json' | node "$HOOK" 2>/dev/null); RC=$?
[[ "$RC" == "0" && -z "$OUT" ]] && pass "unparseable stdin exits 0 silently" || fail "unparseable stdin exits 0 silently" "rc=$RC out=$OUT"

print_summary "post-tool merged"
