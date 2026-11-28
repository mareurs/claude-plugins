#!/bin/bash
# tests/test-bash-guards-merged.sh
#
# git-worktree-guard and door-shell-guard run inside pre-tool-guard.mjs: one hook process per Bash
# call instead of three (on Windows each hook entry is a shell plus node, 1-2 s on a VDI). This
# test pins the merged behavior. Each guard's own rules stay in git-worktree-guard.test.sh (via
# tests/test-git-worktree-guard.sh) and door-shell-guard.test.sh; the registration is asserted in
# tests/test-hooks-json-registration.sh.
source "$(dirname "${BASH_SOURCE[0]}")/lib/fixtures.sh"

echo "── bash guards merged into pre-tool-guard ──"
HOOK="$HOOK_DIR/pre-tool-guard.mjs"

guard_input() {
  local tool="$1" cwd="$2" cmd="$3"
  printf '{"tool_name":"%s","session_id":"merged-test","cwd":"%s","tool_input":{"command":%s}}' \
    "$tool" "$cwd" "$(printf '%s' "$cmd" | jq -Rs .)"
}
reason_of() { printf '%s' "$1" | jq -r '.hookSpecificOutput.permissionDecisionReason // ""' 2>/dev/null; }

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
MAIN="$TMP/main"
make_git_repo "$MAIN"
make_worktree "$MAIN" "$MAIN/.worktrees/feature"
SOLO="$TMP/solo"
make_git_repo "$SOLO"

HEREDOC_CALL=$'codescout call doc \'{"action":"update"}\' --text body - <<EOF\nbody\nEOF'

# 1. A worktree-ambiguous mutation is refused by pre-tool-guard.
OUT=$(guard_input Bash "$MAIN" "git commit -m x" | node "$HOOK" 2>/dev/null)
if assert_denied "$OUT" && assert_reason_contains "$OUT" "Worktree-ambiguous"; then
  pass "pre-tool-guard refuses a worktree-ambiguous git commit"
else
  fail "pre-tool-guard refuses a worktree-ambiguous git commit" "$OUT"
fi

# 2. A door-shell hazard is refused by pre-tool-guard.
OUT=$(guard_input Bash "$SOLO" "$HEREDOC_CALL" | node "$HOOK" 2>/dev/null)
if assert_denied "$OUT" && assert_reason_contains "$OUT" "heredoc"; then
  pass "pre-tool-guard refuses an unquoted heredoc into codescout call"
else
  fail "pre-tool-guard refuses an unquoted heredoc into codescout call" "$OUT"
fi

# 3. Both hazards in one command: both reasons reach the agent, in one deny.
OUT=$(guard_input Bash "$MAIN" "git commit -m x && $HEREDOC_CALL" | node "$HOOK" 2>/dev/null)
R=$(reason_of "$OUT")
if [[ "$R" == *"Worktree-ambiguous"* && "$R" == *"heredoc"* ]] && [ "$(printf '%s' "$OUT" | jq -s 'length' 2>/dev/null)" = "1" ]; then
  pass "both refusals are joined in one deny"
else
  fail "both refusals are joined in one deny" "$OUT"
fi

# 4. A command neither guard objects to is not refused by them (the routing guard may still speak).
OUT=$(guard_input Bash "$SOLO" "ls" | node "$HOOK" 2>/dev/null)
R=$(reason_of "$OUT")
if [[ "$R" != *"Worktree-ambiguous"* && "$R" != *"heredoc"* ]]; then
  pass "a clean command draws no Bash-guard refusal"
else
  fail "a clean command draws no Bash-guard refusal" "$OUT"
fi

# 5. A single-worktree repo keeps the carve-out through the merged path.
OUT=$(guard_input Bash "$SOLO" "git commit -m x" | node "$HOOK" 2>/dev/null)
if [[ "$(reason_of "$OUT")" != *"Worktree-ambiguous"* ]]; then
  pass "single-worktree carve-out holds through pre-tool-guard"
else
  fail "single-worktree carve-out holds through pre-tool-guard" "$OUT"
fi

# 6. A non-Bash tool never loads or runs the Bash guards.
OUT=$(guard_input Read "$MAIN" "git commit -m x" | node "$HOOK" 2>/dev/null)
R=$(reason_of "$OUT")
if [[ "$R" != *"Worktree-ambiguous"* && "$R" != *"heredoc"* ]]; then
  pass "a non-Bash tool draws no Bash-guard refusal"
else
  fail "a non-Bash tool draws no Bash-guard refusal" "$OUT"
fi

# 7. Fail open: a guard module that cannot load must not crash the hook (exit 0, no Bash-guard
#    refusal), and the other guard keeps working. The copy has no git-worktree-guard.mjs.
COPY="$TMP/hooks-copy"
cp -r "$HOOK_DIR" "$COPY"
rm "$COPY/git-worktree-guard.mjs"
OUT=$(guard_input Bash "$MAIN" "git commit -m x" | node "$COPY/pre-tool-guard.mjs" 2>/dev/null)
RC=$?
if [[ "$RC" == "0" && "$(reason_of "$OUT")" != *"Worktree-ambiguous"* ]]; then
  pass "a missing guard module fails open (exit 0)"
else
  fail "a missing guard module fails open (exit 0)" "rc=$RC out=$OUT"
fi

# 8. Each guard still runs on its own (the Codex manifest and the per-guard tests start it directly).
OUT=$(guard_input Bash "$MAIN" "git commit -m x" | node "$HOOK_DIR/git-worktree-guard.mjs" 2>/dev/null)
if assert_denied "$OUT" && assert_reason_contains "$OUT" "Worktree-ambiguous"; then
  pass "git-worktree-guard.mjs still refuses when started directly"
else
  fail "git-worktree-guard.mjs still refuses when started directly" "$OUT"
fi
OUT=$(guard_input Bash "$SOLO" "$HEREDOC_CALL" | node "$HOOK_DIR/door-shell-guard.mjs" 2>/dev/null)
if assert_denied "$OUT" && assert_reason_contains "$OUT" "heredoc"; then
  pass "door-shell-guard.mjs still refuses when started directly"
else
  fail "door-shell-guard.mjs still refuses when started directly" "$OUT"
fi

print_summary "bash guards merged"
