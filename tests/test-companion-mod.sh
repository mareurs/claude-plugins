#!/usr/bin/env bash
# tests/test-companion-mod.sh — the companion's Claude Code mod (codescout-companion/hooks/register.ts):
# a mod can load it (no Node import), `claude plugin validate` accepts it with every hook behind a
# .catch, and its own tests pass. It runs on the real plugin folder: hooks/hooks.json holds
# `"modules": ["./register.ts"]` (tests/test-manifest-split.sh pins the split of the two hooks files).
# Design: docs/superpowers/specs/2026-11-28-tool-call-mods-design.md.
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC="$ROOT/codescout-companion"
PASS=0; FAIL=0
ok()  { echo "  PASS: $1"; PASS=$((PASS+1)); }
bad() { echo "  FAIL: $1 — $2"; FAIL=$((FAIL+1)); }

echo "── companion mod ──"

# A hooks module has no Node: no `node:` specifier, no import(), no require(. import( and require( are
# looked for outside string literals, so a message text that names them does not count.
for F in register.ts box-tool.ts; do
  CODE="$(sed -E "s/'[^']*'//g; s/\"[^\"]*\"//g" "$SRC/hooks/$F")"
  if grep -nE "['\"]node:" "$SRC/hooks/$F" >/dev/null || printf '%s\n' "$CODE" | grep -nE "import\(|require\(" >/dev/null; then
    bad "$F loads Node" "$( { grep -nE "['\"]node:" "$SRC/hooks/$F"; printf '%s\n' "$CODE" | grep -nE "import\(|require\(" ; } | head -3 | tr '\n' ' ')"
  else ok "$F has no node: import, import() or require("; fi
done

# The fixtures the mod's tests replay are generated from the shared core fixtures and the recordings.
if node "$ROOT/scripts/gen-companion-mod-fixtures.mjs" --check >/dev/null 2>&1; then
  ok "tests/fixtures.generated.ts matches hooks/core/fixtures/*.json and the recordings"
else bad "tests/fixtures.generated.ts drifted" "run node scripts/gen-companion-mod-fixtures.mjs"; fi

# The box tool's self-bin lookup (FIND_BIN, a shell string exported by hooks/box-tool.ts) is run for real:
# a = dangling link (newest), b = executable that is not codescout, c = a codescout (oldest).
FIND_BIN="$(sed -n '/^export const FIND_BIN =/{n;s/^ *'"'"'//;s/'"'"'$//;p;}' "$SRC/hooks/box-tool.ts")"
if [ -z "$FIND_BIN" ]; then
  bad "FIND_BIN" "not found in box-tool.ts"
else
  FB_TMP="$(mktemp -d)"; trap 'rm -rf "$FB_TMP"' EXIT
  SB="$FB_TMP/.cache/codescout/self-bin"; mkdir -p "$SB/a" "$SB/b" "$SB/c"
  ln -s "$FB_TMP/gone" "$SB/a/codescout"
  printf '#!/bin/sh\necho "error: Unrecognized option: '"'"'version'"'"'"\nexit 101\n' > "$SB/b/codescout"
  printf '#!/bin/sh\necho "codescout 9.9.9"\n' > "$SB/c/codescout"
  chmod +x "$SB/b/codescout" "$SB/c/codescout"
  touch -h -d '2001-01-01 00:00:03' "$SB/a/codescout"; touch -h -d '2001-01-01 00:00:02' "$SB/b/codescout"; touch -h -d '2001-01-01 00:00:01' "$SB/c/codescout"
  GOT="$(HOME="$FB_TMP" sh -c "$FIND_BIN")"
  if [ "$GOT" = "$SB/c/codescout" ]; then ok "FIND_BIN skips a dangling link and a non-codescout binary and picks the codescout"
  else bad "FIND_BIN picked the wrong candidate" "got '$GOT', want '$SB/c/codescout'"; fi
  rm -f "$SB/c/codescout"
  GOT="$(HOME="$FB_TMP" sh -c "$FIND_BIN")"
  if [ -z "$GOT" ]; then ok "FIND_BIN prints nothing when no candidate qualifies"
  else bad "FIND_BIN printed a candidate that does not qualify" "got '$GOT'"; fi
fi

if ! command -v claude >/dev/null 2>&1; then
  echo "  SKIP: claude not found — claude plugin validate and the mod's own tests were NOT run"
else
  VOUT="$(claude plugin validate "$SRC" 2>&1)"; VRC=$?
  if [ "$VRC" = 0 ] && printf '%s' "$VOUT" | grep -q '✔ Validation passed'; then
    ok "claude plugin validate passes on the plugin folder"
  else bad "claude plugin validate" "exit=$VRC: $(printf '%s' "$VOUT" | grep -m3 '✘\|error' | tr '\n' ' ')"; fi
  if printf '%s' "$VOUT" | grep -q 'gating hook with .catch:'; then
    ok "validate lists the gating hooks with .catch"
  else bad "validate lists no gating hook with .catch" "is register.ts loaded?"; fi
  if printf '%s' "$VOUT" | grep -q 'without .catch'; then
    bad "a gating hook has no .catch" "$(printf '%s' "$VOUT" | grep 'without .catch' | head -2 | tr '\n' ' ')"
  else ok "every gating hook has a .catch"; fi

  TOUT="$(claude plugin test "$SRC" 2>&1)"; TRC=$?
  if [ "$TRC" = 0 ]; then ok "claude plugin test on the plugin folder ($(printf '%s' "$TOUT" | grep -E '^ *[0-9]+ pass' | tr -d ' '))"
  else bad "claude plugin test" "$(printf '%s' "$TOUT" | grep -E '\(fail\)|[0-9]+ fail' | head -12 | tr '\n' ' ')"; fi
fi

echo "---"
echo "Total: $((PASS+FAIL)). Pass: $PASS. Fail: $FAIL."
[ "$FAIL" = 0 ]
