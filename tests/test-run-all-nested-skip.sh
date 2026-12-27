#!/usr/bin/env bash
# tests/test-run-all-nested-skip.sh — run-all.sh keeps its guards: an empty population is an error, and a skip applies to its own runner.
#
# WHY THIS EXISTS. Two guards of run-all.sh are easy to lose and silent when lost:
#   1. The empty-population guard. A runner that discovers zero suites must fail, not print "All suites passed".
#   2. CS_TEST_SKIP applies to the outer runner only. A suite that launches a nested run-all.sh must not
#      see the skip list (a nested runner would stop on a name it does not hold).
#
# HOW IT TESTS. It copies the REAL run-all.sh into a throwaway tree (so SCRIPT_DIR resolves there and the
# real suites never run) and plants tiny suites.
set -uo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PASS=0
FAIL=0
ok()   { echo "  PASS: $1"; PASS=$((PASS + 1)); }
fail() { echo "  FAIL: $1"; FAIL=$((FAIL + 1)); }

TMP="$(mktemp -d "${TMPDIR:-/tmp}/run-all-nested-skip-XXXXXX")"
trap 'rm -rf "$TMP"' EXIT

# make_tree <dir>: a minimal repo layout around a copy of the real runner, with one passing suite.
make_tree() {
  local root="$1"
  mkdir -p "$root/tests" "$root/scripts"
  cp "$REPO/tests/run-all.sh" "$root/tests/run-all.sh"
  printf '#!/bin/bash\nexit 0\n' > "$root/scripts/check-hooks-installed.sh"
  printf '#!/bin/bash\necho RAN_DEFAULT\n' > "$root/tests/test-default.sh"
}

echo "── run-all.sh guards ──"

# 1. A tree with no suites is an error, not a pass.
T1="$TMP/empty"; mkdir -p "$T1/tests" "$T1/scripts"
cp "$REPO/tests/run-all.sh" "$T1/tests/run-all.sh"
printf '#!/bin/bash\nexit 0\n' > "$T1/scripts/check-hooks-installed.sh"
OUT1="$(bash "$T1/tests/run-all.sh" 2>&1)"; RC1=$?
[ "$RC1" -ne 0 ] && echo "$OUT1" | grep -q "no test suites discovered" \
  && ok "zero discovered suites is an error, not a pass" \
  || fail "zero discovered suites is an error, not a pass (rc=$RC1)"

# 2. A skip applies to its runner, even when a suite launches a nested runner.
T2="$TMP/inner"; make_tree "$T2"
T3="$TMP/nested"; make_tree "$T3"
printf 'exit 99\n' > "$T3/tests/test-outer-only.sh"
printf 'bash %q && echo RAN_NESTED\n' "$T2/tests/run-all.sh" > "$T3/tests/test-nested.sh"
OUT3="$(CS_TEST_SKIP=test-outer-only.sh bash "$T3/tests/run-all.sh" 2>&1)"; RC3=$?
[ "$RC3" -eq 0 ] && [[ "$OUT3" == *"RAN_NESTED"* && "$OUT3" == *"test-outer-only.sh — SKIPPED via CS_TEST_SKIP"* ]] \
  && ok "outer skip applies without leaking into the nested runner" \
  || fail "outer skip applies without leaking into the nested runner (rc=$RC3): $OUT3"

# 3. The runner survives an edit of its own file: another session may rewrite run-all.sh in place while a
# release runs it for minutes, and bash reads a script piece by piece.
T4="$TMP/edited"; make_tree "$T4"
cat > "$T4/tests/test-a-edit.sh" <<'EDIT'
f="$(dirname "$0")/run-all.sh"
{ head -n 3 "$f"; printf '# %0125d\n' 0; tail -n +4 "$f"; } > "$f.new"
cat "$f.new" > "$f"   # in place: the same inode, longer by 127 bytes
EDIT
OUT4="$(bash "$T4/tests/run-all.sh" 2>&1)"; RC4=$?
[ "$RC4" -eq 0 ] && [[ "$OUT4" == *"RAN_DEFAULT"* && "$OUT4" == *"All suites passed"* ]] \
  && ok "an edit of run-all.sh during its run does not stop it" \
  || fail "an edit of run-all.sh during its run does not stop it (rc=$RC4): $(echo "$OUT4" | tail -3)"

echo "  ── run-all guards: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
