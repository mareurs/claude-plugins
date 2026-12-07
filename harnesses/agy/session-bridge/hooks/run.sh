#!/usr/bin/env bash
# Fail-open agy hook wrapper for session-bridge.
set -euo pipefail
BIN="${SESSION_BRIDGE_BIN:-${CARGO_HOME:-$HOME/.cargo}/bin/session-bridge}"
if [ ! -x "$BIN" ]; then
  BIN="$(command -v session-bridge 2>/dev/null || true)"
fi
if [ -z "$BIN" ] || [ ! -x "$BIN" ]; then
  echo '{}'
  exit 0
fi
exec "$BIN" hook "${1:-}" --harness agy
