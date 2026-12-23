#!/usr/bin/env bash
# harnesses/agy/tests/test-agy-adapter.sh — test runner for the Antigravity CLI (agy) adapter.
# Discovered automatically by tests/run-all.sh via harnesses/*/tests/test-*.sh.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
AGY_DIR="$(cd "$HERE/.." && pwd)"
PLUGINS=(session-bridge codescout-companion buddy legible)

# 1. Node tests for the codescout-companion hook bridge.
node --test "$HERE/codescout-companion.test.mjs" "$HERE/post-compact.test.mjs"

# 2. Manifest JSON syntax + skill symlink integrity for every agy plugin.
for p in "${PLUGINS[@]}"; do
  dir="$AGY_DIR/$p"
  for jf in plugin.json hooks.json mcp_config.json; do
    if [ -f "$dir/$jf" ]; then
      node -e 'JSON.parse(require("node:fs").readFileSync(process.argv[1], "utf8"))' "$dir/$jf"
    fi
  done
  if [ -d "$dir/skills" ]; then
    for link in "$dir/skills"/*; do
      [ -e "$link/SKILL.md" ] || { echo "FAIL: broken skill symlink $link" >&2; exit 1; }
    done
  fi
done

# 3. Sandboxed install.sh test (idempotent + refuses to overwrite a real directory).
SANDBOX="$(mktemp -d "${TMPDIR:-/tmp}/agy-install-test-XXXXXX")"
trap 'rm -rf "$SANDBOX"' EXIT

AGY_CONFIG_DIR="$SANDBOX/cfg" bash "$AGY_DIR/install.sh" >/dev/null
for p in "${PLUGINS[@]}"; do
  [ -L "$SANDBOX/cfg/plugins/$p" ] || { echo "FAIL: $p symlink missing after install" >&2; exit 1; }
done
# Idempotent second run.
AGY_CONFIG_DIR="$SANDBOX/cfg" bash "$AGY_DIR/install.sh" >/dev/null

# Refuses to overwrite a non-symlink directory.
mkdir -p "$SANDBOX/cfg2/plugins/legible"
if AGY_CONFIG_DIR="$SANDBOX/cfg2" bash "$AGY_DIR/install.sh" legible >/dev/null 2>&1; then
  echo "FAIL: install.sh overwrote a non-symlink directory" >&2
  exit 1
fi

# 4. Render status lines using isolated session and Git fixtures.
python3 "$HERE/test_statusline.py"

# 5. Strict plugin validation via agy CLI when installed on this host.
if command -v agy >/dev/null 2>&1; then
  for p in "${PLUGINS[@]}"; do
    agy plugin validate "$AGY_DIR/$p" --strict >/dev/null
  done
  echo "OK: agy plugin validate --strict passed for ${#PLUGINS[@]} plugins"
else
  echo "NOTE: agy CLI not on PATH; skipped agy plugin validate --strict"
fi
