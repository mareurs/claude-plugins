#!/usr/bin/env bash
# Install native Antigravity CLI (agy) plugins into ~/.gemini/config/plugins/.
# Usage: ./harnesses/agy/install.sh [plugin ...]   (default: all plugins)
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG_DIR="${AGY_CONFIG_DIR:-$HOME/.gemini/config}"
PLUGINS_DIR="$CONFIG_DIR/plugins"

ALL_PLUGINS=(session-bridge codescout-companion buddy legible)
if [ "$#" -gt 0 ]; then
  TARGETS=("$@")
else
  TARGETS=("${ALL_PLUGINS[@]}")
fi

mkdir -p "$PLUGINS_DIR"

for name in "${TARGETS[@]}"; do
  SRC="$HERE/$name"
  if [ ! -f "$SRC/plugin.json" ]; then
    echo "error: unknown agy plugin '$name' (missing $SRC/plugin.json)" >&2
    exit 1
  fi
  DEST="$PLUGINS_DIR/$name"
  if [ -e "$DEST" ] && [ ! -L "$DEST" ]; then
    echo "error: $DEST exists and is not a symlink; refusing to replace it." >&2
    exit 1
  fi
  ln -sfn "$SRC" "$DEST"
  echo "linked: $DEST -> $SRC"
done

for name in "${TARGETS[@]}"; do
  if [ "$name" = "session-bridge" ]; then
    BIN="${SESSION_BRIDGE_BIN:-${CARGO_HOME:-$HOME/.cargo}/bin/session-bridge}"
    if [ ! -x "$BIN" ] && ! command -v session-bridge >/dev/null 2>&1; then
      echo "warning: session-bridge binary not found. Build it with:" >&2
      echo "  $HERE/../../session-bridge/scripts/build.sh" >&2
    fi
  fi
done
