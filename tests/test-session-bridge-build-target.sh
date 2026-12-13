#!/usr/bin/env bash
# tests/test-session-bridge-build-target.sh — session-bridge/scripts/build.sh builds outside the
# plugin directory. A target/ inside it is copied whole by `codex plugin add` (20 GB).
set -uo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUILD="$HERE/../session-bridge/scripts/build.sh"
PASS=0; FAIL=0
pass() { echo "PASS: $1"; PASS=$((PASS+1)); }
fail() { echo "FAIL: $1 ($2)"; FAIL=$((FAIL+1)); }
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT

# A fake cargo that records the target dir it was given.
mkdir -p "$TMP/bin" "$TMP/home/.cargo/bin"
printf '#!/bin/sh\necho "$1=$CARGO_TARGET_DIR" >> "%s/seen"\n[ "$1" = install ] && : > "$HOME/.cargo/bin/session-bridge" && chmod +x "$HOME/.cargo/bin/session-bridge"\nexit 0\n' "$TMP" > "$TMP/bin/cargo"
chmod +x "$TMP/bin/cargo"

run() { env -u CARGO_TARGET_DIR HOME="$TMP/home" XDG_CACHE_HOME= PATH="$TMP/bin:$PATH" SESSION_BRIDGE_BIN_DIR="$TMP/home/.local/bin" "$@" bash "$BUILD" >/dev/null 2>&1; }

: > "$TMP/seen"; run env
if [ "$(sort -u "$TMP/seen" | sed 's/^[a-z]*=//' | sort -u)" = "$TMP/home/.cache/session-bridge/target" ]; then
  pass "default target dir is under the cache, not the plugin"
else fail "default target dir" "$(cat "$TMP/seen")"; fi

: > "$TMP/seen"; run env CARGO_TARGET_DIR="$TMP/mine"
[ "$(sed 's/^[a-z]*=//' "$TMP/seen" | sort -u)" = "$TMP/mine" ] && pass "a caller's CARGO_TARGET_DIR wins" || fail "caller dir" "$(cat "$TMP/seen")"

STRAY="$HERE/../session-bridge/mcp-server/target"
[ ! -e "$STRAY" ] && pass "no target/ inside the plugin directory" \
  || fail "no target/ inside the plugin directory" "$(cd "$STRAY" && pwd) exists, left by a cargo run without CARGO_TARGET_DIR; delete or move it (it is git-ignored), or build with CARGO_TARGET_DIR=\$HOME/.cache/session-bridge/target"

# Codex starts a plugin MCP command without expanding ${VAR}; the shell must do it.
if python3 - "$HERE/../session-bridge/.claude-plugin/plugin.json" <<'PY'
import json,sys
c=json.load(open(sys.argv[1]))['mcpServers']['session-bridge']
sys.exit(0 if '${' not in json.dumps(c) and c['command']=='sh' else 1)
PY
then pass "plugin MCP command needs no variable expansion by the host"; else fail "plugin MCP command" "uses \${...}"; fi

# Unformatted Rust must stop a release before anything is installed.
printf '#!/bin/sh\necho "$1 $2" >> "%s/seen"\n[ "$1" = fmt ] && [ "$FAKE_FMT" = fail ] && exit 1\n[ "$1" = install ] && : > "$HOME/.cargo/bin/session-bridge" && chmod +x "$HOME/.cargo/bin/session-bridge"\nexit 0\n' "$TMP" > "$TMP/bin/cargo"
runrc() { env -u CARGO_TARGET_DIR HOME="$TMP/home" XDG_CACHE_HOME= PATH="$TMP/bin:$PATH" SESSION_BRIDGE_BIN_DIR="$TMP/home/.local/bin" "$@" bash "$BUILD" >/dev/null 2>&1; }

: > "$TMP/seen"; runrc env FAKE_FMT=ok
grep -qx 'fmt --check' "$TMP/seen" && pass "build.sh runs cargo fmt --check" || fail "fmt --check" "not run: $(cat "$TMP/seen")"

: > "$TMP/seen"; runrc env FAKE_FMT=fail; rc=$?
if [ "$rc" -ne 0 ] && ! grep -q '^install' "$TMP/seen" && ! grep -q '^test' "$TMP/seen"; then
  pass "a failing cargo fmt --check stops the build before test and install"
else fail "fmt gate" "rc=$rc seen: $(cat "$TMP/seen")"; fi

echo "$PASS passed, $FAIL failed"; [ "$FAIL" -eq 0 ]
