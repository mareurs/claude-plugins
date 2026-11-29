#!/usr/bin/env bash
# Test for the layout of the tracker-hygiene skill: the long procedures live in references/,
# SKILL.md names each of them, does not name the migrating-trackers skill, and keeps a
# description that starts with "Use when".
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL="$SCRIPT_DIR/SKILL.md"
PASS=0; FAIL=0
pass() { echo "PASS: $1"; PASS=$((PASS+1)); }
fail() { echo "FAIL: $1 -- $2"; FAIL=$((FAIL+1)); }

for f in catalog-repair d10-distill d11-promotion supersedes; do
  [ -f "$SCRIPT_DIR/references/$f.md" ] && pass "references/$f.md exists" \
    || fail "references/$f.md exists" "missing file"
  grep -q "references/$f.md" "$SKILL" && pass "SKILL.md names references/$f.md" \
    || fail "SKILL.md names references/$f.md" "no pointer"
done

grep -q 'migrating-trackers' "$SKILL" && fail "SKILL.md does not name migrating-trackers" "found" \
  || pass "SKILL.md does not name migrating-trackers"

DESC="$(sed -n 's/^description: //p' "$SKILL" | head -1)"
case "$DESC" in
  "Use when"*) pass "the description starts with 'Use when'" ;;
  *) fail "the description starts with 'Use when'" "$DESC" ;;
esac

echo "---"; echo "Passed: $PASS  Failed: $FAIL"
[ "$FAIL" = 0 ]
