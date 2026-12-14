#!/usr/bin/env bash
# tests/test-box-viewer.sh — the box-viewer mod: its layout is the one a mod needs, it is listed in the
# marketplace and the README, and its own tests pass.
# Design: docs/superpowers/specs/2026-12-14-box-viewer-design.md.
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PASS=0; FAIL=0
ok()  { echo "  PASS: $1"; PASS=$((PASS+1)); }
bad() { echo "  FAIL: $1 — $2"; FAIL=$((FAIL+1)); }

echo "── box-viewer ──"

# One module path, and nothing else in the file: the plugin is Claude Code only.
if jq -e 'has("modules") and (has("hooks") | not) and (.modules == ["./register.tsx"])' "$ROOT/box-viewer/hooks/hooks.json" >/dev/null 2>&1; then
  ok "box-viewer/hooks/hooks.json holds one module path and nothing else"
else bad "box-viewer/hooks/hooks.json" "expected { \"modules\": [\"./register.tsx\"] }"; fi

# The manifest.
if jq -e '.name == "box-viewer" and (.version | test("^[0-9]+\\.[0-9]+\\.[0-9]+$")) and .license == "MIT"' "$ROOT/box-viewer/.claude-plugin/plugin.json" >/dev/null 2>&1; then
  ok "plugin.json names box-viewer, a semver version, license MIT"
else bad "box-viewer/.claude-plugin/plugin.json" "name, version or license is not as expected"; fi

# Listed in the marketplace, with no version field (plugin.json is the one source).
if jq -e '[.plugins[] | select(.name == "box-viewer" and .source == "./box-viewer" and (has("version") | not))] | length == 1' "$ROOT/.claude-plugin/marketplace.json" >/dev/null 2>&1; then
  ok "marketplace.json lists box-viewer once, with no version field"
else bad "marketplace.json" "no single box-viewer entry, or it carries a version"; fi

# Listed in the README plugin table, at the version of plugin.json (release.sh bumps both).
VER="$(jq -r .version "$ROOT/box-viewer/.claude-plugin/plugin.json")"
if grep -qF "| **[box-viewer](./box-viewer/)** | $VER |" "$ROOT/README.md"; then
  ok "README.md plugin table lists box-viewer $VER"
else bad "README.md" "no box-viewer row with version $VER in the plugin table"; fi

# The mod's own tests need the claude binary; skip, say so, where it is absent.
if command -v claude >/dev/null 2>&1; then
  if out="$(cd "$ROOT" && claude plugin test box-viewer 2>&1)"; then ok "claude plugin test box-viewer"
  else bad "claude plugin test box-viewer" "$(printf '%s' "$out" | tail -3 | tr '\n' ' ')"; fi
else
  echo "  SKIP: claude not found — the mod's own tests were NOT run"
fi

echo "---"
echo "Total: $((PASS+FAIL)). Pass: $PASS. Fail: $FAIL."
[ "$FAIL" = 0 ]
