#!/usr/bin/env bash
# tests/test-codescout-display.sh — the codescout-display mod: its layout is the one a mod needs, it adds
# nothing to a file another harness reads, it is listed in the marketplace and the README, and its own
# tests pass.
# Design: docs/superpowers/specs/2026-11-24-codescout-display-mod-design.md.
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PASS=0; FAIL=0
ok()  { echo "  PASS: $1"; PASS=$((PASS+1)); }
bad() { echo "  FAIL: $1 — $2"; FAIL=$((FAIL+1)); }

echo "── codescout-display ──"

# One module path, and nothing else in the file: the plugin is Claude Code only.
if jq -e 'has("modules") and (has("hooks") | not) and (.modules == ["./register.tsx"])' "$ROOT/codescout-display/hooks/hooks.json" >/dev/null 2>&1; then
  ok "codescout-display/hooks/hooks.json holds one module path and nothing else"
else bad "codescout-display/hooks/hooks.json" "expected { \"modules\": [\"./register.tsx\"] }"; fi

# The mod must not touch a file another harness reads.
if jq -e 'has("modules") | not' "$ROOT/codescout-companion/hooks/codex-hooks.json" >/dev/null 2>&1; then
  ok "codescout-companion/hooks/codex-hooks.json has no modules key (Codex reads it and fails to parse one)"
else bad "codescout-companion/hooks/codex-hooks.json" "a modules key was added to the file Codex reads, or the file is missing"; fi

# The manifest.
if jq -e '.name == "codescout-display" and (.version | test("^[0-9]+\\.[0-9]+\\.[0-9]+$")) and .license == "MIT"' "$ROOT/codescout-display/.claude-plugin/plugin.json" >/dev/null 2>&1; then
  ok "plugin.json names codescout-display, a semver version, license MIT"
else bad "codescout-display/.claude-plugin/plugin.json" "name, version or license is not as the plan says"; fi

# Listed in the marketplace, with no version field (plugin.json is the one source).
if jq -e '[.plugins[] | select(.name == "codescout-display" and .source == "./codescout-display" and (has("version") | not))] | length == 1' "$ROOT/.claude-plugin/marketplace.json" >/dev/null 2>&1; then
  ok "marketplace.json lists codescout-display once, with no version field"
else bad "marketplace.json" "no single codescout-display entry, or it carries a version"; fi

# Listed in the README plugin table.
# The version in the row is the one in plugin.json (release.sh bumps both).
VER="$(jq -r .version "$ROOT/codescout-display/.claude-plugin/plugin.json")"
if grep -qF "| **[codescout-display](./codescout-display/)** | $VER |" "$ROOT/README.md"; then
  ok "README.md plugin table lists codescout-display $VER"
else bad "README.md" "no codescout-display row with version $VER in the plugin table"; fi

# The mod's own tests need the claude binary; skip, say so, where it is absent.
if command -v claude >/dev/null 2>&1; then
  # Validation refuses a state key that register.tsx uses and types/index.d.ts does not declare.
  if out="$(cd "$ROOT" && claude plugin validate codescout-display 2>&1)"; then ok "claude plugin validate codescout-display"
  else bad "claude plugin validate codescout-display" "$(printf '%s' "$out" | grep -A3 '✘' | head -4 | tr '\n' ' ')"; fi
  if out="$(cd "$ROOT" && claude plugin test codescout-display 2>&1)"; then ok "claude plugin test codescout-display"
  else bad "claude plugin test codescout-display" "$(printf '%s' "$out" | tail -3 | tr '\n' ' ')"; fi
else
  echo "  SKIP: claude not found — the mod's own tests were NOT run"
fi

echo "---"
echo "Total: $((PASS+FAIL)). Pass: $PASS. Fail: $FAIL."
[ "$FAIL" = 0 ]
