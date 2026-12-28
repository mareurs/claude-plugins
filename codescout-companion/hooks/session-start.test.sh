#!/usr/bin/env bash
# Test for session-start.sh — project-bootstrap activate_project nudge and the
# MSG-composition guard (the onboarding block must APPEND, not reset, or it
# clobbers the prepended bootstrap nudge). Machine-specific, like the sibling
# pre-tool-guard.test.sh: relies on codescout being configured for this user.

set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HOOK="$SCRIPT_DIR/session-start.mjs"
PASS=0; FAIL=0
pass() { echo "PASS: $1"; PASS=$((PASS+1)); }
fail() { echo "FAIL: $1"; FAIL=$((FAIL+1)); }

TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
# A hook under a `codex` process reads the servers of this config.toml.
export CODEX_HOME="$TMP/codex-home"; mkdir -p "$CODEX_HOME"
printf '[mcp_servers.codescout]\ncommand = "/usr/local/bin/codescout"\n' > "$CODEX_HOME/config.toml"

# HAS_CODESCOUT is config-based (not per-project). If codescout isn't configured
# on this machine the hook exits early and emits nothing — skip rather than fail.
eval "$(CWD="$TMP" HOME="$HOME" CLAUDE_CONFIG_DIR="${CLAUDE_CONFIG_DIR-}" \
        python3 "$SCRIPT_DIR/../scripts/detect.py")"
if [ "${HAS_CODESCOUT:-false}" != "true" ]; then
  echo "SKIP: codescout not configured on this machine — session-start emits nothing."
  exit 0
fi

# Run the hook for a given source against the (non-git, non-onboarded) temp cwd
# and print the injected additionalContext.
ctx() {
  printf '{"cwd":"%s","source":"%s","session_id":"sst-%s"}' "$TMP" "$1" "$1" \
    | XDG_STATE_HOME="${XDG_STATE_HOME:-$TMP/state}" node "$HOOK" 2>/dev/null \
    | jq -r '.hookSpecificOutput.additionalContext // ""'
}

# --- rendezvous: the hook stamps slots whose ppid is on our ancestry ---
RV="$TMP/state/codescout/servers"; mkdir -p "$RV"
MYPPID=$(ps -o ppid= -p $$ | tr -d ' ')
printf '{"pid":999001,"ppid":%s,"started_at":"2026-01-01T00:00:00Z","cwd":"/","session":null,"hook_at":null}' "$MYPPID" > "$RV/999001.json"
printf '{"pid":999002,"ppid":1,"started_at":"2026-01-01T00:00:00Z","cwd":"/","session":null,"hook_at":null}' > "$RV/999002.json"

XDG_STATE_HOME="$TMP/state" ctx startup >/dev/null

jq -e '.session == "sst-startup" and .hook_at != null' "$RV/999001.json" >/dev/null \
  && pass "rendezvous: entry on our ancestry is stamped" \
  || fail "rendezvous: entry on our ancestry was NOT stamped"

jq -e '.session == null and .hook_at == null' "$RV/999002.json" >/dev/null \
  && pass "rendezvous: unrelated entry is left alone" \
  || fail "rendezvous: unrelated entry was stamped — selection is too broad"

# The Rust Entry struct has no #[serde(default)] on ANY field — a partial
# write-back (e.g. just {session, hook_at}) parses fine here but fails silently
# on the server's next poll(). Assert every original field survived the stamp.
jq -e --arg ppid "$MYPPID" \
  '.pid == 999001 and (.ppid|tostring) == $ppid and .started_at == "2026-01-01T00:00:00Z" and .cwd == "/"' \
  "$RV/999001.json" >/dev/null \
  && pass "rendezvous: stamp round-trips every original field (pid/ppid/started_at/cwd)" \
  || fail "rendezvous: stamp dropped a field — server's poll() would silently fail to parse"

# Atomic write: the stamp stages to a sibling "<name>.json.tmp" then renames
# over the target. A leftover .tmp file means the write path fell back to (or
# was mixed with) a bare non-atomic write instead of completing the rename —
# content-correctness checks above are blind to that regression since the
# target ends up right either way.
if find "$RV" -maxdepth 1 -name '*.tmp' 2>/dev/null | grep -q .; then
  fail "rendezvous: stray .tmp file left in $RV — atomic write did not clean up"
else
  pass "rendezvous: no leftover .tmp file after the stamp (rename completed)"
fi

# The Rust side declares hook_at: Option<chrono::DateTime<Utc>> — an RFC3339
# string, not a JSON number. `Date.now()` in place of `.toISOString()` would
# stay valid JSON and pass every other assertion here while the server's
# poll() silently fails to parse it forever. Pin the wire shape.
jq -e '.hook_at | test("^[0-9]{4}-.*(Z|[+-][0-9]{2}:[0-9]{2})$")' "$RV/999001.json" >/dev/null \
  && pass "rendezvous: hook_at is an RFC3339 string, not a numeric timestamp" \
  || fail "rendezvous: hook_at is not RFC3339 — server's poll() would fail to parse Option<DateTime<Utc>>"

# --- rendezvous: a missing/empty session_id must not stamp (rekey("") hazard) ---
# The server's rekey("") would repoint the ledger to "<dir>/.json" (empty
# basename). The outer `if (sessionId)` guard exists to prevent that; assert a
# matching slot is left completely untouched when session_id is absent.
NOSID_ENTRY="$RV/999004.json"
printf '{"pid":999004,"ppid":%s,"started_at":"2026-01-01T00:00:00Z","cwd":"/","session":null,"hook_at":null}' "$MYPPID" > "$NOSID_ENTRY"
printf '{"cwd":"%s","source":"startup"}' "$TMP" \
  | XDG_STATE_HOME="$TMP/state" node "$HOOK" >/dev/null 2>&1
jq -e '.session == null and .hook_at == null' "$NOSID_ENTRY" >/dev/null \
  && pass "rendezvous: missing session_id leaves a matching slot untouched" \
  || fail "rendezvous: missing session_id stamped a slot — rekey(\"\") hazard"

# --- rendezvous: a comm field containing spaces/parens must not shift ppid parsing ---
# Regression for the /proc/<pid>/stat hazard: field 2 (comm) can itself contain
# spaces and parens (the `claude` and `node` wrappers routinely produce this),
# which shifts every later whitespace-split field and silently yields the wrong
# ppid. The other rendezvous assertions above never exercise this: nothing in
# this test's own process tree (bash/node) has a weird comm. Fabricate one: a
# python3 process renames itself via prctl(PR_SET_NAME) to a name containing
# both a space and unbalanced-looking parens, then spawns node (running the
# hook) as its child — so the hook's grandparent-hop must correctly climb PAST
# a weird-comm process to reach us ($$, this test script).
if [ "$(uname)" = "Linux" ] && command -v python3 >/dev/null 2>&1; then
  WEIRD_ENTRY="$RV/999003.json"
  printf '{"pid":999003,"ppid":%s,"started_at":"2026-01-01T00:00:00Z","cwd":"/","session":null,"hook_at":null}' "$$" > "$WEIRD_ENTRY"

  XDG_STATE_HOME="$TMP/state" python3 - "$HOOK" "$TMP" <<'PYEOF' >/dev/null 2>&1
import ctypes, subprocess, sys
libc = ctypes.CDLL('libc.so.6')
libc.prctl(15, b'weird (na) x\0', 0, 0, 0)  # PR_SET_NAME
hook, tmp = sys.argv[1], sys.argv[2]
payload = ('{"cwd":"%s","source":"startup","session_id":"sst-weirdcomm"}' % tmp).encode()
subprocess.run(['node', hook], input=payload,
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
PYEOF

  jq -e '.session == "sst-weirdcomm" and .hook_at != null' "$WEIRD_ENTRY" >/dev/null \
    && pass "rendezvous: ppid parsing survives a comm field with spaces/parens" \
    || fail "rendezvous: comm-with-spaces broke ppid parsing (whitespace-split regression)"
else
  pass "rendezvous: comm-with-spaces test N/A (not Linux or no python3)"
fi

# The bootstrap is for hosts where the server's start project is not proven to be enough (codex, agy).
# Claude Code gets none: the server does that work at its start.
CLAUDE_STARTUP=$(ctx startup)
[ -n "$CLAUDE_STARTUP" ] && ! echo "$CLAUDE_STARTUP" | grep -q "PROJECT BOOTSTRAP" \
  && pass "claude startup → no bootstrap nudge" \
  || fail "claude startup: a bootstrap nudge, or no payload at all"

STARTUP=$(CS_COMPANION_HARNESS=agy ctx startup)
COMPACT=$(CS_COMPANION_HARNESS=agy ctx compact)

echo "$STARTUP" | grep -q "PROJECT BOOTSTRAP" \
  && pass "agy startup → activate_project bootstrap nudge present" \
  || fail "bootstrap nudge missing on agy startup"

echo "$STARTUP" | grep -q 'workspace(action="activate"' \
  && pass "nudge names the workspace activate call" \
  || fail "nudge missing the workspace(action=\"activate\") call"

if echo "$COMPACT" | grep -q "PROJECT BOOTSTRAP"; then
  fail "bootstrap nudge should be suppressed on compact (post-compact owns the workspace call)"
else
  pass "compact → bootstrap suppressed"
fi

# Resume must NOT re-inject the nudge (startup-only): a same-process re-attach
# reuses the already-active project; a real resume re-runs activate at most lazily.
RESUME=$(CS_COMPANION_HARNESS=agy ctx resume)
if echo "$RESUME" | grep -q "PROJECT BOOTSTRAP"; then
  fail "bootstrap nudge should be suppressed on resume (startup-only)"
else
  pass "resume → bootstrap suppressed"
fi

# Append-not-reset guard: a non-onboarded temp project emits the onboarding
# nudge too. Both must coexist — if the onboarding block reset MSG (the old
# bug), the prepended bootstrap line would vanish.
if echo "$STARTUP" | grep -q "not yet onboarded"; then
  echo "$STARTUP" | grep -q "PROJECT BOOTSTRAP" \
    && pass "bootstrap survives the onboarding MSG block (append, not reset)" \
    || fail "onboarding block clobbered the bootstrap nudge (MSG reset regression)"
  echo "$STARTUP" | grep -q 'run_command("codescout onboard")' \
    && ! echo "$STARTUP" | grep -q 'onboarding()' \
    && pass "onboarding hint names the CLI form, not the removed tool" \
    || fail "onboarding hint does not name run_command(\"codescout onboard\") only" "$STARTUP"
else
  pass "temp project already onboarded — append-guard N/A"
fi

# --- rendezvous: the SessionStart SOURCE is recorded, and a compaction re-stamps
#     even though the session id is unchanged ---
# codescout's workspace(post_compact=true) clears the whole guide ledger, and a
# call made after a plain /mcp reconnect (no compaction) re-delivered ~49 KB. The
# server can only tell the two apart if the last SessionStart's `source` reaches
# it. A compaction keeps the session id, and the "already current" skip above
# used to swallow exactly that stamp, so the source must be part of "current".
# codescout:docs/issues/archive/2026-08-31-post-compact-clears-the-ledger-with-no-compaction-check.md
SRC_ENTRY="$RV/999005.json"
printf '{"pid":999005,"ppid":%s,"started_at":"2026-01-01T00:00:00Z","cwd":"/","session":null,"hook_at":null}' "$MYPPID" > "$SRC_ENTRY"
start_as() {  # <source> -- ONE session id for every source, unlike ctx()
  printf '{"cwd":"%s","source":"%s","session_id":"sst-same"}' "$TMP" "$1" \
    | XDG_STATE_HOME="$TMP/state" node "$HOOK" >/dev/null 2>&1
}
start_as startup
jq -e '.session == "sst-same" and .hook_source == "startup"' "$SRC_ENTRY" >/dev/null \
  && pass "rendezvous: the SessionStart source is recorded beside the session" \
  || fail "rendezvous: the SessionStart source was not recorded"
start_as compact
jq -e '.session == "sst-same" and .hook_source == "compact"' "$SRC_ENTRY" >/dev/null \
  && pass "rendezvous: a compaction re-stamps the source though the session is unchanged" \
  || fail "rendezvous: a compaction on an already-stamped session left the old source"
# Same wire shape as hook_at: the server parses it as Option<DateTime<Utc>>.
jq -e '.hook_source_at | test("^[0-9]{4}-.*(Z|[+-][0-9]{2}:[0-9]{2})$")' "$SRC_ENTRY" >/dev/null \
  && pass "rendezvous: hook_source_at is an RFC3339 string" \
  || fail "rendezvous: hook_source_at is not RFC3339 — the server would fail to parse the slot"

# --- rendezvous: a NESTED session must not stamp its ancestor session's server ---
# codescout:docs/issues/archive/2026-09-24-a-nested-claude-session-hijacks-its-ancestor-sessions-codescout-server.md
# A `claude -p` started from inside another session's tool call has the OUTER
# Claude in its ancestry, so "ppid anywhere up the chain" matched the outer
# session's server and rewrote its session id. The walk must stop at the NEAREST
# Claude process. Each case fabricates one: an intermediate process plays the
# nested claude. It publishes its own server slot (ppid = itself) and runs the
# hook as its child. The OUTER slot's ppid is this test script, one hop further
# up. Two signals identify a Claude process, and each case lets exactly one of
# them fire:
#   (A) a registry row, on a plain bash;
#   (B) comm "claude", with no row.
# The positive control in each (the inner slot IS stamped) keeps the outer
# slot's silence from passing when the hook never ran.
NEST_CFG="$TMP/nest-cfg"; mkdir -p "$NEST_CFG/sessions"
# Load-bearing: detect() reads this profile config. With no codescout server
# declared here, the hook exits before it stamps anything.
printf '{"mcpServers":{"codescout":{"command":"codescout"}}}' > "$NEST_CFG/.claude.json"
nested_hook() {  # <launcher> <inner-slot> <registry-row:yes|no> <session-id> <comm-out>
  NEST_CFG="$NEST_CFG" TMP="$TMP" HOOK="$HOOK" "$1" -c '
    printf "{\"pid\":999100,\"ppid\":%s,\"started_at\":\"2026-01-01T00:00:00Z\",\"cwd\":\"/\",\"session\":null,\"hook_at\":null}" "$$" > "$1"
    if [ "$2" = yes ]; then printf "{\"pid\":%s,\"sessionId\":\"%s\"}" "$$" "$3" > "$NEST_CFG/sessions/$$.json"; fi
    cat "/proc/$$/comm" > "$4" 2>/dev/null
    printf "{\"cwd\":\"%s\",\"source\":\"startup\",\"session_id\":\"%s\"}" "$TMP" "$3" \
      | CLAUDE_CONFIG_DIR="$NEST_CFG" XDG_STATE_HOME="$TMP/state" node "$HOOK" >/dev/null 2>&1
    rc=$?  # a command after the pipeline keeps this shell alive as the parent of the hook
  ' nested "$2" "$3" "$4" "$5"
}
outer_slot() {  # <file> <session>: an already-stamped server of the ANCESTOR session
  printf '{"pid":999101,"ppid":%s,"started_at":"2026-01-01T00:00:00Z","cwd":"/","session":"%s","hook_at":"2026-01-01T00:00:00Z"}' "$$" "$2" > "$1"
}

outer_slot "$RV/999110.json" outer-a
nested_hook bash "$RV/999111.json" yes sst-nested-a "$TMP/comm-a"
jq -e '.session == "sst-nested-a" and .hook_at != null' "$RV/999111.json" >/dev/null \
  && pass "rendezvous (nested, registry row): the nested session stamps its own server" \
  || fail "rendezvous (nested, registry row): the nested session's own server was not stamped"
jq -e '.session == "outer-a"' "$RV/999110.json" >/dev/null \
  && pass "rendezvous (nested, registry row): the ancestor session's server keeps its session" \
  || fail "rendezvous (nested, registry row): a nested session hijacked its ancestor's server ($(jq -r .session "$RV/999110.json"))"

if [ "$(uname)" = "Linux" ]; then
  # Load-bearing, and checked rather than assumed: the kernel names a process
  # after the file it was exec'd through, so this bash runs with comm "claude".
  mkdir -p "$TMP/bin"; ln -sf "$(command -v bash)" "$TMP/bin/claude"
  outer_slot "$RV/999120.json" outer-b
  nested_hook "$TMP/bin/claude" "$RV/999121.json" no sst-nested-b "$TMP/comm-b"
  [ "$(cat "$TMP/comm-b")" = claude ] \
    || fail "rendezvous (nested, comm): fixture precondition — the launcher's comm was '$(cat "$TMP/comm-b")', not 'claude'"
  jq -e '.session == "sst-nested-b" and .hook_at != null' "$RV/999121.json" >/dev/null \
    && pass "rendezvous (nested, comm): the nested session stamps its own server" \
    || fail "rendezvous (nested, comm): the nested session's own server was not stamped"
  jq -e '.session == "outer-b"' "$RV/999120.json" >/dev/null \
    && pass "rendezvous (nested, comm): the ancestor session's server keeps its session" \
    || fail "rendezvous (nested, comm): a nested session hijacked its ancestor's server ($(jq -r .session "$RV/999120.json"))"
else
  pass "rendezvous (nested, comm): N/A (comm is read from /proc)"
fi

# --- rendezvous: a CODEX or AGY session started inside another session must not stamp that session's server ---
# codescout:docs/issues/2026-11-09-shared-mcp-usage-misattributes-observation-work.md
# docs/boxes/quality/bugs/2026-12-23-companion-sessionstart-agy-started-from-another-agent-s.md
# A thread or conversation started from a Claude session's tool call has the Claude process above it,
# and a walk that does not know its host goes THROUGH that process and stamps the Claude session's
# server with the wrong id (the commit guard then blamed the thread for the Claude session's writes, and
# the Claude session lost its scratch box). Real trees: hook > bash > codex > bash > codescout > claude
# (2026-11-12), and the same with agy (2026-12-23). The fixture is the nested-Claude one with a launcher
# whose comm is the host's: its own server (ppid = the launcher) is stamped, the OUTER server (ppid =
# this script, one hop further up) keeps its session.
if [ "$(uname)" = "Linux" ]; then
  mkdir -p "$TMP/bin"
  for host in codex agy; do
    ln -sf "$(command -v bash)" "$TMP/bin/$host"
    outer_slot "$RV/999130.json" "outer-$host"
    nested_hook "$TMP/bin/$host" "$RV/999131.json" no "sst-$host" "$TMP/comm-$host"
    [ "$(cat "$TMP/comm-$host")" = "$host" ] \
      || fail "rendezvous (nested, $host): fixture precondition — the launcher's comm was '$(cat "$TMP/comm-$host")', not '$host'"
    jq -e --arg s "sst-$host" '.session == $s and .hook_at != null' "$RV/999131.json" >/dev/null \
      && pass "rendezvous (nested, $host): the $host session stamps its own server" \
      || fail "rendezvous (nested, $host): the $host session's own server was not stamped"
    jq -e --arg s "outer-$host" '.session == $s' "$RV/999130.json" >/dev/null \
      && pass "rendezvous (nested, $host): the ancestor session's server keeps its session" \
      || fail "rendezvous (nested, $host): a $host session stamped its ancestor's server ($(jq -r .session "$RV/999130.json"))"
    # The nearest host also decides isCodexHost: only codex itself is one, agy is not.
    is_codex=$("$TMP/bin/$host" -c 'node -e "import(process.argv[1]).then((m) => console.log(m.isCodexHost()))" "$1"; rc=$?' x "$(dirname "$HOOK")/lib.mjs")
    [ "$is_codex" = "$([ "$host" = codex ] && echo true || echo false)" ] \
      && pass "isCodexHost under $host: $is_codex" || fail "isCodexHost under $host: $is_codex"
  done
else
  pass "rendezvous (nested, codex and agy): N/A (comm is read from /proc)"
fi

# --- rendezvous: under ONE codex process, a thread stamps only its own server ---
# One `codex` app-server process is the parent of EVERY thread's server, in every project, so
# the ppid-in-ancestry match cannot tell threads apart: a SessionStart in thread X stamped
# X's id into all of them, and each server's poll() then rekeyed its ledger to a conversation
# that is not its own (15 live slots, one session, measured 2026-11-26). Under a Codex host
# a slot is stamped only when its session is this thread's or still empty.
# codescout:docs/boxes/quality/bugs/2026-11-26-codex-threads-re-send-the-bootstrap-guide-repeatedly-in-one.md
if [ "$(uname)" = "Linux" ]; then
  mkdir -p "$TMP/bin"; ln -sf "$(command -v bash)" "$TMP/bin/codex"
  CX_RV="$TMP/cx-state/codescout/servers"; mkdir -p "$CX_RV"
  NEST_CFG="$NEST_CFG" TMP="$TMP" HOOK="$HOOK" CX_RV="$CX_RV" "$TMP/bin/codex" -c '
    slot() {  # <pid> <session-json> <hook_at-json>
      printf "{\"pid\":%s,\"ppid\":%s,\"started_at\":\"2026-01-01T00:00:00Z\",\"cwd\":\"/\",\"session\":%s,\"hook_at\":%s}" \
        "$1" "$$" "$2" "$3" > "$CX_RV/$1.json"
    }
    slot 999141 "\"sst-codex-own\"" null
    slot 999142 "\"thread-sibling\"" "\"2026-01-01T00:00:00Z\""
    slot 999143 null null
    printf "{\"cwd\":\"%s\",\"source\":\"resume\",\"session_id\":\"sst-codex-own\"}" "$TMP" \
      | CLAUDE_CONFIG_DIR="$NEST_CFG" XDG_STATE_HOME="$TMP/cx-state" node "$HOOK" >/dev/null 2>&1
    rc=$?  # a command after the pipeline keeps this shell alive as the parent of the hook
  '
  jq -e '.session == "sst-codex-own" and .hook_at != null and .hook_source == "resume"' "$CX_RV/999141.json" >/dev/null \
    && pass "rendezvous (codex threads): the thread's own server is stamped, with its source" \
    || fail "rendezvous (codex threads): the thread's own server was not stamped ($(cat "$CX_RV/999141.json"))"
  jq -e '.session == "thread-sibling" and .hook_at == "2026-01-01T00:00:00Z"' "$CX_RV/999142.json" >/dev/null \
    && pass "rendezvous (codex threads): a sibling thread's server keeps its session" \
    || fail "rendezvous (codex threads): a sibling thread's server was stamped ($(cat "$CX_RV/999142.json"))"
  jq -e '.session == "sst-codex-own" and .hook_at != null' "$CX_RV/999143.json" >/dev/null \
    && pass "rendezvous (codex threads): a server with no session yet is stamped" \
    || fail "rendezvous (codex threads): a server with no session was left unstamped ($(cat "$CX_RV/999143.json"))"
else
  pass "rendezvous (codex threads): N/A (comm is read from /proc)"
fi

# --- rendezvous: a server that publishes AFTER SessionStart still gets stamped ---
# codescout:docs/issues/archive/2026-09-24-sessionstart-can-run-before-the-resumed-servers-slot-exists.md
# Interactive Claude Code fires SessionStart about 220 ms BEFORE its codescout
# server publishes its slot (measured 2026-09-24: hook at +763 ms, slot at
# +982 ms), so the scan finds nothing to stamp, and the refresher never opens a
# null gate. This fabricates that order. An intermediate bash plays the Claude
# (registry row) and runs the hook while NO slot of its own exists. Only after
# the hook has returned does its "server" publish. Load-bearing: the OTHER
# Claude's late slot is written FIRST, so a stamper that matched any ppid would
# reach it in the same scan that finds ours. The positive assertion is awaited
# first, so the negative one cannot pass merely because nothing has run yet.
LATE_STATE="$TMP/late-state"; LATE_RV="$LATE_STATE/codescout/servers"; mkdir -p "$LATE_RV"
NEST_CFG="$NEST_CFG" TMP="$TMP" HOOK="$HOOK" LATE_STATE="$LATE_STATE" bash -c '
  printf "{\"pid\":%s,\"sessionId\":\"sst-late\"}" "$$" > "$NEST_CFG/sessions/$$.json"
  echo "$$" > "$1"
  printf "{\"cwd\":\"%s\",\"source\":\"startup\",\"session_id\":\"sst-late\"}" "$TMP" \
    | CLAUDE_CONFIG_DIR="$NEST_CFG" XDG_STATE_HOME="$LATE_STATE" node "$HOOK" >/dev/null 2>&1
  rc=$?  # a command after the pipeline keeps this shell alive as the parent of the hook
' late "$TMP/late-claude.pid"
LATE_CLAUDE=$(cat "$TMP/late-claude.pid")
# Both servers publish only now, after SessionStart has returned.
printf '{"pid":999131,"ppid":%s,"started_at":"2026-01-01T00:00:00Z","cwd":"/","session":null,"hook_at":null}' "$$" > "$LATE_RV/999131.json"
printf '{"pid":999130,"ppid":%s,"started_at":"2026-01-01T00:00:00Z","cwd":"/","session":null,"hook_at":null}' "$LATE_CLAUDE" > "$LATE_RV/999130.json"
for _ in $(seq 1 60); do jq -e '.hook_at != null' "$LATE_RV/999130.json" >/dev/null 2>&1 && break; sleep 0.1; done
jq -e '.session == "sst-late" and .hook_at != null and .hook_source == "startup"' "$LATE_RV/999130.json" >/dev/null \
  && pass "rendezvous (late slot): a server that publishes after SessionStart is still stamped, with its source" \
  || fail "rendezvous (late slot): a server that published after SessionStart was never stamped ($(cat "$LATE_RV/999130.json"))"
jq -e '.session == null and .hook_at == null' "$LATE_RV/999131.json" >/dev/null \
  && pass "rendezvous (late slot): another Claude's late server is left alone" \
  || fail "rendezvous (late slot): the late stamper stamped another Claude's server"

# --- Tracker-hygiene overdue nudge ---
# Ledger absent (all earlier ctx calls ran without it): no nudge.
if echo "$STARTUP" | grep -q "TRACKER HYGIENE"; then
  fail "hygiene nudge must be silent when no ledger exists"
else
  pass "no ledger → no hygiene nudge"
fi

mkdir -p "$TMP/docs/trackers"
LEDGER="$TMP/docs/trackers/tracker-hygiene-log.md"

# Overdue date → nudge present, names the due date and the skill.
printf -- '---\nkind: tracker\nstatus: active\ntitle: Tracker hygiene log\nnext-sweep-due: 2020-01-01\nsweep-interval-days: 30\n---\n# Tracker hygiene log\n' > "$LEDGER"
OVERDUE=$(ctx startup)
echo "$OVERDUE" | grep -q "TRACKER HYGIENE: sweep overdue (due 2020-01-01)" \
  && pass "overdue ledger → hygiene nudge with due date" \
  || fail "overdue ledger did not produce the hygiene nudge"
echo "$OVERDUE" | grep -q "codescout-companion:tracker-hygiene" \
  && pass "nudge names the skill invocation" \
  || fail "nudge missing the skill name"

# Future date → silent.
printf -- '---\nkind: tracker\nstatus: active\ntitle: Tracker hygiene log\nnext-sweep-due: 2099-01-01\nsweep-interval-days: 30\n---\n# Tracker hygiene log\n' > "$LEDGER"
FUTURE=$(ctx startup)
if echo "$FUTURE" | grep -q "TRACKER HYGIENE"; then
  fail "future due date must not nudge"
else
  pass "future due date → silent"
fi

# Malformed date → silent (never nudge on garbage).
printf -- '---\nnext-sweep-due: soonish\n---\n' > "$LEDGER"
BAD=$(ctx startup)
if echo "$BAD" | grep -q "TRACKER HYGIENE"; then
  fail "malformed date must not nudge"
else
  pass "malformed date → silent"
fi
rm -f "$LEDGER"

# --- Tracker-hygiene nudge: guard-hardening (numeric-malformed) ---
# A numeric-but-invalid value sorts BEFORE today and would wrongly nudge if the
# ISO regex guard regressed; asserting silence here actually exercises the guard
# (a letter-led value stays silent with or without the guard — vacuous).
mkdir -p "$TMP/docs/trackers"
LEDGER="$TMP/docs/trackers/tracker-hygiene-log.md"
printf -- '---\nnext-sweep-due: 202\n---\n' > "$LEDGER"
NUMBAD=$(ctx startup)
if echo "$NUMBAD" | grep -q "TRACKER HYGIENE"; then
  fail "numeric-malformed date (202) must not nudge — ISO guard regressed"
else
  pass "numeric-malformed date → silent (ISO guard exercised)"
fi

# --- Tracker-hygiene nudge: due==today boundary ---
printf -- '---\nnext-sweep-due: %s\n---\n' "$(date +%F)" > "$LEDGER"
DUETODAY=$(ctx startup)
if echo "$DUETODAY" | grep -q "TRACKER HYGIENE: sweep overdue (due $(date +%F))"; then
  pass "due today → nudge fires (boundary: today counts as due)"
else
  fail "due today must nudge (today counts as due)"
fi
rm -f "$LEDGER"

# --- Tracker-hygiene nudge: the hygiene box (docs/boxes/hygiene/hygiene) ---
# The hook reads the greatest `next_sweep_due` in the FRONTMATTER of the box entries,
# and falls back to the flat log when no box entry carries a valid date.
HBOX="$TMP/docs/boxes/hygiene/hygiene"
LEDGER="$TMP/docs/trackers/tracker-hygiene-log.md"
hbox_entry() { # name, frontmatter line (may be empty), body line (may be empty)
  mkdir -p "$HBOX"
  printf -- '---\nkind: entry\nentry_kind: sweep\n%s\n---\n%s\n' "$2" "$3" > "$HBOX/$1.md"
}
hbox_reset() { rm -rf "$TMP/docs/boxes/hygiene" "$TMP/docs/boxes/codescout"; rm -f "$LEDGER"; }
hbox_nudges() { ctx startup | grep -q "TRACKER HYGIENE: sweep overdue (due $1)"; }
hbox_silent() { ! ctx startup | grep -q "TRACKER HYGIENE"; }

hbox_reset
hbox_entry 2026-01-01-sweep "next_sweep_due: 2020-01-01" ""
hbox_nudges 2020-01-01 && pass "box overdue → nudge with the date" || fail "box overdue entry did not nudge"

# The skill makes the box at codescout/hygiene; an older box sits at hygiene/hygiene. Both count.
HBOX_OLD="$HBOX"
hbox_reset
HBOX="$TMP/docs/boxes/codescout/hygiene"
hbox_entry 2026-01-01-sweep "next_sweep_due: 2020-01-01" ""
hbox_nudges 2020-01-01 && pass "codescout/hygiene box overdue → nudge with the date" || fail "codescout/hygiene box overdue entry did not nudge"

hbox_reset
HBOX="$TMP/docs/boxes/codescout/hygiene"
hbox_entry 2026-01-01-new "next_sweep_due: 2099-01-01" ""
HBOX="$HBOX_OLD"
hbox_entry 2026-02-01-old "next_sweep_due: 2020-01-01" ""
hbox_silent && pass "both layouts: the greatest date decides" || fail "both layouts: the greatest date must decide"
HBOX="$HBOX_OLD"

hbox_reset
hbox_entry 2026-01-01-sweep "next_sweep_due: 2099-01-01" ""
hbox_silent && pass "box future date → silent" || fail "box future date must not nudge"

hbox_reset
hbox_entry 2026-01-01-a "next_sweep_due: 2099-01-01" ""
hbox_entry 2026-02-01-b "next_sweep_due: 2020-01-01" ""
hbox_silent && pass "box takes the greatest date, not the last file read" || fail "box must use the greatest date"

hbox_reset
hbox_entry 2026-01-01-a "next_sweep_due: soonish" ""
hbox_entry 2026-02-01-b "next_sweep_due: 2020-01-01" ""
hbox_nudges 2020-01-01 && pass "box malformed date beside a valid one → the valid one decides" || fail "box malformed date hid the valid one"

hbox_reset
hbox_entry 2026-01-01-sweep "next_sweep_due: $(date +%F)" ""
hbox_nudges "$(date +%F)" && pass "box due today → nudge" || fail "box due today must nudge"

hbox_reset
mkdir -p "$HBOX"; printf -- '---\nkind: collection\n---\n# Tracker hygiene sweeps\n' > "$HBOX/readme.md"
printf -- '---\nnext-sweep-due: 2020-01-01\n---\n' > "$LEDGER"
hbox_nudges 2020-01-01 && pass "empty box (readme only) → falls back to the flat log" || fail "empty box silenced the flat log"

hbox_reset
hbox_entry 2026-01-01-sweep "next_sweep_due: 2099-01-01" ""
printf -- '---\nnext-sweep-due: 2020-01-01\n---\n' > "$LEDGER"
hbox_silent && pass "box wins over the flat log" || fail "flat log overrode the box"

hbox_reset
hbox_entry 2026-01-01-sweep "" "next_sweep_due: 2020-01-01"
hbox_silent && pass "a date in the entry body does not count" || fail "a body line counted as the due date"

hbox_reset
mkdir -p "$HBOX"; printf -- '---\nnext_sweep_due: 2020-01-01\n---\n# readme\n' > "$HBOX/readme.md"
hbox_silent && pass "a date in readme.md does not count" || fail "readme.md counted as an entry"

# A broken file in the box never hides a valid entry or the flat-log fallback.
hbox_reset
hbox_entry 2026-02-01-ok "next_sweep_due: 2020-01-01" ""
ln -s /nonexistent/target "$HBOX/2026-01-01-dangling.md"
mkdir "$HBOX/2026-03-01-dir.md"
hbox_nudges 2020-01-01 && pass "a dangling symlink and a directory beside a valid entry → the valid entry decides" || fail "a broken file in the box silenced the nudge"

hbox_reset
mkdir -p "$HBOX"; ln -s /nonexistent/target "$HBOX/2026-01-01-dangling.md"
printf -- '---\nnext-sweep-due: 2020-01-01\n---\n' > "$LEDGER"
hbox_nudges 2020-01-01 && pass "only a broken box file → falls back to the flat log" || fail "a broken box file silenced the flat-log fallback"

# Values as a hand edit may leave them: quotes, a trailing comment, a byte-order mark.
for v in '"2020-01-01"' "'2020-01-01'" '2020-01-01 # due'; do
  hbox_reset
  hbox_entry 2026-01-01-sweep "next_sweep_due: $v" ""
  hbox_nudges 2020-01-01 && pass "box value $v is read" || fail "box value $v was ignored"
done
hbox_reset
mkdir -p "$HBOX"; printf '\357\273\277---\nkind: entry\nnext_sweep_due: 2020-01-01\n---\n' > "$HBOX/2026-01-01-bom.md"
hbox_nudges 2020-01-01 && pass "box entry with a byte-order mark is read" || fail "a byte-order mark hid the date"
hbox_reset
hbox_entry 2026-01-01-sweep "next_sweep_due: \"2026-13\"" ""
hbox_silent && pass "a quoted malformed value stays silent" || fail "a quoted malformed value nudged"
hbox_reset

# --- Post-compact injection: names the cost, the condition, and the remedy ---
# The assertions are PAIRED on purpose. A negative-only guard ("no disruption" is
# absent) is monotone under REMOVAL: delete the whole `source === 'compact'` block
# and it still passes, reporting green on a hook that injects nothing at all. The
# positives are what make a deletion fail. Both directions, or the guard is
# decoration.
COMPACT=$(ctx compact)

echo "$COMPACT" | grep -q "POST-COMPACT: Context was just compacted." \
  && pass "compact → post-compact block is injected" \
  || fail "compact injected no POST-COMPACT block (a negative-only guard would pass here)"

echo "$COMPACT" | grep -q "workspace(post_compact=true)" \
  && pass "post-compact names the remedy" \
  || fail "post-compact block does not name the remedy"

echo "$COMPACT" | grep -q "pays the language-server" \
  && pass "post-compact names the cost (first nav call pays the LSP start)" \
  || fail "post-compact block does not name the cost"

echo "$COMPACT" | grep -q "shared per workspace, not per session" \
  && pass "post-compact names the condition that removes the cost" \
  || fail "post-compact block does not name the warm-server condition"

# The compaction drops what the session saw of the boxes. `codescout box changes` is the pull verb
# that lists the entries other sessions filed, closed or edited since the session last looked.
# Paired: the compact payload names it inside the leading block; startup and resume do not.
echo "$COMPACT" | sed -n '1,/^$/p' | grep -q 'codescout box changes' \
  && pass "post-compact block names codescout box changes" \
  || fail "post-compact block does not name codescout box changes"
if echo "$STARTUP" | grep -q 'codescout box changes'; then
  fail "startup must not name codescout box changes (the baseline is taken there)"
else
  pass "startup does not name codescout box changes"
fi

# Position. Claude Code cuts a hook payload of about 10 KB or more to a 2 KB preview. On
# 2026-11-26 a real compact payload was 14,260 chars with the POST-COMPACT block at char 13,292,
# so the model saw none of it and made no workspace(post_compact=true) call. The compaction
# instruction is the one thing this event exists to deliver: it must lead.
case "$COMPACT" in
  "POST-COMPACT: "*) pass "compact → the post-compact block leads the payload" ;;
  *) fail "compact → the post-compact block does not lead; a payload cut to a 2 KB preview loses it" ;;
esac

# The regression this exists to catch: the block used to end "LSP clients restart
# lazily — no disruption to the session." The restart is lazy, so the first nav
# call pays the start; on a large crate that has exceeded the 60s tool timeout.
# "No disruption" is the costly half — it rules out the real cause, so the search
# for it ends.
if echo "$COMPACT" | grep -q "no disruption"; then
  fail "post-compact must not promise 'no disruption' — the LSP start is not free"
else
  pass "post-compact does not promise 'no disruption'"
fi

# Non-vacuity: the block is gated on source=compact. Without this, the negative
# above could be passing merely because the harness never renders the block at all.
COMPACT_GATE=$(ctx startup)
if echo "$COMPACT_GATE" | grep -q "POST-COMPACT"; then
  fail "startup must not carry the post-compact block"
else
  pass "startup → no post-compact block (gate exercised)"
fi

# --- SKILLS AVAILABLE: only when the session can call the Skill tool ---
# The block tells the agent to call Skill('...'). A session launched with --tools that
# omits Skill has no such tool (28 of 28 cs-arm runs of the Setup A/B study), so the
# line can only waste a turn. The hook reads the Claude process's own argv; unreadable
# or unrecognised argv leaves the block in, which is the behaviour from before.
# docs/boxes/quality/bugs/2026-11-24-companion-hooks-advertise-a-skill-tool-the-cs-arm-lacks-name.md
skill_absent() {  # <argv...>: prints yes|no
  node -e 'import(process.argv[1]).then((m) => console.log(m.skillToolAbsentFromArgv(process.argv.slice(2)) ? "yes" : "no"))' \
    -- "$SCRIPT_DIR/lib.mjs" "$@" 2>/dev/null
}
check_absent() {  # <expected yes|no> <label> <argv...>
  local want="$1" label="$2" got; shift 2
  got=$(skill_absent "$@")
  [ "$got" = "$want" ] && pass "skill tool, argv: $label" || fail "skill tool, argv: $label (want $want, got '$got')"
}
check_absent no  "no --tools flag → present" claude
check_absent yes "--tools list without Skill → absent" claude -p --tools Bash,Read,Write,Edit,Glob,Grep
check_absent no  "--tools list with Skill → present" claude --tools Bash,Skill
check_absent yes "--tools=<list> form" claude '--tools=Bash,Read'
check_absent yes "space-separated values end at the next flag" claude --tools Bash Read --model opus
check_absent yes '--tools "" disables every tool' claude --tools ""
check_absent no  "--tools default keeps the default set" claude --tools default
check_absent no  "--tools with no value is ignored (fail safe)" claude --tools
check_absent no  "--disallowedTools is not read as removing Skill (not verified to)" claude --disallowedTools Skill

if [ "$(uname)" = "Linux" ]; then
  mkdir -p "$TMP/bin"; ln -sf "$(command -v bash)" "$TMP/bin/claude"
  skills_hook() {  # <extra claude args...>: the hook's raw stdout, run under a process whose comm is "claude"
    NEST_CFG="$NEST_CFG" TMP="$TMP" HOOK="$HOOK" "$TMP/bin/claude" -c '
      printf "{\"cwd\":\"%s\",\"source\":\"startup\",\"session_id\":\"sst-skills\"}" "$TMP" \
        | CLAUDE_CONFIG_DIR="$NEST_CFG" XDG_STATE_HOME="$TMP/state" node "$HOOK" 2>/dev/null
      rc=$?  # a command after the pipeline keeps this shell alive as the parent of the hook
    ' nested "$@"
  }
  skills_ctx() { skills_hook "$@" | jq -r '.hookSpecificOutput.additionalContext // ""'; }

  SK_DEFAULT=$(skills_ctx)
  SK_RESTRICTED=$(skills_ctx --tools Bash,Read,Write,Edit,Glob,Grep)
  SK_WITH=$(skills_ctx --tools Bash,Skill)

  echo "$SK_DEFAULT" | grep -q "SKILLS AVAILABLE" \
    && pass "skills block: a session with no --tools flag gets it" \
    || fail "skills block: missing for a session with no --tools flag"
  echo "$SK_WITH" | grep -q "SKILLS AVAILABLE" \
    && pass "skills block: --tools that lists Skill keeps it" \
    || fail "skills block: dropped although --tools lists Skill"
  # Non-vacuity: the restricted run must still emit the rest of the message, or a hook
  # that failed to run at all would pass the absence check below.
  echo "$SK_RESTRICTED" | grep -q "codescout" \
    || fail "skills block: fixture precondition — the hook emitted nothing under the fake claude"
  if echo "$SK_RESTRICTED" | grep -q "SKILLS AVAILABLE"; then
    fail "skills block: advertised to a session whose --tools omits Skill"
  else
    pass "skills block: omitted when --tools omits Skill"
  fi
else
  pass "skills block: N/A (the Claude argv is read from /proc)"
fi

# --- hot view: collections that declare hot_cap (docs/superpowers/specs/2026-11-15-session-start-hot-view-design.md) ---
HV_REPO="$TMP/hv-repo"; HV_CFG="$TMP/hv-cfg"; HV_LOG="$TMP/hv-calls.log"
mkdir -p "$HV_REPO" "$HV_CFG"
git -C "$HV_REPO" init -q
# What the fake binary prints for `codescout box --project <root> --json`: the hook asks the binary which
# collections declare hot_cap and builds no tracker path, so no readme file exists in this repository.
HV_BOX="$TMP/hv-box.json"
printf '{"collections":[{"key":"busy","hot_cap":5,"hot":2,"problem":null}]}' > "$HV_BOX"
HV_LINE='OPEN ENTRIES (`codescout box <name>` lists one collection): busy 2.'
HV_FAKE="$TMP/hv-fake-codescout"
cat > "$HV_FAKE" <<EOF
#!/usr/bin/env bash
echo "\$*" >> "$HV_LOG"
# The call shape is part of the contract: box --project <root> --json.
if [ "\$1" = "box" ]; then
  { [ "\$2" = "--project" ] && [ "\$4" = "--json" ] && [ "\$#" -eq 4 ]; } || exit 101
  cat "$HV_BOX"; exit 0
fi
# The root view answers everything the block shows: any other call, \`hot-view\` too, is refused.
exit 101
EOF
chmod +x "$HV_FAKE"
hv_profile() { printf '{"mcpServers":{"codescout":{"command":"%s"}}}' "$1" > "$HV_CFG/.claude.json"; }
# $PATH minus every directory that holds a `codescout`: the fixture must not see a host binary.
hv_clean_path() {
  local d out="" IFS=:
  for d in $PATH; do
    [ -n "$d" ] && [ ! -x "$d/codescout" ] && out="${out:+$out:}$d"
  done
  printf '%s' "$out"
}
hv_ctx() {  # <source>
  printf '{"cwd":"%s","source":"%s","session_id":"hv-%s"}' "$HV_REPO" "$1" "$1" \
    | PATH="$(hv_clean_path)" HOME="${HV_HOME:-$HOME}" CLAUDE_CONFIG_DIR="$HV_CFG" XDG_STATE_HOME="$TMP/state" node "$HOOK" 2>/dev/null \
    | jq -r '.hookSpecificOutput.additionalContext // ""'
}
hv_profile "$HV_FAKE"

# Host independence (issue #18, item 2). resolveCodescoutBinary searches PATH BEFORE the command
# in the profile's mcpServers config, so a real `codescout` on the host PATH (typically in
# ~/.cargo/bin) is called instead of the fake, and the block shows the host's boxes or
# nothing. hv_ctx must hide every host codescout. The decoy stands in for one: it records the call and
# fails.
HV_DECOY_BIN="$TMP/hv-decoy-bin"; HV_DECOY_LOG="$TMP/hv-decoy.log"; mkdir -p "$HV_DECOY_BIN"
printf '#!/usr/bin/env bash\necho "$*" >> "%s"\nexit 2\n' "$HV_DECOY_LOG" > "$HV_DECOY_BIN/codescout"
chmod +x "$HV_DECOY_BIN/codescout"
: > "$HV_DECOY_LOG"; : > "$HV_LOG"
HV_DECOYED=$(PATH="$HV_DECOY_BIN:$PATH" hv_ctx startup)
if echo "$HV_DECOYED" | grep -q -x -F -- "$HV_LINE" \
   && [ ! -s "$HV_DECOY_LOG" ] && [ -s "$HV_LOG" ]; then
  pass "hot view: a codescout on the host PATH is hidden from the fixture; the fake answers"
else
  fail "hot view: a host codescout on PATH was called instead of the fake (decoy log: $(tr '\n' ';' < "$HV_DECOY_LOG"))"
fi

# The MCP launch command is not necessarily the codescout binary (review I-1): with
# {"command":"bash","args":["-c","exec codescout start"]} the hook must still call the real
# `codescout` it finds on PATH, never `bash box ...`.
HV_BIN="$TMP/hv-bin"; mkdir -p "$HV_BIN"
cp "$HV_FAKE" "$HV_BIN/codescout"
printf '{"mcpServers":{"codescout":{"command":"bash","args":["-c","exec codescout start"]}}}' > "$HV_CFG/.claude.json"
: > "$HV_LOG"
HV_WRAP=$(printf '{"cwd":"%s","source":"startup","session_id":"hv-wrap"}' "$HV_REPO" \
  | PATH="$HV_BIN:$PATH" CLAUDE_CONFIG_DIR="$HV_CFG" XDG_STATE_HOME="$TMP/state" node "$HOOK" 2>/dev/null \
  | jq -r '.hookSpecificOutput.additionalContext // ""')
if echo "$HV_WRAP" | grep -q -x -F -- "$HV_LINE" \
   && grep -q -x -F "box --project $HV_REPO --json" "$HV_LOG"; then
  pass "hot view: a wrapper launch command (bash -c exec codescout) still reaches the real codescout"
else
  fail "hot view: wrapper launch command broke the call (log: $(tr '\n' ';' < "$HV_LOG"))"
fi
hv_profile "$HV_FAKE"

# This assertion covers Claude Code's startup payload, even when Codex runs the suite.
mkdir -p "$HV_CFG/sessions"
printf '{"pid":%s,"sessionId":"hv-startup"}' "$$" > "$HV_CFG/sessions/$$.json"
: > "$HV_LOG"
HV_START=$(CS_COMPANION_HARNESS= hv_ctx startup)
rm -f "$HV_CFG/sessions/$$.json"
echo "$HV_START" | grep -q -x -F -- "$HV_LINE" \
  && echo "$HV_START" | grep -q -F 'Before your first change, run `codescout box find "<the thing you change>"`' \
  && pass "hot view: startup injects the count of a collection that declares hot_cap, and the instruction" \
  || fail "hot view: startup context lacks the OPEN ENTRIES block"
grep -q -x -F "box --project $HV_REPO --json" "$HV_LOG" && ! grep -q "^hot-view" "$HV_LOG" \
  && pass "hot view: the block comes from the root view, with no hot-view call" \
  || fail "hot view: want the root view call and no hot-view call (log: $(tr '\n' ';' < "$HV_LOG"))"
HV_POS_VIEW=$(echo "$HV_START" | grep -n "^OPEN ENTRIES (" | head -1 | cut -d: -f1)
HV_POS_CONN=$(echo "$HV_START" | grep -n "codescout: Detected in config" | head -1 | cut -d: -f1)
HV_POS_RULES=$(echo "$HV_START" | grep -n "CODESCOUT RULES" | head -1 | cut -d: -f1)
# The size of the view depends on the boxes of the repository. Claude Code cuts a payload over ~10 KB
# to a 2 KB preview, and whatever lies past the cut is lost: the view goes last.
{ [ -n "$HV_POS_VIEW" ] && [ -n "$HV_POS_CONN" ] && [ -n "$HV_POS_RULES" ] \
    && [ "$HV_POS_VIEW" -gt "$HV_POS_CONN" ] && [ "$HV_POS_VIEW" -gt "$HV_POS_RULES" ]; } \
  && pass "hot view: the block comes last, after the connectivity note and the rules" \
  || fail "hot view: block is not last (view $HV_POS_VIEW, connectivity $HV_POS_CONN, rules $HV_POS_RULES)"
# The agent reads whole only what lies inside the 2 KB preview, so the head (everything before
# the view) must stay small. The fixture has no memories or skills; the limit leaves the rest of
# the 2 KB for the lines a project adds (memory names, skills: 1995 bytes in all, measured in
# codescout on 2026-11-27).
HV_HEAD_LIMIT=1500  # fixture head is 1428 bytes (2026-11-27)
# The head ends where the context-miner block starts: that block follows the rules on purpose, so it
# cannot push them out of the preview, and its own size is pinned below.
HV_HEAD_BYTES=$(printf '%s\n' "$HV_START" | awk '/^(OPEN ENTRIES \(|CONTEXT MINER)/ {exit} {print}' | wc -c)
[ "$HV_HEAD_BYTES" -le "$HV_HEAD_LIMIT" ] \
  && pass "hot view: the head before the view is $HV_HEAD_BYTES bytes, within $HV_HEAD_LIMIT" \
  || fail "hot view: the head before the view is $HV_HEAD_BYTES bytes, over $HV_HEAD_LIMIT: the rules may fall outside the 2 KB preview"
# --- context miner block: what it is, how to run it, what it returns; short, after the rules, before the view ---
CM_POS=$(echo "$HV_START" | grep -n "^CONTEXT MINER" | head -1 | cut -d: -f1)
CM_BYTES=$(printf '%s\n' "$HV_START" | awk '/^CONTEXT MINER/ {on=1} on && /^$/ {exit} on {print}' | wc -c)
{ [ -n "$CM_POS" ] && [ "$CM_POS" -gt "$HV_POS_RULES" ] && [ "$CM_POS" -lt "$HV_POS_VIEW" ]; } \
  && pass "context miner: the block comes after the rules and before the view" \
  || fail "context miner: block position $CM_POS (rules $HV_POS_RULES, view $HV_POS_VIEW)"
echo "$HV_START" | grep -q -F 'Agent(subagent_type="codescout-companion:context-miner", prompt="Depth: fast|deep. Question:' \
  && echo "$HV_START" | grep -q -F 'Returns: Answer, Evidence (quotes), Known, Not searched.' \
  && pass "context miner: the block says how to run it and what it returns" \
  || fail "context miner: the block lacks the dispatch call or the return shape"
# The whole payload of a bare project must stay within 2048 (tests/test-session-start-payload.sh): the block
# had 297 characters of room there on 2026-12-14, so it stays short.
CM_LIMIT=280
[ "${CM_BYTES:-0}" -gt 0 ] && [ "$CM_BYTES" -le "$CM_LIMIT" ] \
  && pass "context miner: the block is $CM_BYTES bytes, within $CM_LIMIT" \
  || fail "context miner: the block is ${CM_BYTES:-0} bytes (want 1 to $CM_LIMIT)"
# Many collections with many entries: the counts line names eight and counts the rest, so the payload stays
# far under the ~10 KB at which Claude Code cuts it to a preview.
HV_BIG="$TMP/hv-big-codescout"
cat > "$HV_BIG" <<'EOF'
#!/usr/bin/env bash
[ "$1" = "box" ] || exit 101
printf '{"collections":['
for k in $(seq 10 39); do printf '{"key":"a-collection-with-a-long-name-%s","hot_cap":12,"hot":500,"problem":null},' "$k"; done
printf '{"key":"z","hot_cap":12,"hot":1,"problem":null}]}'
EOF
chmod +x "$HV_BIG"
hv_profile "$HV_BIG"
HV_BIG_OUT=$(hv_ctx startup)
hv_profile "$HV_FAKE"
HV_BIG_BYTES=$(printf '%s' "$HV_BIG_OUT" | wc -c)
HV_BIG_VIEW=$(printf '%s\n' "$HV_BIG_OUT" | awk '/^OPEN ENTRIES \(/ {on=1} on {print}' | wc -c)
{ [ "$HV_BIG_BYTES" -lt 9000 ] && [ "$HV_BIG_VIEW" -lt 1500 ] \
    && echo "$HV_BIG_OUT" | grep -q -F ': a-collection-with-a-long-name-10 500, ' \
    && echo "$HV_BIG_OUT" | grep -q -F ', and 23 more (`codescout box`).'; } \
  && pass "hot view: 31 collections make a $HV_BIG_VIEW-byte block in a $HV_BIG_BYTES-byte payload, with a count of the rest" \
  || fail "hot view: 31 collections make a $HV_BIG_VIEW-byte block (limit 1500) in a $HV_BIG_BYTES-byte payload (limit 9000), or the first collection or the count of the rest is missing"
hv_ctx clear | grep -q -x -F -- "$HV_LINE" \
  && pass "hot view: source=clear injects it" \
  || fail "hot view: source=clear lacks it"
# resume and compact continue a session that already saw the view.
for s in resume compact; do
  if hv_ctx "$s" | grep -q "OPEN ENTRIES ("; then
    fail "hot view: source=$s must not inject it"
  else
    # Non-vacuity: the run must still emit the rest of the message.
    hv_ctx "$s" | grep -q "CODESCOUT RULES" \
      && pass "hot view: source=$s omits it" \
      || fail "hot view: $s fixture precondition — the hook emitted nothing"
  fi
done
# The compact payload keeps the LSP-flush instruction, which leads it.
hv_ctx compact | grep -q "workspace(post_compact=true)" \
  && pass "hot view: source=compact keeps the post_compact instruction" \
  || fail "hot view: source=compact lost the post_compact instruction"

# Opt-out: hot_view:false in the routing config, and the hot view never calls the binary. The scratch box
# pointer makes its own two calls (`box --project <root> scratch list --json` and, for earlier sessions'
# entries, the root view `box --project <root> --json`), which hot_view does not govern: the log may hold
# those two lines, the root view at most once, and nothing else.
mkdir -p "$HV_REPO/.claude"
printf '{"hot_view": false}' > "$HV_REPO/.claude/codescout-routing.json"
: > "$HV_LOG"
HV_OFF=$(hv_ctx startup)
if echo "$HV_OFF" | grep -q "OPEN ENTRIES ("; then
  fail "hot view: hot_view:false still injected the block"
elif grep -v -x -F -e "box --project $HV_REPO scratch list --json" -e "box --project $HV_REPO --json" "$HV_LOG" | grep -q . || [ "$(grep -c -x -F "box --project $HV_REPO --json" "$HV_LOG")" -gt 1 ]; then
  fail "hot view: hot_view:false still called the binary for the hot view (log: $(tr '\n' ';' < "$HV_LOG"))"
else
  echo "$HV_OFF" | grep -q "CODESCOUT RULES" \
    && pass "hot view: hot_view:false injects nothing and never calls the binary for the hot view" \
    || fail "hot view: opt-out fixture precondition — the hook emitted nothing"
fi
rm -f "$HV_REPO/.claude/codescout-routing.json"

# Missing binary: the rest of the message is unchanged.
# resolveCodescoutBinary also tries ~/.cargo/bin/codescout, which exists on a developer machine
# and would turn "missing" into a real binary — so this call runs with an empty HOME.
hv_profile "$TMP/missing-codescout"
mkdir -p "$TMP/hv-empty-home"
HV_MISSING=$(HV_HOME="$TMP/hv-empty-home" hv_ctx startup)
# Without the binary nothing says which collections are hot, so there is no block at all.
if echo "$HV_MISSING" | grep -q "OPEN ENTRIES ("; then
  fail "hot view: a missing binary still produced a block"
else
  echo "$HV_MISSING" | grep -q "codescout: Detected in config" \
    && echo "$HV_MISSING" | grep -q "CODESCOUT RULES" \
    && pass "hot view: a missing binary adds no block and keeps the rest" \
    || fail "hot view: missing-binary fixture precondition — the hook emitted nothing"
fi
hv_profile "$HV_FAKE"

# The old-layout refusal (a repository before `codescout box migrate`): exit 0, no `collections`. No block.
printf '{"done":false,"not_done":"the boxes use the old layout","old_layout":["docs/trackers/ledgers/busy"]}' > "$HV_BOX"
HV_OLD=$(hv_ctx startup)
if echo "$HV_OLD" | grep -q "OPEN ENTRIES ("; then
  fail "hot view: the old-layout refusal got a block"
else
  echo "$HV_OLD" | grep -q "CODESCOUT RULES" \
    && pass "hot view: the old-layout refusal adds nothing" \
    || fail "hot view: old-layout fixture precondition — the hook emitted nothing"
fi

# No hot_cap anywhere: no block at all.
printf '{"collections":[{"key":"busy","hot_cap":null,"hot":2,"problem":null}]}' > "$HV_BOX"
HV_NONE=$(hv_ctx startup)
if echo "$HV_NONE" | grep -q "OPEN ENTRIES ("; then
  fail "hot view: a repo with no hot_cap got a block"
else
  echo "$HV_NONE" | grep -q "CODESCOUT RULES" \
    && pass "hot view: no hot_cap anywhere adds nothing" \
    || fail "hot view: no-hot_cap fixture precondition — the hook emitted nothing"
fi

# --- Tracker-hygiene nudge: the box sits at the repository root, whatever folder the session starts in ---
# `readHygieneDue` read `input.cwd`: a session that started in a subfolder looked for the box under
# that subfolder, found no date and stayed silent (bug 2026-12-17-tracker-hygiene-nudge-is-silent-for-30-days-after-a-sweep).
HV_HB="$HV_REPO/docs/boxes/codescout/hygiene"; mkdir -p "$HV_HB" "$HV_REPO/src/deep"
printf -- '---\nkind: entry\nentry_kind: sweep\nnext_sweep_due: 2020-01-01\n---\n' > "$HV_HB/2026-01-01-sweep.md"
hv_ctx_in() {  # <cwd>
  printf '{"cwd":"%s","source":"startup","session_id":"hv-sub"}' "$1" \
    | PATH="$(hv_clean_path)" HOME="${HV_HOME:-$HOME}" CLAUDE_CONFIG_DIR="$HV_CFG" XDG_STATE_HOME="$TMP/state" node "$HOOK" 2>/dev/null \
    | jq -r '.hookSpecificOutput.additionalContext // ""'
}
hv_ctx_in "$HV_REPO" | grep -q "TRACKER HYGIENE: sweep overdue (due 2020-01-01)" \
  && pass "hygiene nudge: a session at the repository root nudges" \
  || fail "hygiene nudge: a session at the repository root did not nudge"
hv_ctx_in "$HV_REPO/src/deep" | grep -q "TRACKER HYGIENE: sweep overdue (due 2020-01-01)" \
  && pass "hygiene nudge: a session that starts in a subfolder reads the box at the repository root" \
  || fail "hygiene nudge: a session in a subfolder stayed silent"
rm -rf "$HV_REPO/docs/boxes/codescout" "$HV_REPO/src"

# --- Tracker-hygiene nudge: stale collections, no wait for the due date ---
# The detector D16 takes ~3 s, so a detached helper stores its rows once a day in
# $XDG_STATE_HOME/codescout/hygiene/<hash of the repository root>.json and the hook only reads it (bug
# 2026-12-17-tracker-hygiene-nudge-is-silent-for-30-days-after-a-sweep, second part).
D16_TODAY=$(date +%F)
D16_OLD=$(date -d '30 days ago' +%F)
D16_ROOT=$(git -C "$HV_REPO" rev-parse --show-toplevel)
D16_DIR="$TMP/state/codescout/hygiene"
D16_CACHE="$D16_DIR/$(printf %s "$D16_ROOT" | sha256sum | cut -c1-12).json"
D16_ROWS='[{"address":"a/one","stale":5},{"address":"b/two","stale":3},{"address":"c/three","stale":2},{"address":"d/four","stale":1}]'
HV_HB="$HV_REPO/docs/boxes/codescout/hygiene"
d16_wait() { for _ in $(seq 40); do pgrep -f "d16-refresh.mjs.*$HV_REPO" >/dev/null || return 0; sleep 0.5; done; }
d16_case() {  # <day in the cache> <rows json> <sweep status_since> <next_sweep_due>
  mkdir -p "$HV_HB" "$D16_DIR"
  printf -- '---\nkind: entry\nentry_kind: sweep\nstatus_since: %s\nnext_sweep_due: %s\n---\n' "$3" "$4" > "$HV_HB/2026-01-01-sweep.md"
  printf '{"day":"%s","rows":%s}' "$1" "$2" > "$D16_CACHE"
  hv_ctx_in "$HV_REPO"
  d16_wait
}
D16_OUT=$(d16_case "$D16_TODAY" "$D16_ROWS" "$D16_OLD" 2099-01-01)
echo "$D16_OUT" | grep -q "TRACKER HYGIENE: 4 running collections hold entries past their stale_after (a/one, b/two, c/three, and 1 more) — run /codescout-companion:tracker-hygiene" \
  && pass "stale collections: a cache with rows and an old sweep names the first three and counts the rest" \
  || fail "stale collections: no line, or the wrong one, for a cache with 4 stale collections"
D16_OUT=$(d16_case "$D16_TODAY" "$D16_ROWS" "$D16_TODAY" 2099-01-01)
echo "$D16_OUT" | grep -q "TRACKER HYGIENE" \
  && fail "stale collections: a sweep from today must silence the line" \
  || pass "stale collections: a sweep from today silences the line"
D16_OUT=$(d16_case "$D16_TODAY" "$D16_ROWS" "$(date -d '8 days ago' +%F)" 2099-01-01)
echo "$D16_OUT" | grep -q "TRACKER HYGIENE: 4 running collections" \
  && pass "stale collections: the line is back when the sweep is 8 days old" \
  || fail "stale collections: the line did not return 8 days after the sweep"
D16_OUT=$(d16_case "$D16_TODAY" '[]' "$D16_OLD" 2099-01-01)
echo "$D16_OUT" | grep -q "TRACKER HYGIENE" \
  && fail "stale collections: an empty cache must stay silent" \
  || pass "stale collections: no stale collection, no line"
D16_OUT=$(d16_case "$(date -d '9 days ago' +%F)" "$D16_ROWS" "$D16_OLD" 2099-01-01)
echo "$D16_OUT" | grep -q "TRACKER HYGIENE" \
  && fail "stale collections: a cache 9 days old must not be believed" \
  || pass "stale collections: a cache older than 7 days is ignored"
D16_OUT=$(d16_case "$D16_TODAY" "$D16_ROWS" "$D16_OLD" 2020-01-01)
{ echo "$D16_OUT" | grep -q "TRACKER HYGIENE: sweep overdue (due 2020-01-01)" && ! echo "$D16_OUT" | grep -q "running collections"; } \
  && pass "stale collections: an overdue sweep gives its own line only" \
  || fail "stale collections: an overdue sweep must give the overdue line and no second one"
# The hook starts a detached refresh when the cache is not from today; with a stub detector the
# helper writes the file the hook reads.
rm -f "$D16_CACHE"
D16_STUB="$TMP/d16-stub.py"
printf 'import sys\nprint(\x27[{"address":"s/one","stale":2}]\x27)\nsys.exit(1)\n' > "$D16_STUB"
node "$SCRIPT_DIR/d16-refresh.mjs" "$D16_STUB" "$HV_REPO" "$D16_CACHE"
jq -e --arg day "$D16_TODAY" '.day == $day and .rows[0].address == "s/one"' "$D16_CACHE" >/dev/null \
  && pass "d16-refresh: rows and today's date land in the cache (exit 1 of the detector is an answer)" \
  || fail "d16-refresh: the cache is missing or wrong after a detector run"
printf 'import sys\nsys.exit(2)\n' > "$D16_STUB"
node "$SCRIPT_DIR/d16-refresh.mjs" "$D16_STUB" "$HV_REPO" "$D16_CACHE"
jq -e '.rows[0].address == "s/one"' "$D16_CACHE" >/dev/null \
  && pass "d16-refresh: a failed detector run leaves the old cache" \
  || fail "d16-refresh: a failed detector run damaged the cache"
printf 'print("not json")\n' > "$D16_STUB"
node "$SCRIPT_DIR/d16-refresh.mjs" "$D16_STUB" "$HV_REPO" "$D16_CACHE"
jq -e '.rows[0].address == "s/one"' "$D16_CACHE" >/dev/null \
  && pass "d16-refresh: output that is not JSON leaves the old cache" \
  || fail "d16-refresh: output that is not JSON damaged the cache"
[ -z "$(ls "$D16_DIR" | grep '\.tmp$')" ] \
  && [ -z "$(git -C "$HV_REPO" status --short --untracked-files=all | grep -F d16)" ] \
  && pass "d16-refresh: no .tmp file is left behind, and nothing lands in the repository" \
  || fail "d16-refresh: a .tmp file is left behind, or the repository holds a d16 file"
rm -rf "$HV_REPO/docs/boxes/codescout" "$D16_DIR"

echo
echo "Total: $((PASS+FAIL))  Pass: $PASS  Fail: $FAIL"
[ "$FAIL" -eq 0 ]
