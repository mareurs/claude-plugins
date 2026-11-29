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

for r in "$SCRIPT_DIR"/references/*.md; do
  b="$(basename "$r")"
  [ "$b" = migration.md ] && continue
  grep -q 'migrating-trackers' "$r" && fail "references/$b does not name migrating-trackers" "found" \
    || pass "references/$b does not name migrating-trackers"
done

# Each moved block: a distinctive phrase is absent from SKILL.md and present in its reference.
while IFS='|' read -r f needle; do
  grep -qF -- "$needle" "$SKILL" && fail "SKILL.md no longer holds the $f block" "found: $needle" \
    || pass "SKILL.md no longer holds the $f block"
  grep -qF -- "$needle" "$SCRIPT_DIR/references/$f.md" && pass "references/$f.md holds the $f block" \
    || fail "references/$f.md holds the $f block" "missing: $needle"
done <<'NEEDLES'
catalog-repair|### Why the sweep is invalid until then
supersedes|The direction is the trap
d10-distill|D10 distill-then-archive — the session-log decay policy
d11-promotion|D11 promotion-pointer drift — check the target, never the entry
NEEDLES

DESC="$(sed -n 's/^description: //p' "$SKILL" | head -1)"
case "$DESC" in
  "Use when"*) pass "the description starts with 'Use when'" ;;
  *) fail "the description starts with 'Use when'" "$DESC" ;;
esac

echo "---"; echo "Passed: $PASS  Failed: $FAIL"
[ "$FAIL" = 0 ]
