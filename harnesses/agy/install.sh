#!/usr/bin/env bash
# Install the native Antigravity CLI (agy) session-bridge plugin into ~/.gemini/config/plugins/.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PLUGIN_SRC="$HERE/session-bridge"
CONFIG_DIR="${AGY_CONFIG_DIR:-$HOME/.gemini/config}"
PLUGINS_DIR="$CONFIG_DIR/plugins"
DEST="$PLUGINS_DIR/session-bridge"

mkdir -p "$PLUGINS_DIR"
if [ -e "$DEST" ] && [ ! -L "$DEST" ]; then
  echo "error: $DEST exists and is not a symlink; refusing to replace it." >&2
  exit 1
fi
ln -sfn "$PLUGIN_SRC" "$DEST"
echo "linked: $DEST -> $PLUGIN_SRC"

BIN="${SESSION_BRIDGE_BIN:-${CARGO_HOME:-$HOME/.cargo}/bin/session-bridge}"
if [ ! -x "$BIN" ] && ! command -v session-bridge >/dev/null 2>&1; then
  echo "warning: session-bridge binary not found. Build it with:" >&2
  echo "  $HERE/../../session-bridge/scripts/build.sh" >&2
fi
