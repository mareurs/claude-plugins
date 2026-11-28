#!/bin/bash
# tests/test-hooks-json-registration.sh
source "$(dirname "${BASH_SOURCE[0]}")/lib/fixtures.sh"

echo "── codex-hooks.json registration ──"
# The matcher-to-hook contracts below hold for hooks/codex-hooks.json, the command hooks Codex runs.
# Claude Code runs the tool hooks in the mod (hooks/register.ts) and keeps in hooks/hooks.json only
# what the mod does not replace; tests/test-manifest-split.sh pins that split and the mod's coverage.
HOOKS_JSON="$HOOK_DIR/codex-hooks.json"

# Test 1: codex-hooks.json parses as valid JSON
if jq empty "$HOOKS_JSON" 2>/dev/null; then
  pass "codex-hooks.json is valid JSON"
else
  fail "codex-hooks.json is valid JSON"
fi
if jq empty "$HOOK_DIR/hooks.json" 2>/dev/null; then
  pass "hooks.json is valid JSON"
else
  fail "hooks.json is valid JSON"
fi

# VS Code invokes the command field but ignores Claude Code's separate args
# field. Every Node hook must therefore name its script directly in command.
PORTABLE=$(jq -r '[.hooks[][]?.hooks[]
  | select(.type == "command")
  | (.args == null and (.command | test("^node \\${CLAUDE_PLUGIN_ROOT}/hooks/.+\\.mjs$")))]
  | all' "$HOOKS_JSON")
if [[ "$PORTABLE" == "true" ]]; then
  pass "all Node hooks use portable command strings"
else
  fail "all Node hooks use portable command strings"
fi

# Test 2: Agent matcher registered to pre-task-hint.sh
# (subagent-dispatch tool was renamed Task -> Agent, 2026-06-13; matching the
# old name silently disabled this hook — see pre-task-hint.test.sh)
MATCH=$(jq -r '.hooks.PreToolUse[] | select(.matcher == "Agent") | .hooks[] | (.command + " " + ((.args // []) | join(" ")))' "$HOOKS_JSON")
if echo "$MATCH" | grep -q "pre-task-hint.mjs"; then
  pass "Agent matcher → pre-task-hint.sh"
else
  fail "Agent matcher → pre-task-hint.sh" "got: $MATCH"
fi

# Test 2b: Agent matcher also registered to explore-inject.mjs (foreign-project
# bootstrap injector — a second Agent hook alongside pre-task-hint.sh)
MATCH=$(jq -r '.hooks.PreToolUse[] | select(.matcher == "Agent") | .hooks[] | (.command + " " + ((.args // []) | join(" ")))' "$HOOKS_JSON")
if echo "$MATCH" | grep -q "explore-inject.mjs"; then
  pass "Agent matcher → explore-inject.mjs"
else
  fail "Agent matcher → explore-inject.mjs" "got: $MATCH"
fi

# Test 3: the tool name mcp__codescout__edit_code matches a PreToolUse matcher whose hook is pre-edit-guards.mjs
# (which runs the recon hint). The matcher is applied as Claude Code does, anchored, to the tool name.
MATCH=$(jq -r '.hooks.PreToolUse[] | select(.matcher as $m | "mcp__codescout__edit_code" | test("^(" + $m + ")$")) | .hooks[] | .command' "$HOOKS_JSON" 2>/dev/null)
if echo "$MATCH" | grep -q "pre-edit-guards.mjs"; then
  pass "mcp__codescout__edit_code matches the matcher of pre-edit-guards.mjs (recon hint)"
else
  fail "mcp__codescout__edit_code matches the matcher of pre-edit-guards.mjs (recon hint)" "got: $MATCH"
fi

# Test 3b: the write-time checks are registered through ONE entry, pre-edit-guards.mjs, on a matcher
# covering the NATIVE Edit/Write tools and every codescout tool (the principal stamp reads all of
# them). Asserted through jq on the matcher->hook mapping rather than `grep hooks.json`: a bare
# string grep passes on a file that merely MENTIONS the hook, including under a matcher that could
# never fire. The claim being made is about coverage, so coverage is what is tested -- assert on the
# thing, not on a proxy for it. The five checks keep no entry of their own: a second entry would
# start a second process and run the check twice. tests/test-edit-guards-merged.sh covers behavior.
MATCH=$(jq -r '.hooks.PreToolUse[] | select((.matcher | test("Edit")) and (.matcher | test("Write")) and (.matcher | test("mcp__codescout__"))) | .hooks[] | .command' "$HOOKS_JSON")
SEPARATE_EDIT=$(jq -r '[.hooks | to_entries[] | .value[] | .hooks[] | .command | select(test("worktree-write-guard|constitution-guard|pre-edit-dirty-check|principal-stamp|pre-edit-hint"))] | length' "$HOOKS_JSON")
if echo "$MATCH" | grep -q "pre-edit-guards.mjs" && [[ "$SEPARATE_EDIT" == "0" ]]; then
  pass "Edit|Write|mcp__codescout__.* matcher -> pre-edit-guards.mjs; the five checks have no entry of their own"
else
  fail "Edit|Write|mcp__codescout__.* matcher -> pre-edit-guards.mjs; the five checks have no entry of their own" "got: $MATCH; separate entries: $SEPARATE_EDIT"
fi

# Test 3c: the suspicious-zero hint is registered on PostToolUse/Bash. It has to
# be PostToolUse specifically -- the predicate reads the tool RESULT, which a
# PreToolUse hook structurally cannot see -- so the EVENT is asserted, not just
# the presence of the hook somewhere in the file.
MATCH=$(jq -r '.hooks.PostToolUse[] | select(.matcher == "Bash") | .hooks[] | .command' "$HOOKS_JSON")
if echo "$MATCH" | grep -q "suspicious-zero-hint.mjs"; then
  pass "PostToolUse/Bash matcher -> suspicious-zero-hint.mjs"
else
  fail "PostToolUse/Bash matcher -> suspicious-zero-hint.mjs" "got: $MATCH"
fi

# Test 3d: the cs-verified relocation hook is registered on PostToolUse with the
# codescout matcher. The EVENT is asserted: the hook reads the tool RESULT and
# rewrites it, which PreToolUse cannot do, and `mcp__codescout__.*` is already
# registered there for principal-stamp.mjs, so a bare "matcher exists" check
# would pass on the wrong event. The command must be the portable string with no
# `args` field, and `timeout` must be 5 (the hook runs after every codescout
# call; a hang must not cost a session the CLI's default timeout). The script
# must also exist and parse under node.
# cs-verified-relocate and cs-liveness run INSIDE cs-post-tool.mjs (one process after a codescout
# call, not two), so the entry is the dispatcher's. The matcher is applied as Claude Code does,
# anchored, to the tool name: it must cover every codescout tool (relocate), and the tool names of
# cs-liveness on any server, and nothing else. The hook object is compared whole (see above).
CSV_ENTRY=$(jq -c '[.hooks.PostToolUse[] | select(.hooks[].command | test("cs-post-tool"))]' "$HOOKS_JSON")
CSV_COUNT=$(echo "$CSV_ENTRY" | jq 'length')
CSV_ARGS=$(echo "$CSV_ENTRY" | jq -r '.[0].hooks[0] | has("args")')
CSV_EXACT=$(echo "$CSV_ENTRY" | jq -r '.[0].hooks == [{"type":"command","command":"node ${CLAUDE_PLUGIN_ROOT}/hooks/cs-post-tool.mjs","timeout":5}]')
CSV_MATCHER=$(echo "$CSV_ENTRY" | jq -r '.[0].matcher // ""')
matches() { jq -n -r --arg m "$CSV_MATCHER" --arg t "$1" '$t | test("^(" + $m + ")$")'; }
CSV_COVER=true
for t in mcp__codescout__symbols mcp__codescout__zzz_any_tool mcp__other__symbols mcp__other__librarian; do
  [[ "$(matches "$t")" == "true" ]] || CSV_COVER=false
done
for t in mcp__other__zzz_other_tool Bash Read; do
  [[ "$(matches "$t")" == "false" ]] || CSV_COVER=false
done
CSV_SEPARATE=$(jq -r '[.hooks | to_entries[] | .value[] | .hooks[] | .command | select(test("cs-verified-relocate|cs-liveness"))] | length' "$HOOKS_JSON")
CSV_PRE=$(jq -r '[.hooks.PreToolUse[]?.hooks[]? | select(.command | test("cs-post-tool"))] | length' "$HOOKS_JSON")
CSV_SCRIPT="$HOOK_DIR/cs-post-tool.mjs"
if [[ "$CSV_COUNT" == "1" && "$CSV_PRE" == "0" && "$CSV_SEPARATE" == "0" ]] \
   && [[ "$CSV_ARGS" == "false" && "$CSV_EXACT" == "true" && "$CSV_COVER" == "true" ]] \
   && [[ -f "$CSV_SCRIPT" ]] && node --check "$CSV_SCRIPT" 2>/dev/null; then
  pass "PostToolUse -> cs-post-tool.mjs once (portable, timeout 5, covers codescout tools and the liveness tool names, script parses); relocate and liveness have no entry of their own"
else
  fail "PostToolUse -> cs-post-tool.mjs once (portable, timeout 5, covers codescout tools and the liveness tool names, script parses); relocate and liveness have no entry of their own" \
    "count=$CSV_COUNT pre=$CSV_PRE separate=$CSV_SEPARATE has_args=$CSV_ARGS exact=$CSV_EXACT cover=$CSV_COVER matcher=$CSV_MATCHER"
fi

# Test 3e: the two Bash-only guards run INSIDE pre-tool-guard.mjs (one process per Bash call, not
# three). Asserted on the matcher->hook mapping: pre-tool-guard.mjs is registered on a matcher that
# covers Bash, and neither guard keeps a hook entry of its own (a second entry would spawn a second
# process and run the guard twice). tests/test-bash-guards-merged.sh covers the behavior.
GUARD_ON_BASH=$(jq -r '[.hooks.PreToolUse[] | select(.matcher | test("Bash")) | .hooks[] | .command | select(test("pre-tool-guard.mjs"))] | length' "$HOOKS_JSON")
SEPARATE=$(jq -r '[.hooks | to_entries[] | .value[] | .hooks[] | .command | select(test("git-worktree-guard|door-shell-guard"))] | length' "$HOOKS_JSON")
if [[ "$GUARD_ON_BASH" == "1" && "$SEPARATE" == "0" ]]; then
  pass "Bash matcher -> pre-tool-guard.mjs once; git-worktree-guard and door-shell-guard have no entry of their own"
else
  fail "Bash matcher -> pre-tool-guard.mjs once; git-worktree-guard and door-shell-guard have no entry of their own" \
    "pre-tool-guard on Bash: $GUARD_ON_BASH, separate guard entries: $SEPARATE"
fi

# Test 4: existing matchers preserved (the Codex file keeps every command hook of the former hooks.json)
for keep in "pre-tool-guard.mjs" "pre-edit-guards.mjs"; do
  if grep -q "$keep" "$HOOKS_JSON"; then
    pass "preserved: $keep"
  else
    fail "preserved: $keep"
  fi
done

print_summary "codex-hooks.json registration"
