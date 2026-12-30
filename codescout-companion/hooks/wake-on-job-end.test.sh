#!/usr/bin/env bash
# Test for wake-on-job-end.mjs: the asyncRewake hook that wakes the session
# when a codescout background job (run_command run_in_background) ends.
#
# Contract under test: exit 2 + stderr message = deliberate wake-up; exit 0 =
# nothing to say (fail-open). No jq and no python3 here: JSON is built and read
# with node, so the suite runs on every CI platform.
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/wake-on-job-end.mjs"
PASS=0; FAIL=0
pass() { echo "PASS: $1"; PASS=$((PASS+1)); }
fail() { echo "FAIL: $1 -- $2"; FAIL=$((FAIL+1)); }

TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
export CODESCOUT_WAKE_DEADLINE_SECS=3
PATIENT=60 # for a watcher that must see the end that the test writes: a loaded machine writes it late
export CODESCOUT_WAKE_POLL_MS=100
# The map file lives under the state home: keep it inside the test directory.
export XDG_STATE_HOME="$TMP/state"
MAP="$XDG_STATE_HOME/codescout-companion/wake/map-sess-1-@bg_00000001"

# The hook does nothing below Codex. This row makes the test process a Claude Code session, whatever started it.
export CLAUDE_CONFIG_DIR="$TMP/claude"
mkdir -p "$CLAUDE_CONFIG_DIR/sessions"; echo '{}' >"$CLAUDE_CONFIG_DIR/sessions/$$.json"

# A pid that is certainly dead: a child that has been reaped.
true & DEAD=$!; wait "$DEAD" 2>/dev/null

# mkrec FILE STATE SERVER_PID JOB_PID  -> atomic-ish record write
mkrec() {
  node -e '
    const fs = require("fs");
    const [f, state, sp, jp] = process.argv.slice(1); // argv[5]: optional JS patch of rec
    const fin = state === "running" ? null : "2026-10-29T10:00:05Z";
    const rec = { schema: 1, handle: "@bg_00000001", command: "sleep 1",
      server_pid: Number(sp), job_pid: jp === "null" ? null : Number(jp),
      state, exit_code: state === "exited" ? 0 : null,
      error: state === "failed" ? "spawn boom" : null,
      started_at: "2026-10-29T10:00:00Z", finished_at: fin };
    if (process.argv[5]) new Function("rec", process.argv[5])(rec); // optional patch
    fs.writeFileSync(f + ".tmp", JSON.stringify(rec));
    fs.renameSync(f + ".tmp", f);
  ' "$@"
}

# mkinput KIND RECORD -> hook input JSON on stdout: the recording of a job start, with the handle and the record of this test
RECORDED="$SCRIPT_DIR/../../tests/fixtures/claude-code-payloads/mcp-job-start.json"
mkinput() {
  node -e '
    const [kind, rec, recorded] = process.argv.slice(1);
    const input = JSON.parse(require("fs").readFileSync(recorded, "utf8"));
    const inner = {
      spawn:   { output_id: "@bg_00000001", record: rec },
      read:    { output_id: "@bg_00000001", record: rec, exit_code: 0 },
      pending: { pending_ack: "@ack_x" },
    }[kind === "ack" || kind === "agent" ? "spawn" : kind === "readbg" ? "read" : kind];
    const cmd = kind === "ack" ? "@ack_x" : kind === "readbg" ? "tail -50 @bg_00000001" : "sleep 1";
    const [first, ...rest] = input.tool_response;
    const { output_id, record, ...said } = JSON.parse(first.text);
    input.tool_input = { command: cmd };
    input.tool_response = [{ ...first, text: JSON.stringify({ ...said, ...inner }) }, ...rest];
    if (process.env.TEST_NO_SID) delete input.session_id; else input.session_id = "sess-1";
    if (kind === "agent") input.agent_id = "agent-123";
    process.stdout.write(JSON.stringify(input));
  ' "$1" "$2" "$RECORDED"
}

# run_hook NAME INPUT [env assignments...] -> sets CODE and ERR
run_hook() {
  local name="$1" input="$2"; shift 2
  printf '%s' "$input" | env "$@" node "$HOOK" >"$TMP/$name.out" 2>"$TMP/$name.err"
  CODE=$?
  ERR=$(cat "$TMP/$name.err")
}

expect() { # NAME WANT_CODE SUBSTR(or "" = must be empty stderr)
  local name="$1" want="$2" sub="$3"
  if [ "$CODE" != "$want" ]; then fail "$name" "exit $CODE, want $want; stderr: $ERR"; return; fi
  if [ -z "$sub" ]; then
    [ -z "$ERR" ] && pass "$name" || fail "$name" "stderr not empty: $ERR"
  else
    case "$ERR" in *"$sub"*) pass "$name" ;; *) fail "$name" "stderr lacks '$sub': $ERR" ;; esac
  fi
}

PD="CLAUDE_PROJECT_DIR=$TMP"

# armed RECORD PID: wait until the watcher PID holds the marker of RECORD, or is gone; a loaded machine starts it late.
armed() { for _ in $(seq 1 600); do [ "$(cat "$1.watch" 2>/dev/null)" = "$2" ] && return; kill -0 "$2" 2>/dev/null || return; sleep 0.1; done; }
# after_arming RECORD: end 0.5 s after some watcher armed on RECORD.
after_arming() { for _ in $(seq 1 300); do [ -s "$1.watch" ] && break; sleep 0.1; done; sleep 0.5; }

# 1. spawn arms, record exited 0
R="$TMP/r1.json"; mkrec "$R" exited "$$" null
run_hook c1 "$(mkinput spawn "$R")" "$PD"
expect "spawn arms, record exited 0" 2 "ended: exited 0"

# 2. record failed
R="$TMP/r2.json"; mkrec "$R" failed "$$" null
run_hook c2 "$(mkinput spawn "$R")" "$PD"
expect "record failed" 2 "failed: spawn boom"

# 3. read response (has exit_code) does not arm
R="$TMP/r3.json"; mkrec "$R" exited "$$" null
run_hook c3 "$(mkinput read "$R")" "$PD"
expect "read response (has exit_code) does not arm" 0 ""

# 4. acked replay arms
R="$TMP/r4.json"; mkrec "$R" exited "$$" null
run_hook c4 "$(mkinput ack "$R")" "$PD"
expect "acked replay arms" 2 "ended:"

# 5. pending ack does not arm
R="$TMP/r5.json"; mkrec "$R" exited "$$" null
run_hook c5 "$(mkinput pending "$R")" "$PD"
expect "pending ack does not arm" 0 ""

# 6. agent_id present does not arm
R="$TMP/r6.json"; mkrec "$R" exited "$$" null
run_hook c6 "$(mkinput agent "$R")" "$PD"
expect "agent_id present does not arm" 0 ""

# 7. no CLAUDE_PROJECT_DIR does not arm
R="$TMP/r7.json"; mkrec "$R" exited "$$" null
run_hook c7 "$(mkinput spawn "$R")" "-u" "CLAUDE_PROJECT_DIR"
expect "no CLAUDE_PROJECT_DIR does not arm" 0 ""

# 8. record vanishes after the watcher has armed
R="$TMP/r8.json"; mkrec "$R" running "$$" null
( after_arming "$R"; rm -f "$R" ) &
run_hook c8 "$(mkinput spawn "$R")" "$PD" CODESCOUT_WAKE_DEADLINE_SECS="$PATIENT"
wait
expect "record vanishes" 2 "vanished"

# 9. two watchers race on one record: exactly one wakes (exit 2)
R="$TMP/r9.json"; mkrec "$R" running "$$" null
INP="$(mkinput spawn "$R")"
printf '%s' "$INP" | env "$PD" CODESCOUT_WAKE_DEADLINE_SECS="$PATIENT" node "$HOOK" >"$TMP/c9a.out" 2>"$TMP/c9a.err" & PA=$!
printf '%s' "$INP" | env "$PD" CODESCOUT_WAKE_DEADLINE_SECS="$PATIENT" node "$HOOK" >"$TMP/c9b.out" 2>"$TMP/c9b.err" & PB=$!
sleep 0.6; mkrec "$R" exited "$$" null
wait "$PA"; CA=$?; wait "$PB"; CB=$?
if { [ "$CA" = 2 ] && [ "$CB" = 0 ]; } || { [ "$CA" = 0 ] && [ "$CB" = 2 ]; }; then
  pass "two watchers race: exactly one exits 2 ($CA,$CB)"
else
  fail "two watchers race" "exit codes $CA,$CB, want one 2 and one 0"
fi

# 10. heartbeat: record stays running, live server_pid, deadline passes
R="$TMP/r10.json"; mkrec "$R" running "$$" null
START=$SECONDS
run_hook c10 "$(mkinput spawn "$R")" "$PD"
ELAPSED=$((SECONDS-START))
expect "heartbeat" 2 "still running"
[ "$ELAPSED" -le 5 ] && pass "heartbeat within 5 s (${ELAPSED}s)" || fail "heartbeat timing" "took ${ELAPSED}s"
[ ! -e "$R.watch" ] && pass "heartbeat removes <record>.watch" || fail "heartbeat watch file" "$R.watch still exists"

# 11. server dead, job alive
R="$TMP/r11.json"
after_arming "$R" & JOB=$!
mkrec "$R" running "$DEAD" "$JOB"
START=$SECONDS
run_hook c11 "$(mkinput spawn "$R")" "$PD" CODESCOUT_WAKE_DEADLINE_SECS="$PATIENT"
ELAPSED=$((SECONDS-START))
# The hook must have WAITED for the job: it returns only after the job pid died.
if kill -0 "$JOB" 2>/dev/null; then fail "server dead, job alive: waits for the job" "job still alive when hook returned"; else pass "server dead, job alive: waits for the job (job dead on return)"; fi
wait "$JOB" 2>/dev/null
expect "server dead, job alive: no longer valid" 2 "no longer valid"
case "$ERR" in *"has also ended"*) pass "server dead, job alive: has also ended" ;; *) fail "server dead, job alive" "no 'has also ended': $ERR" ;; esac

# 11b. server dead, job outlives the deadline: still running as pid N
R="$TMP/r11b.json"
sleep 10 & JOB=$!
mkrec "$R" running "$DEAD" "$JOB"
run_hook c11b "$(mkinput spawn "$R")" "$PD"
kill "$JOB" 2>/dev/null; wait "$JOB" 2>/dev/null
expect "server dead, job still running at deadline" 2 "still running as pid $JOB"
case "$ERR" in *"no longer valid"*) pass "server dead, job running: no longer valid" ;; *) fail "server dead, job running" "no 'no longer valid': $ERR" ;; esac
case "$ERR" in *"tail -50"*) fail "server dead, job running" "stderr offers tail -50: $ERR" ;; *) pass "server dead, job running: no tail -50" ;; esac

# 12. server dead, job dead
R="$TMP/r12.json"; mkrec "$R" running "$DEAD" "$DEAD"
run_hook c12 "$(mkinput spawn "$R")" "$PD"
expect "server dead, job dead" 2 "state is unknown"
case "$ERR" in *"tail -50"*) fail "server dead, job dead" "stderr offers tail -50: $ERR" ;; *) pass "server dead, job dead: no tail -50" ;; esac

# 12a. VS Code/Copilot receives a string tool_response and arms a map, but it does not
# block PostToolUse. AgentStop/Stop is the continuation channel.
R="$TMP/r-vscode.json"; mkrec "$R" running "$$" null
VSINP=$(node -e '
  const inner={output_id:"@bg_00000001",record:process.argv[1]};
  const response=JSON.stringify(inner)+"\\n\\n<!-- auto-injected get_guide(\\\"progressive-disclosure\\\") -->\\n## Output budgets";
  process.stdout.write(JSON.stringify({
    hook_event_name:"PostToolUse",
    tool_name:"mcp_rmcp_run_command",
    tool_use_id:"vscode-call-1",
    session_id:"sess-vscode",
    cwd:"/home/marius/work/claude/codescout",
    tool_input:{command:"sleep 1"},
    tool_response:response
  }));
' "$R")
run_hook c-vscode "$VSINP" -u CLAUDE_PROJECT_DIR -u CLAUDE_CONFIG_DIR -u CODESCOUT_WAKE_ENVIRONMENT_ID "XDG_STATE_HOME=$TMP/vscode-state"
expect "VS Code PostToolUse maps only" 0 ""
VMAP="$TMP/vscode-state/codescout-companion/wake/map-sess-vscode-@bg_00000001"
[ "$(cat "$VMAP" 2>/dev/null)" = "$R" ] && pass "VS Code map: record path stored" || fail "VS Code map" "missing or wrong $VMAP"
[ ! -e "$R.watch" ] && pass "VS Code PostToolUse: no in-band watcher" || fail "VS Code PostToolUse watcher" "$R.watch exists"

# mkmap RECORD -> write the session-to-record map the way a spawn would
mkmap() { mkdir -p "$(dirname "$MAP")"; printf '%s' "$1" >"$MAP"; }

# 13. spawn writes the map (and a spawn without session_id writes none)
rm -rf "$XDG_STATE_HOME"
R="$TMP/r13.json"; mkrec "$R" exited "$$" null
run_hook c13 "$(mkinput spawn "$R")" "$PD"
expect "spawn writes the map: still wakes" 2 "ended:"
if [ -f "$MAP" ] && [ "$(cat "$MAP")" = "$R" ]; then pass "spawn writes the map"; else fail "spawn writes the map" "missing or wrong content at $MAP"; fi
rm -rf "$XDG_STATE_HOME"
R="$TMP/r13b.json"; mkrec "$R" exited "$$" null
run_hook c13b "$(TEST_NO_SID=1 mkinput spawn "$R")" "$PD"
expect "spawn without session_id still wakes" 2 "ended:"
[ -z "$(find "$XDG_STATE_HOME" -type f 2>/dev/null)" ] && pass "spawn without session_id writes no map" || fail "no session_id" "a map file was written"

# 14. read of a running job after a heartbeat re-arms
R="$TMP/r14.json"; mkrec "$R" running "$$" null; mkmap "$R"; rm -f "$R.watch" "$R.delivered"
printf '%s' "$(mkinput readbg "$R")" | env "$PD" CODESCOUT_WAKE_DEADLINE_SECS="$PATIENT" node "$HOOK" >"$TMP/c14.out" 2>"$TMP/c14.err" & PW=$!
armed "$R" "$PW"; sleep 0.3
if kill -0 "$PW" 2>/dev/null; then pass "re-arm: hook stays alive on a running job"; else fail "re-arm: hook stays alive" "hook already exited"; fi
[ "$(cat "$R.watch" 2>/dev/null)" = "$PW" ] && pass "watch marker holds the watcher's pid" || fail "watch marker" "want $PW, got '$(cat "$R.watch" 2>/dev/null)'"
mkrec "$R" exited "$$" null
wait "$PW"; CODE=$?; ERR=$(cat "$TMP/c14.err")
expect "read of a running job after heartbeat re-arms" 2 "ended: exited 0"
[ ! -e "$R.watch" ] && pass "owner removes its watch marker" || fail "owner removes marker" "$R.watch still exists"

# 15. read of a finished job does not arm (final wake-up already delivered)
R="$TMP/r15.json"; mkrec "$R" exited "$$" null; mkmap "$R"; printf '%s' "$$" >"$R.delivered"; rm -f "$R.watch"
START=$SECONDS
run_hook c15 "$(mkinput readbg "$R")" "$PD"
expect "read of a finished job does not arm" 0 ""
[ $((SECONDS-START)) -le 2 ] && pass "finished job: no wait" || fail "finished job: no wait" "took $((SECONDS-START))s"

# 15a. an exited record with NO .delivered: the state check alone must stop the re-arm
# (without it the hook would arm, find 'exited', claim the delivery and exit 2)
R="$TMP/r15a.json"; mkrec "$R" exited "$$" null; mkmap "$R"; rm -f "$R.watch" "$R.delivered"
START=$SECONDS
run_hook c15a "$(mkinput readbg "$R")" "$PD"
expect "exited record without .delivered does not arm" 0 ""
[ $((SECONDS-START)) -le 2 ] && pass "exited, undelivered: no wait" || fail "exited, undelivered: no wait" "took $((SECONDS-START))s"

# 15b. final wake-up delivered for a dead server: the record stays 'running' for good
R="$TMP/r15b.json"; sleep 10 & JOB=$!
mkrec "$R" running "$DEAD" "$JOB"; mkmap "$R"; printf '%s' "$$" >"$R.delivered"; rm -f "$R.watch"
START=$SECONDS
run_hook c15b "$(mkinput readbg "$R")" "$PD"
ELAPSED=$((SECONDS-START))
kill "$JOB" 2>/dev/null; wait "$JOB" 2>/dev/null
expect "delivered job of a dead server does not arm" 0 ""
[ "$ELAPSED" -le 2 ] && pass "dead server, delivered: no wait (${ELAPSED}s)" || fail "dead server, delivered: no wait" "took ${ELAPSED}s"
[ ! -e "$R.watch" ] && pass "dead server, delivered: no watch marker" || fail "dead server, delivered" "$R.watch exists"
# 16. read while a watcher is alive does not arm
R="$TMP/r16.json"; mkrec "$R" running "$$" null; mkmap "$R"; printf '%s' "$$" >"$R.watch"
START=$SECONDS
run_hook c16 "$(mkinput readbg "$R")" "$PD"
expect "read while a watcher is alive does not arm" 0 ""
[ $((SECONDS-START)) -le 2 ] && pass "live watcher: no wait" || fail "live watcher: no wait" "took $((SECONDS-START))s"
[ "$(cat "$R.watch" 2>/dev/null)" = "$$" ] && pass "live watcher's marker untouched" || fail "live watcher's marker" "changed or gone"

# 17. read with no map does not arm
rm -rf "$XDG_STATE_HOME"
R="$TMP/r17.json"; mkrec "$R" running "$$" null; rm -f "$R.watch"
START=$SECONDS
run_hook c17 "$(mkinput readbg "$R")" "$PD"
expect "read with no map does not arm" 0 ""
[ $((SECONDS-START)) -le 2 ] && pass "no map: no wait" || fail "no map: no wait" "took $((SECONDS-START))s"

# 18. a dead pid in the watch marker does not block a re-arm
R="$TMP/r18.json"; mkrec "$R" exited "$$" null; mkmap "$R"
mkrec "$R" running "$$" null; printf '%s' "$DEAD" >"$R.watch"; rm -f "$R.delivered"
printf '%s' "$(mkinput readbg "$R")" | env "$PD" CODESCOUT_WAKE_DEADLINE_SECS="$PATIENT" node "$HOOK" >"$TMP/c18.out" 2>"$TMP/c18.err" & PW=$!
armed "$R" "$PW"; mkrec "$R" exited "$$" null
wait "$PW"; CODE=$?; ERR=$(cat "$TMP/c18.err")
expect "stale watch marker (dead pid) re-arms" 2 "ended: exited 0"

# 19. a watcher that does not own the marker leaves it alone on exit
R="$TMP/r19.json"; mkrec "$R" running "$$" null; rm -f "$R.watch" "$R.delivered"
printf '%s' "$(mkinput spawn "$R")" | env "$PD" CODESCOUT_WAKE_DEADLINE_SECS="$PATIENT" node "$HOOK" >"$TMP/c19.out" 2>"$TMP/c19.err" & PW=$!
armed "$R" "$PW"
[ "$(cat "$R.watch" 2>/dev/null)" = "$PW" ] && pass "spawn: watch marker holds the watcher's pid" || fail "spawn watch marker" "want $PW, got '$(cat "$R.watch" 2>/dev/null)'"
printf '%s' "$$" >"$R.watch"   # another (live) watcher takes the marker
mkrec "$R" exited "$$" null
wait "$PW"; CODE=$?; ERR=$(cat "$TMP/c19.err")
expect "non-owner watcher still wakes" 2 "ended: exited 0"
[ "$(cat "$R.watch" 2>/dev/null)" = "$$" ] && pass "non-owner exit leaves the marker" || fail "non-owner exit" "marker removed or changed"

# 20. a record of another schema, or without server_pid, is not guessed at:
# exit 0, silent, and no wait (the server's RECORD_SCHEMA contract)
nowait() { # NAME START
  [ $((SECONDS-$2)) -le 2 ] && pass "$1: no wait" || fail "$1: no wait" "took $((SECONDS-$2))s"
}
R="$TMP/r20a.json"; mkrec "$R" running "$DEAD" null 'rec.schema = 2'
START=$SECONDS; run_hook c20a "$(mkinput spawn "$R")" "$PD"
expect "spawn: schema 2 record exits 0 silently" 0 ""; nowait "spawn schema 2" "$START"
R="$TMP/r20b.json"; mkrec "$R" running "$DEAD" null 'delete rec.server_pid'
START=$SECONDS; run_hook c20b "$(mkinput spawn "$R")" "$PD"
expect "spawn: record without server_pid exits 0 silently" 0 ""; nowait "spawn no server_pid" "$START"
R="$TMP/r20c.json"; mkrec "$R" running "$$" null 'rec.schema = 2'; mkmap "$R"; rm -f "$R.watch" "$R.delivered"
START=$SECONDS; run_hook c20c "$(mkinput readbg "$R")" "$PD"
expect "re-arm: schema 2 record exits 0 silently" 0 ""; nowait "re-arm schema 2" "$START"
R="$TMP/r20d.json"; mkrec "$R" running "$$" null 'delete rec.server_pid'; mkmap "$R"; rm -f "$R.watch" "$R.delivered"
START=$SECONDS; run_hook c20d "$(mkinput readbg "$R")" "$PD"
expect "re-arm: record without server_pid exits 0 silently" 0 ""; nowait "re-arm no server_pid" "$START"

# 20e. rearmTarget itself refuses such a record (end to end, watch's own check masks it)
R="$TMP/r20e.json"; mkrec "$R" running "$$" null 'rec.schema = 2'; mkmap "$R"; rm -f "$R.watch" "$R.delivered"
RT=$(node -e 'import(process.argv[1]).then(m => { const rt = m.rearmTarget(JSON.parse(process.argv[2])); console.log(rt === null ? "null" : "armed"); })' "file://$HOOK" "$(mkinput readbg "$R")" 2>&1)
[ "$RT" = "null" ] && pass "rearmTarget: schema 2 record is not a target" || fail "rearmTarget schema 2" "got '$RT'"
R="$TMP/r20f.json"; mkrec "$R" running "$$" null 'delete rec.server_pid'; mkmap "$R"; rm -f "$R.watch" "$R.delivered"
RT=$(node -e 'import(process.argv[1]).then(m => { const rt = m.rearmTarget(JSON.parse(process.argv[2])); console.log(rt === null ? "null" : "armed"); })' "file://$HOOK" "$(mkinput readbg "$R")" 2>&1)
[ "$RT" = "null" ] && pass "rearmTarget: record without server_pid is not a target" || fail "rearmTarget no server_pid" "got '$RT'"

# 21. an error while writing the wake-up must never exit 1 (fail-open). /dev/full
# makes every stderr write fail (ENOSPC). Proves: no exit 1 from a stderr write
# error. Does not prove an EPIPE specifically, nor a throw inside a timer.
if [ -w /dev/full ]; then
  R="$TMP/r21.json"; mkrec "$R" exited "$$" null
  printf '%s' "$(mkinput spawn "$R")" | env "$PD" node "$HOOK" >"$TMP/c21.out" 2>/dev/full; CODE=$?
  case "$CODE" in 0|2) pass "stderr write failure (/dev/full) exits $CODE, never 1" ;; *) fail "stderr write failure" "exit $CODE" ;; esac
  # a closed pipe: the reader is gone before the hook writes (EPIPE)
  R="$TMP/r21b.json"; mkrec "$R" exited "$$" null
  printf '%s' "$(mkinput spawn "$R")" | env "$PD" node "$HOOK" >"$TMP/c21b.out" 2> >(exec true); CODE=$?
  case "$CODE" in 0|2) pass "stderr to a closed pipe exits $CODE, never 1" ;; *) fail "stderr to a closed pipe" "exit $CODE" ;; esac
else
  pass "stderr write failure: skipped (no writable /dev/full)"
fi
# An error thrown inside a timer (not covered by main().catch). A preload makes
# the process throw 300 ms in, while the watcher is polling a running record.
R="$TMP/r21c.json"; mkrec "$R" running "$$" null
printf '%s' "$(mkinput spawn "$R")" | env "$PD" node --import 'data:text/javascript,setTimeout(()=>{throw new Error("boom")},300)' "$HOOK" >"$TMP/c21c.out" 2>"$TMP/c21c.err"; CODE=$?
ERR=$(cat "$TMP/c21c.err")
expect "uncaught exception in a timer exits 0, not 1" 0 ""

# 22. CODESCOUT_WAKE_DEADLINE_SECS: clamped to 7300; junk -> 7200
DL=$(node -e 'import(process.argv[1]).then(m => console.log([m.deadlineSecsOf("7300"), m.deadlineSecsOf("99999"), m.deadlineSecsOf("60"), m.deadlineSecsOf("abc"), m.deadlineSecsOf("-5"), m.deadlineSecsOf("0"), m.deadlineSecsOf(undefined)].join(",")))' "file://$HOOK" 2>&1)
[ "$DL" = "7300,7300,60,7200,7200,7200,7200" ] && pass "deadline: clamped to 7300, junk defaults to 7200" || fail "deadline parsing" "got '$DL'"

# 22b. Claude Code kills the watcher at the hook timeout, silently: it must be above the cap.
HT=$(node -e 'const h=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));console.log(h.hooks.PostToolUse.flatMap(e=>e.hooks).filter(x=>x.command.includes("wake-on-job-end")).map(x=>x.timeout).join(","))' "$SCRIPT_DIR/hooks.json" 2>&1)
[ "$HT" = "7500" ] && pass "hooks.json: the watcher's timeout is 7500 s, above the 7300 s cap" || fail "hooks.json watcher timeout" "got '$HT'"

# 22c. the default limit of watch() on a simulated clock: a job of 100 minutes gets its end wake
# from the first watcher; one of 125 minutes gets "still running" at 120, and a second watcher its end.
cat >"$TMP/clock.mjs" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs';
const [hook, record, minutes] = process.argv.slice(2);
const { watch } = await import(hook);
const start = Date.now();
let now = start;
Date.now = () => now;
globalThis.setTimeout = (fn, ms) => {
  now += ms;
  const rec = JSON.parse(readFileSync(record, 'utf8'));
  if (rec.state === 'running' && now - start >= minutes * 60000)
    writeFileSync(record, JSON.stringify({ ...rec, state: 'exited', exit_code: 0, finished_at: new Date(now).toISOString() }));
  queueMicrotask(fn);
};
writeFileSync(record, JSON.stringify({ ...JSON.parse(readFileSync(record, 'utf8')), started_at: new Date(start).toISOString() }));
for (let n = 1; n <= 2; n++) {
  const r = await watch({ handle: '@bg_00000001', record, pollMs: 10000 });
  console.log(`${n} at ${Math.round((now - start) / 60000)} min: exit ${r.exit}: ${r.message}`);
  if (/ended: exited/.test(r.message)) break;
}
JS
R="$TMP/r22c.json"; mkrec "$R" running "$$" null
OUT=$(node "$TMP/clock.mjs" "file://$HOOK" "$R" 100 2>&1)
case "$OUT" in "1 at 100 min: exit 2: "*"ended: exited 0"*) pass "100-minute job: the first watcher sends the end wake" ;; *) fail "100-minute job" "got: $OUT" ;; esac
R="$TMP/r22d.json"; mkrec "$R" running "$$" null
OUT=$(node "$TMP/clock.mjs" "file://$HOOK" "$R" 125 2>&1)
case "$OUT" in "1 at 120 min: exit 2: "*"still running after 120 min"*"2 at 125 min: exit 2: "*"ended: exited 0"*) pass "125-minute job: still running at 120, then the end wake" ;; *) fail "125-minute job" "got: $OUT" ;; esac

# 23. the heartbeat reports the job's real age (record started_at), not the watcher's deadline
R="$TMP/r23.json"; mkrec "$R" running "$$" null 'rec.started_at = new Date(Date.now() - 100*60000).toISOString()'
run_hook c23 "$(mkinput spawn "$R")" "$PD"
expect "heartbeat of an old job" 2 "still running after 100 min"

# 24. the heartbeat tells the model the whole mechanism: this watcher has ended, one
# read that names the handle re-arms it, and without that read no end wake arrives.
# (docs/issues/2026-11-11-background-job-past-30-minutes-loses-its-end-wake-...)
case "$ERR" in *'run_command("tail -1 @bg_00000001")'*) pass "heartbeat names the one read that re-arms" ;; *) fail "heartbeat re-arm instruction" "no tail -1 @bg_00000001 in: $ERR" ;; esac
case "$ERR" in *"no end wake"*) pass "heartbeat says an end wake is lost without the read" ;; *) fail "heartbeat consequence" "no 'no end wake' in: $ERR" ;; esac
case "$ERR" in *"end your turn"*) pass "heartbeat says to end the turn after the read" ;; *) fail "heartbeat turn rule" "no 'end your turn' in: $ERR" ;; esac

# 25. host gone: a watcher whose parent (the Claude Code host) is killed must end by
# itself. Else it polls on, up to its deadline, then wakes nobody
# (bugs box: 2026-11-25-wake-on-job-end-watcher-outlives-a-killed-host-it-never).
orphan_case() { # NAME RECORD ; the record never changes, so only the host check can end the watcher
  local name="$1" rec="$2" inp pid=""
  inp="$(mkinput spawn "$rec")"
  CODESCOUT_WAKE_DEADLINE_SECS=60 bash -c 'printf "%s" "$1" | env "$2" node "$3" >/dev/null 2>"$4"; wait' _ "$inp" "$PD" "$HOOK" "$TMP/$name.err" &
  local host=$!
  for _ in $(seq 1 50); do [ -s "$rec.watch" ] && break; sleep 0.1; done
  pid=$(cat "$rec.watch" 2>/dev/null)
  if [ -z "$pid" ] || ! kill -0 "$pid" 2>/dev/null; then fail "$name" "watcher did not arm (pid '$pid')"; kill -9 "$host" 2>/dev/null; return; fi
  kill -9 "$host" 2>/dev/null; wait "$host" 2>/dev/null
  for _ in $(seq 1 50); do kill -0 "$pid" 2>/dev/null || break; sleep 0.1; done
  if kill -0 "$pid" 2>/dev/null; then fail "$name" "watcher $pid still alive 5 s after its host was killed"; kill -9 "$pid" 2>/dev/null
  else
    pass "$name"
    [ ! -s "$TMP/$name.err" ] && pass "$name: no wake text after the host is gone" || fail "$name" "stderr not empty: $(cat "$TMP/$name.err")"
    [ ! -e "$rec.watch" ] && pass "$name: removes <record>.watch" || fail "$name" "$rec.watch still exists"
  fi
}
R="$TMP/r25a.json"; mkrec "$R" running "$$" null
orphan_case "host killed, server alive" "$R"
R="$TMP/r25b.json"; sleep 30 & JOB25=$!
mkrec "$R" running "$DEAD" "$JOB25"
orphan_case "host killed, server dead and job alive" "$R"
kill "$JOB25" 2>/dev/null

echo "passed=$PASS failed=$FAIL"
[ "$FAIL" -eq 0 ]
