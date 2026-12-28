#!/bin/bash
# tests/test-manifest-split.sh — the companion ships one manifest per harness:
#   - Codex reads .codex-plugin/plugin.json and the command hooks of hooks/codex-hooks.json;
#   - Claude Code reads hooks/hooks.json: its `modules` entry runs the tool hooks in the mod
#     (hooks/register.ts) and the file keeps only the hooks the mod does not replace.
# Design: docs/superpowers/specs/2026-11-28-tool-call-mods-design.md ("Packaging: one manifest per harness").
# Env overrides (for mutation proofs on a scratch copy): PLUGIN_DIR.
source "$(dirname "${BASH_SOURCE[0]}")/lib/fixtures.sh"

echo "── manifest split ──"
PLUGIN_DIR="${PLUGIN_DIR:-$(cd "$HOOK_DIR/.." && pwd)}"
CODEX_HOOKS="$PLUGIN_DIR/hooks/codex-hooks.json"
LIVE_HOOKS="$PLUGIN_DIR/hooks/hooks.json"
REGISTER="$PLUGIN_DIR/hooks/register.ts"
CLAUDE_MANIFEST="$PLUGIN_DIR/.claude-plugin/plugin.json"
CODEX_MANIFEST="$PLUGIN_DIR/.codex-plugin/plugin.json"
COVERAGE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib/hook-coverage.mjs"
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

for f in "$CODEX_HOOKS" "$LIVE_HOOKS" "$REGISTER" "$CLAUDE_MANIFEST" "$CODEX_MANIFEST"; do
  if [[ -f "$f" ]] && { [[ "$f" == *.ts ]] || jq empty "$f" 2>/dev/null; }; then
    pass "exists and parses: ${f#"$PLUGIN_DIR"/}"
  else
    fail "exists and parses: ${f#"$PLUGIN_DIR"/}"
  fi
done

# ---- codex-hooks.json: what Codex parses --------------------------------------------------------
# Codex's hooks file accepts the keys description and hooks only (a `modules` key fails the parse),
# and the handler types command, mcp_tool, prompt and agent. This file holds command hooks with the
# command folded into one string: Codex ignores a separate `args` array.
KEYS=$(jq -r 'keys | join(",")' "$CODEX_HOOKS" 2>/dev/null)
if [[ "$KEYS" == "description,hooks" ]]; then pass "codex-hooks.json has the keys description and hooks only"
else fail "codex-hooks.json has the keys description and hooks only" "got: $KEYS"; fi

BADH=$(jq -c '[.hooks[][]?.hooks[]? | select((.type != "command") or ((.command | type) != "string") or (has("args")))] | length' "$CODEX_HOOKS" 2>/dev/null)
if [[ "$BADH" == "0" ]]; then pass "codex-hooks.json holds only command handlers with a string command and no args"
else fail "codex-hooks.json holds only command handlers with a string command and no args" "offending handlers: $BADH"; fi

COUNT_CODEX=$(jq '[.hooks[][]?.hooks[]?] | length' "$CODEX_HOOKS" 2>/dev/null)
if [[ -n "$COUNT_CODEX" && "$COUNT_CODEX" -gt 0 ]]; then pass "codex-hooks.json holds $COUNT_CODEX command handlers"
else fail "codex-hooks.json holds command handlers" "count: $COUNT_CODEX"; fi

# ---- hooks.json: what Claude Code runs ----------------------------------------------------------
MODULES=$(jq -c '.modules // null' "$LIVE_HOOKS" 2>/dev/null)
if [[ "$MODULES" == '["./register.ts"]' ]]; then pass "hooks.json lists the mod: modules = [\"./register.ts\"]"
else fail "hooks.json lists the mod: modules = [\"./register.ts\"]" "got: $MODULES"; fi

TOOLCMDS=$(jq -r '[(.hooks.PreToolUse // [])[], (.hooks.PostToolUse // [])[] | .hooks[] | .command | sub("^.*/"; "")] | sort | join(",")' "$LIVE_HOOKS" 2>/dev/null)
if [[ "$TOOLCMDS" == "wake-on-job-end.mjs" ]]; then pass "hooks.json keeps no tool-event command hook but wake-on-job-end"
else fail "hooks.json keeps no tool-event command hook but wake-on-job-end" "got: $TOOLCMDS"; fi

WAKE=$(jq -c '[.hooks.PostToolUse[]? | select(.matcher == "mcp__codescout__run_command") | .hooks[] | select(.command | test("wake-on-job-end"))] | map(.asyncRewake) ' "$LIVE_HOOKS" 2>/dev/null)
if [[ "$WAKE" == "[true]" ]]; then pass "wake-on-job-end stays a command hook on mcp__codescout__run_command with asyncRewake"
else fail "wake-on-job-end stays a command hook on mcp__codescout__run_command with asyncRewake" "got: $WAKE"; fi

# Without a text of its own Claude Code calls each wake "Stop hook blocking error from command …", also for a job that exited 0.
WAKE_TEXT=$(jq -c '[.hooks.PostToolUse[]?.hooks[]? | select(.asyncRewake) | [.rewakeMessage, .rewakeSummary]]' "$LIVE_HOOKS" 2>/dev/null)
if [[ "$WAKE_TEXT" == '[["A background job reports:","Background job"]]' ]]; then pass "the wake of a job names a job, not a blocking error"
else fail "the wake of a job names a job, not a blocking error" "got: $WAKE_TEXT"; fi

# The same for the notices of session-bridge: every wake hook of the plugin, whatever the event, names its own text.
BRIDGE_TEXT=$(jq -c '[.hooks | to_entries[] | .key as $e | .value[].hooks[] | select(.asyncRewake) | [$e, .rewakeMessage, .rewakeSummary]]' "$REPO_ROOT/session-bridge/hooks/hooks.json" 2>/dev/null)
if [[ "$BRIDGE_TEXT" == '[["SessionStart","session-bridge delivers:","session-bridge notice"],["Stop","session-bridge delivers:","session-bridge notice"]]' ]]; then pass "the wake of a notice names session-bridge, not a blocking error"
else fail "the wake of a notice names session-bridge, not a blocking error" "got: $BRIDGE_TEXT"; fi

# The Stop hook can hold for 1,780 seconds while a Copilot job is pending.
STOP_TIMEOUTS=$(jq -c '[.hooks.Stop[]?.hooks[]? | select(.command | endswith("/wake-vs-agent-stop.mjs")) | .timeout]' "$LIVE_HOOKS")
if [[ "$STOP_TIMEOUTS" == '[1800]' ]]; then pass "hooks.json gives wake-vs-agent-stop 1800 seconds"
else fail "hooks.json gives wake-vs-agent-stop 1800 seconds" "got: $STOP_TIMEOUTS"; fi

# Codex ignores asyncRewake, so wake-on-job-end can wake nobody there and the other two wake hooks have no map to
# read; and Codex has no EnterWorktree. Each of the four would only cost a process or an approval.
IDLE=$(jq -r '[.hooks[][].hooks[].command | sub("^.*/"; "") | select(test("^(wake-|worktree-activate)"))] | join(",")' "$CODEX_HOOKS" 2>&1)
if [[ -z "$IDLE" ]]; then pass "codex-hooks.json registers no hook that can do nothing in Codex"
else fail "codex-hooks.json registers no hook that can do nothing in Codex" "got: $IDLE"; fi

# Every command entry of the live file but the wake hooks is also in the Codex file with the same event, matcher and command.
TRIPLES='[.hooks | to_entries[] | .key as $e | .value[] | (.matcher // "") as $m | .hooks[] | {e: $e, m: $m, c: .command}]'
MISSING=$(jq -n -r --slurpfile live "$LIVE_HOOKS" --slurpfile codex "$CODEX_HOOKS" "
  (\$live[0] | $TRIPLES) as \$l | (\$codex[0] | $TRIPLES) as \$c
  | [\$l[] | select(.c | test(\"/wake-\") | not) | select(. as \$x | \$c | index(\$x) | not) | \"\(.e) [\(.m)] \(.c)\"] | .[]" 2>&1)
if [[ -z "$MISSING" ]]; then pass "every command entry of hooks.json but the wake hooks appears in codex-hooks.json (same event, matcher, command)"
else fail "every command entry of hooks.json but the wake hooks appears in codex-hooks.json" "$MISSING"; fi

# ---- every tool hook of the Codex file is covered by the mod ---------------------------------
UNCOVERED=$(node "$COVERAGE" "$CODEX_HOOKS" "$REGISTER" 2>&1)
if [[ -z "$UNCOVERED" ]]; then pass "every PreToolUse/PostToolUse tool of codex-hooks.json is matched by the group of register.ts that runs it"
else fail "every PreToolUse/PostToolUse tool of codex-hooks.json is matched by the group of register.ts that runs it" "$UNCOVERED"; fi

# The coverage check must be able to fail: it runs mutations of register.ts (a tool dropped from a guard
# group, a whole group deleted, the post group broken), a tool no group names, a script missing from
# its table, a group bound to another script and a redirect group, each of which must be reported.
SELF=$(node "$COVERAGE" --self-test "$CODEX_HOOKS" "$REGISTER" 2>&1); SRC_RC=$?
if [[ $SRC_RC -eq 0 ]]; then pass "the coverage check reports every mutation and probe, and passes the real register.ts"
else fail "the coverage check reports every mutation and probe, and passes the real register.ts" "$SELF"; fi

# ---- the Codex manifest -----------------------------------------------------------------------
CV=$(jq -r '.version' "$CLAUDE_MANIFEST" 2>/dev/null); XV=$(jq -r '.version' "$CODEX_MANIFEST" 2>/dev/null)
if [[ -n "$CV" && "$CV" == "$XV" ]]; then pass "Codex manifest version equals the Claude one ($CV)"
else fail "Codex manifest version equals the Claude one" "claude=$CV codex=$XV"; fi

for k in name description; do
  if [[ "$(jq -r --arg k "$k" '.[$k]' "$CLAUDE_MANIFEST")" == "$(jq -r --arg k "$k" '.[$k]' "$CODEX_MANIFEST")" ]]; then pass "Codex manifest $k equals the Claude one"
  else fail "Codex manifest $k equals the Claude one"; fi
done

HP=$(jq -r '.hooks // empty' "$CODEX_MANIFEST" 2>/dev/null)
if [[ "$HP" == "./hooks/codex-hooks.json" && -f "$PLUGIN_DIR/$HP" ]]; then pass "Codex manifest hooks path exists: $HP"
else fail "Codex manifest hooks path exists" "hooks=$HP"; fi

# ---- scripts/check-versions.sh: a Codex manifest that lags the Claude one is a mismatch ----------
SB="$(mktemp -d)"
mkplug() {  # <root> <claude version> <codex version or ->
  mkdir -p "$1/scripts" "$1/p/.claude-plugin"
  cp "$REPO_ROOT/scripts/check-versions.sh" "$1/scripts/"
  printf '{"name":"p","version":"%s"}\n' "$2" > "$1/p/.claude-plugin/plugin.json"
  if [[ "$3" != "-" ]]; then mkdir -p "$1/p/.codex-plugin"; printf '{"name":"p","version":"%s"}\n' "$3" > "$1/p/.codex-plugin/plugin.json"; fi
}
mkplug "$SB/lag" 1.2.3 1.2.2
OUT=$(bash "$SB/lag/scripts/check-versions.sh" 2>&1); RC=$?
if [[ $RC -ne 0 ]] && grep -q "MISMATCH: p .codex-plugin/plugin.json=1.2.2, .claude-plugin/plugin.json=1.2.3" <<<"$OUT"; then pass "check-versions: a lagging .codex-plugin version is a MISMATCH"
else fail "check-versions: a lagging .codex-plugin version is a MISMATCH" "rc=$RC out=$OUT"; fi
mkplug "$SB/eq" 1.2.3 1.2.3
OUT=$(bash "$SB/eq/scripts/check-versions.sh" 2>&1); RC=$?
if [[ $RC -eq 0 ]] && grep -q "OK: p .codex-plugin/plugin.json 1.2.3" <<<"$OUT"; then pass "check-versions: an equal .codex-plugin version passes"
else fail "check-versions: an equal .codex-plugin version passes" "rc=$RC out=$OUT"; fi
mkplug "$SB/none" 1.2.3 -
OUT=$(bash "$SB/none/scripts/check-versions.sh" 2>&1); RC=$?
if [[ $RC -eq 0 ]] && ! grep -q "codex-plugin" <<<"$OUT"; then pass "check-versions: a plugin without .codex-plugin is not checked for one"
else fail "check-versions: a plugin without .codex-plugin is not checked for one" "rc=$RC out=$OUT"; fi
rm -rf "$SB"
# The live repository passes.
if bash "$REPO_ROOT/scripts/check-versions.sh" >/dev/null 2>&1; then pass "scripts/check-versions.sh passes on the repository"
else fail "scripts/check-versions.sh passes on the repository"; fi

print_summary "manifest split"
