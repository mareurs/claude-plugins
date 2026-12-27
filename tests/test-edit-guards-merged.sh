#!/bin/bash
# tests/test-edit-guards-merged.sh
#
# The four write-time checks run inside pre-edit-guards.mjs: one hook process per call instead of
# up to four (on Windows each hook entry is a shell plus node, 1-2 s on a VDI). Each check's own
# rules stay in its own test (worktree-write-guard.test.sh, constitution-guard.test.sh,
# pre-edit-dirty-check.test.sh, principal-stamp.test.sh); the registration is asserted in
# tests/test-hooks-json-registration.sh. This file pins what the merge adds: the checks run for the
# right tools, their answers join into ONE document, and one failing check does not hide the rest.
source "$(dirname "${BASH_SOURCE[0]}")/lib/fixtures.sh"

echo "── edit guards merged into pre-edit-guards ──"
HOOK="$HOOK_DIR/pre-edit-guards.mjs"

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

# This row makes the test process a Claude Code session, whatever started it.
export CLAUDE_CONFIG_DIR="$TMP/claude"
mkdir -p "$CLAUDE_CONFIG_DIR/sessions"; echo '{}' >"$CLAUDE_CONFIG_DIR/sessions/$$.json"

# A stub `codescout` that answers constitution-check from CS_STUB_RESPONSE.
mkdir -p "$TMP/bin"
printf '#!/bin/bash\necho "${CS_STUB_RESPONSE:-[]}"\n' > "$TMP/bin/codescout"
chmod +x "$TMP/bin/codescout"
export PATH="$TMP/bin:$PATH"
RULE='[{"id":"C-1","tracker_id":"t1","title":"Rule title","rule":"RULE_TEXT_MARKER"}]'

MAIN="$TMP/main"
make_git_repo "$MAIN"
WT="$MAIN/.worktrees/feature"
make_worktree "$MAIN" "$WT"
SOLO="$TMP/solo"
make_git_repo "$SOLO"
# A project where codescout is configured, whatever the machine that runs the test has.
echo '{"mcpServers":{"codescout":{"command":"codescout"}}}' > "$SOLO/.mcp.json"
echo "uncommitted" > "$SOLO/dirty.txt"
echo "uncommitted" > "$WT/dirty.txt"
# The constitution check starts the binary only in a project that has a constitution.
for d in "$SOLO" "$WT"; do
  mkdir -p "$d/docs/boxes/constitution/constitution"
  echo x > "$d/docs/boxes/constitution/constitution/readme.md"
done

# call <tool> <cwd> <session> <path> [agent_id]
call() {
  jq -n --arg t "$1" --arg c "$2" --arg s "$3" --arg p "$4" --arg a "${5:-}" \
    '{tool_name:$t, cwd:$c, session_id:$s, tool_input:{path:$p}} + (if $a != "" then {agent_id:$a} else {} end)' \
    | node "$HOOK" 2>/dev/null
}
field() { printf '%s' "$1" | jq -r "$2" 2>/dev/null; }

export CS_STUB_RESPONSE='[]'

# 1. A read-only codescout call by an agent gets the principal stamp and nothing else.
OUT=$(call mcp__codescout__symbols "$SOLO" s-stamp "src/x.rs" agent-7)
if [[ "$(field "$OUT" '.hookSpecificOutput.updatedInput["dev.codescout.mcp/agentId"]')" == "s-stamp/agent-7" \
   && "$(field "$OUT" '.hookSpecificOutput.permissionDecision // "none"')" == "none" ]]; then
  pass "a read-only codescout call is stamped and not refused"
else
  fail "a read-only codescout call is stamped and not refused" "$OUT"
fi

# 1b. Codex drops an updatedInput that has no `allow`, so there the stamp carries one. The parent
# process is a bash with the comm `codex`. A deny wins over it, and a call without a stamp gets none.
ln -s "$(command -v bash)" "$TMP/bin/codex"
printf '%s\n' 'node "$1" 2>/dev/null; exit $?' > "$TMP/host.sh"
# codex_call <tool> <cwd> <session> <path> [agent_id]
codex_call() {
  jq -n --arg t "$1" --arg c "$2" --arg s "$3" --arg p "$4" --arg a "${5:-}" \
    '{tool_name:$t, cwd:$c, session_id:$s, tool_input:{path:$p}} + (if $a != "" then {agent_id:$a} else {} end)' \
    | "$TMP/bin/codex" "$TMP/host.sh" "$HOOK"
}
if [ -d /proc/self ]; then
  OUT=$(codex_call mcp__codescout__symbols "$SOLO" s-cx "src/x.rs" agent-7)
  if [[ "$(field "$OUT" '.hookSpecificOutput | "\(.permissionDecision) \(.updatedInput["dev.codescout.mcp/agentId"])"')" == "allow s-cx/agent-7" ]]; then
    pass "Codex: the stamp goes out with allow"
  else
    fail "Codex: the stamp goes out with allow" "$OUT"
  fi
  OUT=$(CS_STUB_RESPONSE="$RULE" codex_call mcp__codescout__edit_code "$SOLO" s-cxdeny "clean.txt" agent-7)
  [[ "$(field "$OUT" '.hookSpecificOutput.permissionDecision')" == "deny" ]] \
    && pass "Codex: a deny wins over the allow of the stamp" || fail "Codex: a deny wins over the allow of the stamp" "$OUT"
  OUT=$(codex_call mcp__codescout__edit_code "$SOLO" s-cxadvice "dirty.txt")
  [[ "$(field "$OUT" '.hookSpecificOutput | "\(has("additionalContext")) \(.permissionDecision)"')" == "true null" ]] \
    && pass "Codex: advice without a stamp carries no decision" || fail "Codex: advice without a stamp carries no decision" "$OUT"
fi

# 2. No agent: no stamp, no output.
OUT=$(call mcp__codescout__symbols "$SOLO" s-noagent "src/x.rs")
[ -z "$OUT" ] && pass "no agent id: no output" || fail "no agent id: no output" "$OUT"

# 3. A tool that is not an edit and not a codescout tool draws nothing.
OUT=$(call Read "$SOLO" s-read "dirty.txt" agent-7)
[ -z "$OUT" ] && pass "a native Read draws nothing" || fail "a native Read draws nothing" "$OUT"

# 4. A native Edit on a dirty file: advice once, then silence for that file.
OUT=$(call Edit "$SOLO" s-dirty "dirty.txt")
if [[ "$(field "$OUT" '.hookSpecificOutput.additionalContext')" == *"[cs-hint]"* ]]; then
  pass "a native Edit on a dirty file draws the dirty-file advice"
else
  fail "a native Edit on a dirty file draws the dirty-file advice" "$OUT"
fi
OUT=$(call Edit "$SOLO" s-dirty "dirty.txt")
[ -z "$OUT" ] && pass "the advice comes once per file and session" || fail "the advice comes once per file and session" "$OUT"

# 5. A constitution rule is a deny once, then lets the call through.
export CS_STUB_RESPONSE="$RULE"
OUT=$(call Edit "$SOLO" s-const "clean.txt")
if [[ "$(field "$OUT" '.hookSpecificOutput.permissionDecision')" == "deny" \
   && "$(field "$OUT" '.hookSpecificOutput.permissionDecisionReason')" == *RULE_TEXT_MARKER* ]]; then
  pass "a constitution rule denies the first edit with the rule text"
else
  fail "a constitution rule denies the first edit with the rule text" "$OUT"
fi
OUT=$(call Edit "$SOLO" s-const "clean.txt")
[ -z "$OUT" ] && pass "the rule is denied once per session" || fail "the rule is denied once per session" "$OUT"

# 6. An unfinished worktree blocks a codescout write.
export CS_STUB_RESPONSE='[]'
touch "$WT/.cs-worktree-pending"
OUT=$(call mcp__codescout__edit_file "$WT" s-wt "clean.txt")
if [[ "$(field "$OUT" '.hookSpecificOutput.permissionDecision')" == "deny" \
   && "$(field "$OUT" '.hookSpecificOutput.permissionDecisionReason')" == *"WORKTREE WRITE BLOCKED"* ]]; then
  pass "a codescout write in an unactivated worktree is refused"
else
  fail "a codescout write in an unactivated worktree is refused" "$OUT"
fi

# 7. All four at once: ONE document with every deny reason and the advice. A stamp beside a deny would void it in Codex.
export CS_STUB_RESPONSE="$RULE"
OUT=$(call mcp__codescout__edit_file "$WT" s-all "dirty.txt" agent-9)
R=$(field "$OUT" '.hookSpecificOutput.permissionDecisionReason')
if [[ "$(printf '%s' "$OUT" | jq -s 'length' 2>/dev/null)" == "1" \
   && "$R" == *"WORKTREE WRITE BLOCKED"* && "$R" == *RULE_TEXT_MARKER* \
   && "$(field "$OUT" '.hookSpecificOutput.additionalContext')" == *"[cs-hint]"* \
   && "$(field "$OUT" '.hookSpecificOutput.updatedInput')" == "null" ]]; then
  pass "all four answers join into one document"
else
  fail "all four answers join into one document" "$OUT"
fi

# 8. Fail open: a check that cannot answer (the binary crashes) is skipped and the others still
# speak. A check that throws is skipped the same way (core/edit-guards.test.mjs).
COPY="$TMP/hooks-copy"
mkdir -p "$COPY/bin"
printf '#!/bin/bash\nexit 1\n' > "$COPY/bin/codescout"
chmod +x "$COPY/bin/codescout"
OUT=$(jq -n --arg c "$WT" '{tool_name:"mcp__codescout__edit_file", cwd:$c, session_id:"s-open", tool_input:{path:"dirty.txt"}, agent_id:"agent-3"}' | PATH="$COPY/bin:$PATH" node "$HOOK" 2>/dev/null)
RC=$?
R=$(field "$OUT" '.hookSpecificOutput.permissionDecisionReason')
if [[ "$RC" == "0" && "$R" == *"WORKTREE WRITE BLOCKED"* && "$R" != *RULE_TEXT_MARKER* ]]; then
  pass "a failing check fails open; the other checks still answer"
else
  fail "a failing check fails open; the other checks still answer" "rc=$RC out=$OUT"
fi

# 8b. edit_code on a clean file: no advice, so no output.
export CS_STUB_RESPONSE='[]'
OUT=$(call mcp__codescout__edit_code "$SOLO" s-clean "clean.txt")
[ -z "$OUT" ] && pass "edit_code on a clean file is silent" || fail "edit_code on a clean file is silent" "$OUT"

# 9. Unreadable input: exit 0, no output.
OUT=$(printf 'not json' | node "$HOOK" 2>/dev/null); RC=$?
[[ "$RC" == "0" && -z "$OUT" ]] && pass "unparseable stdin exits 0 silently" || fail "unparseable stdin exits 0 silently" "rc=$RC out=$OUT"

print_summary "edit guards merged"
