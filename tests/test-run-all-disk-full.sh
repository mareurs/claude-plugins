#!/usr/bin/env bash
# tests/test-run-all-disk-full.sh: run-all.sh names a full disk beside the suites it failed.
#
# On 2026-12-27 a full /tmp showed as three failed suites after 9 minutes, and the cause stood only deep in the log.
# The hint is a NOTICE: it changes neither the exit code nor the failed list, and it needs no disk space itself.
#
# Same shape as test-run-all-deps-notice.sh: a copy of the REAL run-all.sh in a throwaway tree.
set -uo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PASS=0
FAIL=0
check() { # check <label> <command...>
  local label="$1"; shift
  if "$@"; then echo "  PASS: $label"; PASS=$((PASS + 1)); else echo "  FAIL: $label"; FAIL=$((FAIL + 1)); fi
}
has()   { printf '%s\n' "$OUT" | grep -qF -- "$1"; }
lacks() { ! has "$1"; }

TMP="$(mktemp -d "${TMPDIR:-/tmp}/run-all-disk-XXXXXX")"
trap 'rm -rf "$TMP"' EXIT

# suite <tree> <name> <body>
suite() { printf '#!/bin/bash\n%s\n' "$3" > "$1/tests/$2"; }
make_tree() {
  mkdir -p "$1/tests" "$1/scripts"
  cp "$REPO/tests/run-all.sh" "$1/tests/run-all.sh"
  printf '#!/bin/bash\nexit 0\n' > "$1/scripts/check-hooks-installed.sh"
}
run() { OUT="$(env -u CS_TEST_SKIP bash "$1/tests/run-all.sh" 2>&1)"; RC=$?; }

echo "── run-all.sh full-disk notice ──"

# 1. Each wording of a full disk: bash and coreutils (quota, space), node (ENOSPC, and EDQUOT, which node cannot name).
T1="$TMP/full"; make_tree "$T1"
suite "$T1" test-a-quota.sh  'echo "write error: Disk quota exceeded" >&2; exit 1'
suite "$T1" test-b-space.sh  'echo "cp: error writing: No space left on device"; exit 1'
suite "$T1" test-c-node.sh   'echo "Error: ENOSPC: no space left on device, write"; exit 1'
suite "$T1" test-d-edquot.sh 'echo "Error: Unknown system error -122: Unknown system error -122, write"; exit 1'
suite "$T1" test-e-other.sh  'echo "assertion failed"; exit 1'
suite "$T1" test-f-pass.sh   'echo "a passing test of: No space left on device"; exit 0'
run "$T1"
check "the run still fails" test "$RC" -eq 1
check "the failed list is whole" has "✗ Failed suites: test-a-quota.sh test-b-space.sh test-c-node.sh test-d-edquot.sh test-e-other.sh"
check "the notice names the full-disk suites, not the other failure and not the passing one" \
  has "The disk was full in: test-a-quota.sh test-b-space.sh test-c-node.sh test-d-edquot.sh."
check "output of a suite still reaches the log (stdout)" has "assertion failed"
check "output of a suite still reaches the log (stderr)" has "write error: Disk quota exceeded"

# 2. A failure for another reason: no notice.
T2="$TMP/other"; make_tree "$T2"
suite "$T2" test-a.sh 'echo "assertion failed"; exit 1'
run "$T2"
check "another failure: the run fails" test "$RC" -eq 1
check "another failure: no notice" lacks "The disk was full"

# 3. All pass: exit 0, no notice.
T3="$TMP/pass"; make_tree "$T3"
suite "$T3" test-a.sh 'echo "No space left on device"; exit 0'
run "$T3"
check "all pass: exit 0" test "$RC" -eq 0
check "all pass: no notice" lacks "The disk was full"

echo "  ── run-all full-disk notice: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
