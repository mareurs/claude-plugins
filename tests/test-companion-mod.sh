#!/usr/bin/env bash
# tests/test-companion-mod.sh — the companion's Claude Code mod (codescout-companion/hooks/register.ts):
# a mod can load it (no Node import), `claude plugin validate` accepts it with every hook behind a
# .catch, and its own tests pass. The live hooks/hooks.json carries no `modules` key until the manifest
# split, so the mod and the command hooks never both run: this suite tests a scratch COPY of the plugin
# with `"modules": ["./register.ts"]` added to the copy's hooks.json.
# Design: docs/superpowers/specs/2026-11-28-tool-call-mods-design.md.
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC="$ROOT/codescout-companion"
PASS=0; FAIL=0
ok()  { echo "  PASS: $1"; PASS=$((PASS+1)); }
bad() { echo "  FAIL: $1 — $2"; FAIL=$((FAIL+1)); }

echo "── companion mod ──"

# A hooks module has no Node: no `node:` specifier, no import(), no require(. The redirect passes a
# script to `node -p` as a string, so import( and require( are looked for outside string literals.
CODE="$(sed -E "s/'[^']*'//g; s/\"[^\"]*\"//g" "$SRC/hooks/register.ts")"
if grep -nE "['\"]node:" "$SRC/hooks/register.ts" >/dev/null || printf '%s\n' "$CODE" | grep -nE "import\(|require\(" >/dev/null; then
  bad "register.ts loads Node" "$( { grep -nE "['\"]node:" "$SRC/hooks/register.ts"; printf '%s\n' "$CODE" | grep -nE "import\(|require\("; } | head -3 | tr '\n' ' ')"
else ok "register.ts has no node: import, import() or require("; fi

# The fixtures the mod's tests replay are generated from the shared core fixtures.
if node "$ROOT/scripts/gen-companion-mod-fixtures.mjs" --check >/dev/null 2>&1; then
  ok "tests/fixtures.generated.ts matches hooks/core/fixtures/*.json"
else bad "tests/fixtures.generated.ts drifted" "run node scripts/gen-companion-mod-fixtures.mjs"; fi

if ! command -v claude >/dev/null 2>&1; then
  echo "  SKIP: claude not found — claude plugin validate and the mod's own tests were NOT run"
else
  TMP="$(mktemp -d)"
  trap 'rm -rf "$TMP"' EXIT
  COPY="$TMP/codescout-companion"
  mkdir -p "$COPY"
  # Everything but node_modules (the mod loads no package).
  (cd "$SRC" && tar --exclude=./node_modules -cf - .) | (cd "$COPY" && tar -xf -)
  jq '. + {modules: ["./register.ts"]}' "$SRC/hooks/hooks.json" > "$COPY/hooks/hooks.json"

  VOUT="$(claude plugin validate "$COPY" 2>&1)"; VRC=$?
  if [ "$VRC" = 0 ] && printf '%s' "$VOUT" | grep -q '✔ Validation passed'; then
    ok "claude plugin validate passes on the copy with modules"
  else bad "claude plugin validate" "exit=$VRC: $(printf '%s' "$VOUT" | grep -m3 '✘\|error' | tr '\n' ' ')"; fi
  if printf '%s' "$VOUT" | grep -q 'gating hook with .catch:'; then
    ok "validate lists the gating hooks with .catch"
  else bad "validate lists no gating hook with .catch" "is register.ts loaded?"; fi
  if printf '%s' "$VOUT" | grep -q 'without .catch'; then
    bad "a gating hook has no .catch" "$(printf '%s' "$VOUT" | grep 'without .catch' | head -2 | tr '\n' ' ')"
  else ok "every gating hook has a .catch"; fi

  TOUT="$(claude plugin test "$COPY" 2>&1)"; TRC=$?
  if [ "$TRC" = 0 ]; then ok "claude plugin test on the copy ($(printf '%s' "$TOUT" | grep -E '^ *[0-9]+ pass' | tr -d ' '))"
  else bad "claude plugin test" "$(printf '%s' "$TOUT" | grep -E '\(fail\)|[0-9]+ fail' | head -12 | tr '\n' ' ')"; fi
fi

echo "---"
echo "Total: $((PASS+FAIL)). Pass: $PASS. Fail: $FAIL."
[ "$FAIL" = 0 ]
