#!/usr/bin/env bash
# Verify optional evaluation prerequisites in disposable directories.
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TMP="$(mktemp -d "${TMPDIR:-/tmp}/layout-eval-scaffold-XXXXXX")" || exit 1
trap 'rm -rf "$TMP"' EXIT

PASS=0
FAIL=0
pass() { echo "PASS: $1"; PASS=$((PASS + 1)); }
fail() { echo "FAIL: $1 -- $2"; FAIL=$((FAIL + 1)); }

check_skip() {
  local scenario="$1" source_var="$2" work="$TMP/$1"
  local output status
  mkdir "$work" || exit 1
  output="$(cd "$work" && env "$source_var=$TMP/missing" bash "$SCRIPT_DIR/evals/$scenario/place-files.sh" 2>&1)"
  status=$?
  if [ "$status" -eq 77 ] && [[ "$output" == SKIP:*"$source_var"* ]] &&
    [ -z "$(find "$work" -mindepth 1 -print -quit)" ]; then
    pass "$scenario skips with an actionable diagnostic and leaves the directory empty"
  else
    fail "$scenario expected a clean skip" "exit $status, $output"
  fi
}

check_skip codescout-system-box CODESCOUT_REPO
check_skip report-poc-old-layout REPORT_POC_REPO
check_skip fresh-repo-record CODESCOUT_REPO

# The fresh scenario also builds with an available dependency and a caller that normally signs commits.
source_fixture="$TMP/source"
work="$TMP/fresh-available"
mkdir -p "$source_fixture/tests" "$work" || exit 1
guard=test_box_verbs_write_only_through_the_door.py
printf 'def test_placeholder():\n    assert True\n' > "$source_fixture/tests/$guard"
output="$(cd "$work" && env CODESCOUT_REPO="$source_fixture" GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1 \
  GIT_CONFIG_COUNT=2 GIT_CONFIG_KEY_0=commit.gpgSign GIT_CONFIG_VALUE_0=true \
  GIT_CONFIG_KEY_1=gpg.program GIT_CONFIG_VALUE_1=/bin/false \
  bash "$SCRIPT_DIR/evals/fresh-repo-record/place-files.sh" 2>&1)"
status=$?
if [ "$status" -eq 0 ] && cmp -s "$source_fixture/tests/$guard" "$work/tests/$guard" &&
  [ "$(git -C "$work" rev-list --count HEAD)" = 1 ] && [ -z "$(git -C "$work" status --porcelain)" ]; then
  pass "fresh-repo-record builds its fixture with the available file"
else
  fail "fresh-repo-record did not build a clean one-commit fixture" "exit $status, $output"
fi

work="$TMP/invalid-source"
mkdir "$work" || exit 1
output="$(cd "$work" && env CODESCOUT_REPO="$source_fixture" bash "$SCRIPT_DIR/evals/codescout-system-box/place-files.sh" 2>&1)"
status=$?
if [ "$status" -ne 0 ] && [ "$status" -ne 77 ] && [[ "$output" != SKIP:* ]]; then
  pass "an existing directory that cannot be cloned reports a setup failure"
else
  fail "a clone failure must remain a setup failure" "exit $status, $output"
fi

echo "$PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
