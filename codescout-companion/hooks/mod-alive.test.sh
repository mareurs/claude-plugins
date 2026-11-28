#!/usr/bin/env bash
# Test for the mod-not-loaded warning, folded into wake-missed-jobs.mjs (UserPromptSubmit).
#
# Contract: the companion's Claude Code mod writes <CLAUDE_PLUGIN_DATA>/mod-alive/<session_id> at
# session.start and on every prompt.submit. At UserPromptSubmit the hook warns once per session when
# that marker is missing, but only under Claude Code (CLAUDE_CODE_SESSION_ID equals the input's
# session_id): Codex has no mod and never warns. Fail-open: exit 0, nothing on stdout, on any error.
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/wake-missed-jobs.mjs"
PASS=0; FAIL=0
pass() { echo "PASS: $1"; PASS=$((PASS+1)); }
fail() { echo "FAIL: $1 -- $2"; FAIL=$((FAIL+1)); }

TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
export XDG_STATE_HOME="$TMP/state"
export CLAUDE_PLUGIN_DATA="$TMP/data"
SID="sess-1234"
LINE='codescout-companion: the tool guards are off in this session: its Claude Code mod did not load (an old Claude Code, mods not turned on, or a policy that skips plugin mods).'

# run_hook EVENT SESSION HOSTSID -> sets OUT, CODE. HOSTSID empty = CLAUDE_CODE_SESSION_ID unset.
run_hook() {
  local ev="$1" sid="$2" host="$3"
  local json
  json=$(node -e 'process.stdout.write(JSON.stringify({hook_event_name:process.argv[1],session_id:process.argv[2],cwd:process.cwd()}))' "$ev" "$sid")
  if [ -n "$host" ]; then
    OUT=$(printf '%s' "$json" | CLAUDE_CODE_SESSION_ID="$host" node "$HOOK" 2>/dev/null)
  else
    OUT=$(printf '%s' "$json" | env -u CLAUDE_CODE_SESSION_ID node "$HOOK" 2>/dev/null)
  fi
  CODE=$?
}
field() { printf '%s' "$OUT" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const j=JSON.parse(s);const p=process.argv[1].split(".");let v=j;for(const k of p)v=v[k];process.stdout.write(String(v))}catch{}})' "$1"; }

# 1. no marker: the line, once; the second run is silent
run_hook UserPromptSubmit "$SID" "$SID"
if [ "$CODE" = 0 ] && [ "$(field hookSpecificOutput.additionalContext)" = "$LINE" ] \
   && [ "$(field systemMessage)" = "$LINE" ] && [ "$(field hookSpecificOutput.hookEventName)" = UserPromptSubmit ]; then
  pass "no marker: additionalContext and systemMessage carry the line"
else fail "no marker: the line" "code=$CODE out=$OUT"; fi
run_hook UserPromptSubmit "$SID" "$SID"
if [ "$CODE" = 0 ] && [ -z "$OUT" ]; then pass "no marker, second run: nothing (once per session)"
else fail "second run" "code=$CODE out=$OUT"; fi

# a different session is warned on its own
run_hook UserPromptSubmit "other-sess" "other-sess"
if [ "$(field systemMessage)" = "$LINE" ]; then pass "another session is warned once on its own"
else fail "another session" "out=$OUT"; fi

# 2. marker present: nothing
mkdir -p "$CLAUDE_PLUGIN_DATA/mod-alive"; : >"$CLAUDE_PLUGIN_DATA/mod-alive/alive-sess"
run_hook UserPromptSubmit alive-sess alive-sess
if [ "$CODE" = 0 ] && [ -z "$OUT" ]; then pass "marker present: nothing"
else fail "marker present" "code=$CODE out=$OUT"; fi

# 3. outside Claude Code (Codex): nothing even without a marker
run_hook UserPromptSubmit codex-sess ""
if [ "$CODE" = 0 ] && [ -z "$OUT" ]; then pass "CLAUDE_CODE_SESSION_ID unset (Codex): nothing"
else fail "Codex, env unset" "code=$CODE out=$OUT"; fi
run_hook UserPromptSubmit codex-sess "a-different-id"
if [ "$CODE" = 0 ] && [ -z "$OUT" ]; then pass "CLAUDE_CODE_SESSION_ID differs from the input: nothing"
else fail "Codex, env differs" "code=$CODE out=$OUT"; fi

# only at UserPromptSubmit: at SessionStart the mod may not have written its marker yet
run_hook SessionStart sstart sstart
if [ "$CODE" = 0 ] && [ -z "$OUT" ]; then pass "SessionStart: nothing"
else fail "SessionStart" "code=$CODE out=$OUT"; fi

# fail open: no data folder, an unsafe session id
unset CLAUDE_PLUGIN_DATA
run_hook UserPromptSubmit nodata nodata
if [ "$CODE" = 0 ] && [ -z "$OUT" ]; then pass "no CLAUDE_PLUGIN_DATA: nothing, exit 0"
else fail "no data folder" "code=$CODE out=$OUT"; fi
export CLAUDE_PLUGIN_DATA="$TMP/data"
run_hook UserPromptSubmit "../escape" "../escape"
if [ "$CODE" = 0 ] && [ -z "$OUT" ] && [ ! -e "$TMP/escape.warned" ]; then pass "unsafe session id: nothing, nothing written"
else fail "unsafe session id" "code=$CODE out=$OUT"; fi

echo "---"
echo "Total: $((PASS+FAIL)). Pass: $PASS. Fail: $FAIL."
[ "$FAIL" = 0 ]
