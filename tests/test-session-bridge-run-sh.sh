#!/bin/bash
# tests/test-session-bridge-run-sh.sh — session-bridge/hooks/run.sh stays silent where it must.
# An asyncRewake hook that exits 2 wakes the session with its stderr, so `watch` must exit 0
# without a marker file and on a binary that lacks the watch mode.

source "$(dirname "${BASH_SOURCE[0]}")/lib/fixtures.sh"

RUN_SH="$(cd "$(dirname "${BASH_SOURCE[0]}")/../session-bridge/hooks" && pwd)/run.sh"
TMP="$(mktemp -d "${TMPDIR:-/tmp}/sb-run-sh-XXXXXX")"
trap 'rm -rf "$TMP"' EXIT

echo "── session-bridge-run-sh ──"

make_hook_hosts "$TMP/bin"
# A Claude Code started through its versioned binary has the version as its process name.
cp "$TMP/bin/claude" "$TMP/bin/2.1.357"; cp "$TMP/bin/claude" "$TMP/bin/agy"
# Emulate unrecognized process names for the fallback case in any host.
mkdir -p "$TMP/no-host"
cat > "$TMP/no-host/cat" <<'EOF'
#!/bin/sh
case "$1" in
  /proc/*/comm) echo sh ;;
  *) PATH=${PATH#*:} exec cat "$@" ;;
esac
EOF
chmod +x "$TMP/no-host/cat"

# fake <help-watch-rc>: write a fake binary that logs its argv.
fake() {
  mkdir -p "$TMP/home/.cargo/bin"
  cat >"$TMP/home/.cargo/bin/session-bridge" <<EOF
#!/bin/sh
echo "\$*" >>"$TMP/calls.log"
if [ "\$1" = help ]; then exit $1; fi
if [ "\$1" = watch ]; then echo "WAKE TEXT" >&2; exit 2; fi
exit 0
EOF
  chmod +x "$TMP/home/.cargo/bin/session-bridge"
  : >"$TMP/calls.log"
}

# run_sh <claude|codex|none> <args>: sets RC, OUT, ERR. INNER, when set, is a host started by that one.
run_sh() {
  local host="$1"
  shift
  RC=0
  if [ "$host" = none ]; then
    set -- env PATH="$TMP/no-host:$PATH" "$RUN_SH" "$@"
  else
    set -- "$TMP/bin/$host" ${INNER:+"$TMP/bin/$INNER"} "$RUN_SH" "$@"
  fi
  # EP, when set, is the entrypoint the host would export (cli = interactive, sdk-cli = claude -p);
  # unset otherwise, so the session that runs this suite does not leak its own.
  env -u CLAUDE_CONFIG_DIR -u CLAUDE_CODE_ENTRYPOINT ${EP:+CLAUDE_CODE_ENTRYPOINT="$EP"} HOME="$TMP/home" "$@" >"$TMP/out" 2>"$TMP/err" || RC=$?
  OUT="$(cat "$TMP/out")"
  ERR="$(cat "$TMP/err")"
}

mkdir -p "$TMP/home/.claude"

# (1) no marker: silent, binary never called
fake 0
rm -f "$TMP/home/.claude/session-bridge-wake"
run_sh claude watch
if [ "$RC" -eq 0 ] && [ -z "$OUT$ERR" ] && [ ! -s "$TMP/calls.log" ]; then
  pass "no marker: exit 0, silent, binary not called"
else fail "no marker" "rc=$RC out=[$OUT] err=[$ERR] calls=[$(cat "$TMP/calls.log")]"; fi

# (2) marker, old binary (help watch exits 2): silent, watch never invoked
touch "$TMP/home/.claude/session-bridge-wake"
fake 2
run_sh claude watch
if [ "$RC" -eq 0 ] && [ -z "$OUT$ERR" ] && ! grep -qx 'watch' "$TMP/calls.log"; then
  pass "old binary: exit 0, silent, watch not invoked"
else fail "old binary" "rc=$RC out=[$OUT] err=[$ERR] calls=[$(cat "$TMP/calls.log")]"; fi

# (3) marker, new binary: watch runs and its exit code and stderr pass through
fake 0
run_sh claude watch
if [ "$RC" -eq 2 ] && [ "$ERR" = "WAKE TEXT" ]; then
  pass "new binary: watch exec'd, exit 2 with stderr"
else fail "new binary" "rc=$RC err=[$ERR]"; fi

# (4) other events call `hook <event>`
for ev in session-start prompt post-tool; do
  fake 0
  run_sh claude "$ev"
  if [ "$RC" -eq 0 ] && grep -qx "hook $ev" "$TMP/calls.log"; then
    pass "$ev calls hook $ev"
  else fail "$ev" "rc=$RC calls=[$(cat "$TMP/calls.log")]"; fi
done

# (5) no binary installed
rm -rf "$TMP/home/.cargo"
for ev in watch prompt; do
  run_sh claude "$ev"
  if [ "$RC" -eq 0 ] && [ -z "$OUT$ERR" ]; then
    pass "no binary: $ev exits 0"
  else fail "no binary: $ev" "rc=$RC out=[$OUT] err=[$ERR]"; fi
done

# (6) Codex: the same hooks.json runs there, and the binary's default harness is claude. The host is
# the nearest `codex` or `claude` process above run.sh (comm, which is the file name of a script);
# stand-in scripts of those names play the hosts. Bug 2026-11-26 "codex plugin add installs hooks
# that run as harness claude".
for ev in session-start prompt post-tool; do
  fake 0; run_sh codex "$ev"
  if [ "$RC" -eq 0 ] && grep -qx "hook $ev --harness codex" "$TMP/calls.log"; then
    pass "under codex, $ev calls hook $ev --harness codex"
  else fail "under codex, $ev" "rc=$RC calls=[$(cat "$TMP/calls.log")]"; fi
  for host in claude none; do
    fake 0; run_sh "$host" "$ev"
    if [ "$RC" -eq 0 ] && grep -qx "hook $ev" "$TMP/calls.log"; then
      pass "control: under $host, $ev still calls hook $ev with no harness flag"
    else fail "control: under $host, $ev" "rc=$RC calls=[$(cat "$TMP/calls.log")]"; fi
  done
done
# The nearest host decides, also when it carries its version as its name.
for inner in 2.1.357 claude agy; do
  fake 0; INNER=$inner run_sh codex prompt
  if [ "$RC" -eq 0 ] && grep -qx "hook prompt" "$TMP/calls.log"; then
    pass "codex > $inner: the nearest host is not codex, so no harness flag"
  else fail "codex > $inner" "rc=$RC calls=[$(cat "$TMP/calls.log")]"; fi
done
mkdir -p "$TMP/home/.claude"; touch "$TMP/home/.claude/session-bridge-wake"
fake 0; run_sh codex watch
if [ "$RC" -eq 0 ] && [ -z "$OUT$ERR" ] && [ ! -s "$TMP/calls.log" ]; then
  pass "under codex, watch is a silent no-op even with the marker (the binary is not called)"
else fail "under codex, watch" "rc=$RC out=[$OUT] err=[$ERR] calls=[$(cat "$TMP/calls.log")]"; fi
fake 0; run_sh claude watch
if [ "$RC" -eq 2 ] && [ "$ERR" = "WAKE TEXT" ]; then
  pass "control: under claude, watch still runs with the marker"
else fail "control: under claude, watch" "rc=$RC err=[$ERR]"; fi

# (7) claude -p (entrypoint sdk-cli): an asyncRewake watcher that lives up to 7200 s keeps a headless
# run from ever sending its request (measured 2026-12-08, bug 2026-11-30 "claude -p in the codemode
# profile hangs"). With the marker present, watch must be a silent no-op there; interactive runs
# (cli) and an unset entrypoint keep the watcher.
fake 0
EP=sdk-cli run_sh claude watch
if [ "$RC" -eq 0 ] && [ -z "$OUT$ERR" ] && [ ! -s "$TMP/calls.log" ]; then
  pass "claude -p (sdk-cli): watch is a silent no-op even with the marker"
else fail "claude -p: watch" "rc=$RC out=[$OUT] err=[$ERR] calls=[$(cat "$TMP/calls.log")]"; fi
for ep in cli ""; do
  fake 0
  EP=$ep run_sh claude watch
  if [ "$RC" -eq 2 ] && [ "$ERR" = "WAKE TEXT" ]; then
    pass "control: entrypoint [${ep:-unset}], watch still runs with the marker"
  else fail "control: entrypoint [${ep:-unset}], watch" "rc=$RC err=[$ERR]"; fi
done
fake 0
EP=sdk-cli run_sh claude prompt
if [ "$RC" -eq 0 ] && grep -qx "hook prompt" "$TMP/calls.log"; then
  pass "claude -p: the other events still call the binary"
else fail "claude -p: prompt" "rc=$RC calls=[$(cat "$TMP/calls.log")]"; fi

print_summary "session-bridge-run-sh"
