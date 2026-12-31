#!/usr/bin/env bash
# tests/test-run-all-tier.sh — run-all.sh leaves out the optional tier, says so, and runs it on request.
#
# WHY THIS EXISTS. The optional tier (slow suites, see TIER_PATTERNS in run-all.sh) is the one place
# where a suite is left out on purpose. An exclusion nobody sees reads as coverage, and an agent that
# changed the matching code must learn from the output which suite to run. So the runner must (1) not
# run a tier suite by default, (2) print each skipped group with the reason to run it, (3) run every
# suite with CS_TEST_ALL=1, and (4) not let the tier hide a failing suite of the default set.
#
# HOW IT TESTS. Like test-run-all-nested-skip.sh: it copies the REAL run-all.sh into a throwaway
# tree and plants tiny suites at paths that match the tier patterns, so no real suite runs.
set -uo pipefail
# A plain run must be plain: release.sh exports CS_TEST_ALL=1, and it would reach every "plain" run below.
unset CS_TEST_ALL

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=lib/runtime-shims.sh
. "$REPO/tests/lib/runtime-shims.sh"
PASS=0
FAIL=0
ok()   { echo "  PASS: $1"; PASS=$((PASS + 1)); }
fail() { echo "  FAIL: $1"; FAIL=$((FAIL + 1)); }

TMP="$(mktemp -d "${TMPDIR:-/tmp}/run-all-tier-XXXXXX")"
trap 'rm -rf "$TMP"' EXIT
# The wake probe runs only above the runtime floor, so the versions must not be those of the host.
make_runtime_shims "$TMP/shims" 22.0.0 3.12.0
export PATH="$TMP/shims:$PATH"

make_tree() {
  local root="$1"
  mkdir -p "$root/tests" "$root/scripts" "$root/effort-steering/core" "$root/harnesses/opencode/tests" "$root/buddy/skills/one/tests" \
    "$root/harnesses/pi/tests" "$root/codescout-companion/background-wake" "$root/codescout-companion/node_modules/ws" "$root/tools"
  cp "$REPO/tests/run-all.sh" "$root/tests/run-all.sh"
  printf '#!/bin/bash\nexit 0\n' > "$root/scripts/check-hooks-installed.sh"
  printf '#!/bin/bash\necho RAN_DEFAULT\n' > "$root/tests/test-default.sh"
  printf '#!/bin/bash\necho RAN_SKILL_LEGALITY\n' > "$root/tests/test-skill-call-legality.sh"
  printf '#!/bin/bash\necho RAN_OPENCODE\n' > "$root/harnesses/opencode/tests/test-opencode-adapter.sh"
  printf '#!/bin/bash\necho RAN_BUDDY_SKILL\n' > "$root/buddy/skills/one/tests/test-one.sh"
  echo "console.log('RAN_PI');" > "$root/harnesses/pi/tests/test-one.mjs"
  echo "console.log('RAN_WAKE_PROBE');" > "$root/tools/probe-one.test.mjs"
  # The release runner does not run effort-steering: its suites are not discovered, in a plain or an ALL run.
  echo "console.log('RAN_EFFORT');" > "$root/effort-steering/core/one.test.mjs"
}

echo "── run-all.sh optional tier ──"

# 1. A plain run executes the default suite and none of the tier.
T1="$TMP/plain"; make_tree "$T1"
OUT="$(bash "$T1/tests/run-all.sh" 2>&1)"; RC=$?
[ "$RC" -eq 0 ] && ok "plain run exits 0" || fail "plain run exits 0 (rc=$RC)"
[[ "$OUT" == *RAN_DEFAULT* ]] && ok "the default suite runs" || fail "the default suite did not run"
[[ "$OUT" == *RAN_BUDDY_SKILL* ]] && ok "a suite of a buddy skill runs" || fail "a suite of a buddy skill did not run"
for m in RAN_PI RAN_WAKE_PROBE; do
  [[ "$OUT" == *"$m"* ]] && ok "the suite $m runs" || fail "the suite $m did not run"
done
for m in RAN_SKILL_LEGALITY RAN_OPENCODE; do
  [[ "$OUT" != *"$m"* ]] && ok "tier suite $m is left out" || fail "tier suite $m ran in a plain run"
done
[[ "$OUT" != *RAN_EFFORT* ]] && ok "an effort-steering suite is not run" || fail "an effort-steering suite ran in a plain run"

# 2. Each skipped group is printed, with its reason and the way to run it.
for want in "1 suite(s) SKIPPED, not passed: tests/test-skill-call-legality.sh" \
            "1 suite(s) SKIPPED, not passed: harnesses/opencode/tests/test-opencode-adapter.sh" \
            "Run them if you edited the tool calls a skill shows" \
            "CS_TEST_ALL=1 tests/run-all.sh"; do
  [[ "$OUT" == *"$want"* ]] && ok "output says: $want" || fail "output lacks: $want"
done

# 3. CS_TEST_ALL=1 runs everything and prints no skip note.
OUT3="$(CS_TEST_ALL=1 bash "$T1/tests/run-all.sh" 2>&1)"; RC3=$?
[ "$RC3" -eq 0 ] && ok "CS_TEST_ALL=1 run exits 0" || fail "CS_TEST_ALL=1 run exits 0 (rc=$RC3)"
for m in RAN_DEFAULT RAN_SKILL_LEGALITY RAN_OPENCODE; do
  [[ "$OUT3" == *"$m"* ]] && ok "CS_TEST_ALL=1 runs $m" || fail "CS_TEST_ALL=1 did not run $m"
done
[[ "$OUT3" != *RAN_EFFORT* ]] && ok "CS_TEST_ALL=1 does not run an effort-steering suite" || fail "CS_TEST_ALL=1 ran an effort-steering suite"
[[ "$OUT3" != *"SKIPPED, not passed: tests/test-skill-call-legality.sh"* ]] \
  && ok "CS_TEST_ALL=1 prints no tier skip note" || fail "CS_TEST_ALL=1 still prints the tier skip note"
[[ "$OUT3" != *"All of them: CS_TEST_ALL=1"* ]] \
  && ok "CS_TEST_ALL=1 prints no 'All of them' hint" || fail "CS_TEST_ALL=1 prints the 'All of them' hint with nothing skipped"

# 4. A failing tier suite fails an ALL run; a failing default suite fails a plain run.
T4="$TMP/tier-fail"; make_tree "$T4"
printf '#!/bin/bash\nexit 1\n' > "$T4/tests/test-skill-call-legality.sh"
CS_TEST_ALL=1 bash "$T4/tests/run-all.sh" >/dev/null 2>&1; RC4=$?
[ "$RC4" -ne 0 ] && ok "a failing tier suite fails a CS_TEST_ALL=1 run" || fail "a failing tier suite passed a CS_TEST_ALL=1 run"
T5="$TMP/default-fail"; make_tree "$T5"
printf '#!/bin/bash\nexit 1\n' > "$T5/tests/test-default.sh"
bash "$T5/tests/run-all.sh" >/dev/null 2>&1; RC5=$?
[ "$RC5" -ne 0 ] && ok "a failing default suite fails a plain run" || fail "a failing default suite passed a plain run"

# 5. --list shows what a plain run executes.
LIST="$(bash "$T1/tests/run-all.sh" --list)"
[[ "$LIST" == *test-default.sh* && "$LIST" != *test-skill-call-legality.sh* ]] \
  && ok "--list omits the tier" || fail "--list does not match a plain run: $LIST"

# 6. A plain run that left no tier suite out prints no hint: the hint names suites that were skipped.
T6="$TMP/no-tier"; make_tree "$T6"
rm -f "$T6/tests/test-skill-call-legality.sh" "$T6/harnesses/opencode/tests/test-opencode-adapter.sh"
OUT6="$(bash "$T6/tests/run-all.sh" 2>&1)"; RC6=$?
[ "$RC6" -eq 0 ] && ok "a plain run with no tier suite exits 0" || fail "a plain run with no tier suite exits 0 (rc=$RC6)"
[[ "$OUT6" != *"SKIPPED"* ]] && ok "no tier suite present: no SKIPPED line" || fail "a SKIPPED line appears with no tier suite present"
[[ "$OUT6" != *"All of them: CS_TEST_ALL=1"* ]] \
  && ok "no tier suite present: no 'All of them' hint" || fail "the 'All of them' hint appears with no tier suite skipped"

# 7. Fixture commits should work without the workstation's signing agent.
T7="$TMP/git-config"; make_tree "$T7"
cat > "$T7/gitconfig" <<'EOF'
[commit]
    gpgSign = true
[gpg]
    program = /bin/false
EOF
cat > "$T7/tests/test-default.sh" <<'EOF'
#!/bin/bash
set -euo pipefail
repo="${BASH_SOURCE[0]%/*}/fixture"
git init -q "$repo"
git -C "$repo" -c user.name=Fixture -c user.email=fixture@example.invalid commit -q --allow-empty -m fixture
test "$(git -C "$repo" config --get fixture.marker)" = preserved
EOF
OUT7="$(GIT_CONFIG_GLOBAL="$T7/gitconfig" GIT_CONFIG_NOSYSTEM=1 \
  GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=fixture.marker GIT_CONFIG_VALUE_0=preserved \
  bash "$T7/tests/run-all.sh" 2>&1)"; RC7=$?
[ "$RC7" -eq 0 ] \
  && ok "fixture commits avoid host signing and preserve inherited Git config pairs" \
  || fail "fixture commit or inherited Git config failed (rc=$RC7): $OUT7"
[ "$(git config --file "$T7/gitconfig" --bool commit.gpgSign)" = true ] \
  && ok "the runner leaves the host Git config file untouched" \
  || fail "the runner changed the host Git config file"

echo "  ── run-all tier: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
