#!/bin/bash
# tests/test-core-purity.sh
# The hook cores (hooks/core/*.mjs) and io-mod.mjs run in a Claude Code mod, which
# cannot load a Node module: none of them may import `node:*`, call require( or import().
# A core also reads no process state (process.env, cwd, pid, platform, argv, exit): it gets
# them from its io port, so the same core runs in a command hook and in the mod.
source "$(dirname "${BASH_SOURCE[0]}")/lib/fixtures.sh"

echo "── core purity ──"
PURE_RE='^\s*import\s.*['"'"'"]node:|require\(|import\('

# impure FILE... : prints the offending lines; returns 0 when any file is impure.
impure() {
  [[ $# -gt 0 ]] || return 1
  grep -nE "$PURE_RE" "$@" 2>/dev/null
}

CORE_DIR="$HOOK_DIR/core"
shopt -s nullglob
CORE_FILES=()
for f in "$CORE_DIR"/*.mjs; do
  [[ "$f" == *.test.mjs ]] || CORE_FILES+=("$f")   # a test runs in Node and may import node:*
done
CORE_FILES+=("$HOOK_DIR/io-mod.mjs")
shopt -u nullglob

# Test 1: the shipped cores and io-mod.mjs are pure
OFFENDERS=$(impure "${CORE_FILES[@]}")
if [[ -z "$OFFENDERS" ]]; then
  pass "core/*.mjs and io-mod.mjs have no node: import, require( or import("
else
  fail "core/*.mjs and io-mod.mjs have no node: import, require( or import(" "$OFFENDERS"
fi

# Test 2: the check rejects each impure form (positive control)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
for bad in "import fs from 'node:fs';" 'import { x } from "node:path";' "const m = require('fs');" "const m = await import('x');"; do
  printf '%s\n' "$bad" > "$TMP/bad.mjs"
  if impure "$TMP/bad.mjs" >/dev/null; then
    pass "rejects: $bad"
  else
    fail "rejects: $bad"
  fi
done

# Test 3: an empty core dir plus one pure file passes
printf "export const a = 1;\nimport { b } from './b.mjs';\n" > "$TMP/pure.mjs"
if impure "$TMP/pure.mjs" >/dev/null; then
  fail "a pure file passes"
else
  pass "a pure file passes"
fi
if impure; then fail "an empty core dir passes"; else pass "an empty core dir passes"; fi

# uses_process FILE... : prints the code lines (not comment lines) that read process state.
PROC_RE='\bprocess\.(env|cwd|pid|platform|argv|exit)\b'
uses_process() {
  [[ $# -gt 0 ]] || return 1
  grep -nHE "$PROC_RE" "$@" 2>/dev/null | grep -vE '^[^:]+:[0-9]+:\s*(//|\*|/\*)'
}

# Test 4: the shipped cores and io-mod.mjs read no process state
OFFENDERS=$(uses_process "${CORE_FILES[@]}")
if [[ -z "$OFFENDERS" ]]; then
  pass "core/*.mjs and io-mod.mjs read no process.env/cwd/pid/platform/argv/exit"
else
  fail "core/*.mjs and io-mod.mjs read no process.env/cwd/pid/platform/argv/exit" "$OFFENDERS"
fi

# Test 5: the check rejects process state in code and lets a comment name it (positive control)
for bad in 'export function f(env = process.env) {}' 'const d = process.cwd();' 'if (process.platform === "win32") x();'; do
  printf '%s\n' "$bad" > "$TMP/proc.mjs"
  if uses_process "$TMP/proc.mjs" >/dev/null; then pass "rejects: $bad"; else fail "rejects: $bad"; fi
done
printf '%s\n' '// the entry passes process.env' ' * process.cwd() is the caller'"'"'s' > "$TMP/proc.mjs"
if uses_process "$TMP/proc.mjs" >/dev/null; then fail "a comment naming process.env passes"; else pass "a comment naming process.env passes"; fi

print_summary "core purity"
