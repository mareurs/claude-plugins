#!/usr/bin/env bash
# Colocated structural test for the box-layout skill. PHRASE-MATCHING: it proves the text names what
# it must (the survey calls, the findings, the plan contract), not that an agent follows it.
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL="$SCRIPT_DIR/SKILL.md"
PASS=0; FAIL=0
pass() { echo "PASS: $1"; PASS=$((PASS+1)); }
fail() { echo "FAIL: $1 -- $2"; FAIL=$((FAIL+1)); }

if [ ! -f "$SKILL" ]; then
  fail "skill exists" "no $SKILL"
  echo "$PASS passed, $FAIL failed"; exit 1
fi

FM=$(awk 'NR==1&&$0=="---"{f=1;next} f&&$0=="---"{exit} f{print}' "$SKILL")
echo "$FM" | grep -qx 'name: box-layout' && pass "frontmatter name" || fail "frontmatter name" "missing"
echo "$FM" | grep -Eq '^description: *"?Use when' && pass "description starts with 'Use when'" || fail "description" "does not start with 'Use when'"
SIZE=$(wc -c < "$SKILL")
[ "$SIZE" -lt 12288 ] && pass "SKILL.md is $SIZE bytes (< 12288)" || fail "size" "$SIZE bytes"

for needle in 'layout_inventory.py' 'codescout box --json' 'codescout box check' 'not_a_box' 'runtime/runtime' \
  'decision' 'Box layout YYYY-MM-DD' 'source | shape | target | reason' \
  'codescout box new runtime --title Runtime' '/.codescout/derived.db*'; do
  grep -qF -- "$needle" "$SKILL" && pass "names $needle" || fail "names $needle" "absent"
done

for finding in 'homeless records' 'unused box' 'misused box' 'redundant boxes' 'box candidate' 'no-box source' 'ledger in memory'; do
  grep -qF -- "$finding" "$SKILL" && pass "names finding: $finding" || fail "names finding: $finding" "absent"
done

# the target forms of the plan contract
for form in '<box>/<collection>' 'new:<template>' 'archive' 'no-box'; do
  grep -qF -- "$form" "$SKILL" && pass "names target form: $form" || fail "names target form: $form" "absent"
done

# the gate offers all three answers
grep -qF 'approve' "$SKILL" && grep -qF 'reject' "$SKILL" && grep -qF 'defer' "$SKILL" \
  && pass "gate names approve, reject and defer" || fail "gate" "approve, reject or defer absent"

# a path or skill that must not be named, except on a line that says it is never touched
for banned in 'migrating-trackers' 'docs/superpowers' 'docs/plans'; do
  bad=$(grep -nF -- "$banned" "$SKILL" | grep -viE 'never|not' || true)
  [ -z "$bad" ] && pass "names $banned only in a prohibition" || fail "names $banned" "$bad"
done
for banned in 'git add -A' 'git push'; do
  grep -qF -- "$banned" "$SKILL" && fail "does not name $banned" "found in SKILL.md" || pass "does not name $banned"
done

# the bootstrap order: the ignore line comes before the box new line
IGN=$(grep -nF '/.codescout/derived.db*' "$SKILL" | head -1 | cut -d: -f1)
NEW=$(grep -nF 'codescout box new runtime --title Runtime' "$SKILL" | head -1 | cut -d: -f1)
if [ -n "$IGN" ] && [ -n "$NEW" ] && [ "$IGN" -le "$NEW" ]; then
  pass "the ignore line ($IGN) comes before box new runtime ($NEW)"
else
  fail "bootstrap order" "ignore line '${IGN:-none}', box new line '${NEW:-none}'"
fi

echo "$PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
