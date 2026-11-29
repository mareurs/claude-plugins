#!/usr/bin/env bash
# Test for the layout of the tracker-hygiene skill: the long procedures live in references/,
# SKILL.md names each of them, does not name the migrating-trackers skill, and keeps a
# description that starts with "Use when". It also pins the archive-by-default rules
# (one archive batch from layout_inventory.py, D3/D8/D10 rows), the memory detector D13,
# the template's Archive batch table, and the size cap of SKILL.md.
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL="$SCRIPT_DIR/SKILL.md"
PASS=0; FAIL=0
pass() { echo "PASS: $1"; PASS=$((PASS+1)); }
fail() { echo "FAIL: $1 -- $2"; FAIL=$((FAIL+1)); }

for f in catalog-repair d10-distill d11-promotion supersedes memory-drift d9-refresh degradation; do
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
d9-refresh|Fabricating into a domain registry is the
degradation|a pinned-not-activated sweep silently runs at most half the detectors
catalog-repair|vanished_kept_ids
catalog-repair|439 of 457
NEEDLES

# Archive by default: the inventory script, the two archive reasons, one batch gate, box checks.
while IFS='|' read -r what needle; do
  grep -qF -- "$needle" "$SKILL" && pass "SKILL.md: $what" || fail "SKILL.md: $what" "missing: $needle"
done <<'NEEDLES'
Phase 2 runs the inventory script of box-layout|python3 <skill dir>/../box-layout/layout_inventory.py <repo> --json
Phase 2 relays each box's own check|codescout box <key> check
Phase 4 names the archive batch|archive batch
the archive batch is outside trust graduation|outside trust graduation
a real open entry goes to the bugs box first|codescout box bugs add
a bug-file template never moves|`status: template` is never moved
D13 points at its reference|references/memory-drift.md
the archive gate's default answer is archive|Per file: **archive** (the default), **reject** (one-line reason), **defer**
the per-entry answer is real or stale, for an approved file only|For a file approved for archive, each open entry is **real** or **stale**
a real entry is filed before its file moves|each `real` entry is filed in the bug home before its file moves
a rejected or deferred file files nothing|A rejected or deferred file has neither.
Phase 5 moves a file only after its real entries are filed|Each waits until that file's `real` entries are filed.
Phase 5 sends a D8 move through step 5c only|a D8 move only its step 5c
D3 and D10 split the rows, D2 keeps archived files|D3 takes the rows that are not `session-log`, D10 the `session-log` rows; a live file already
the catalog cross-check excludes docs/issues/|Exclude `docs/issues/` from this cross-check
no fallback names an all-individual table|else the starting table of the
Phase 4 gives the d10_extract.py call|python3 <skill dir>/d10_extract.py <log.md>
NEEDLES

row() { grep -E "^\| \*\*$1\*\* \|" "$SKILL"; }
row_has() {  # detector, needle, label
  row "$1" | grep -qF -- "$2" && pass "$3" || fail "$3" "row $1 lacks: $2"
}
row_has D3 'idle-no-reader' "D3 fires on idle-no-reader rows"
row_has D3 '| medium |' "D3 confidence is medium"
row_has D8 'terminal-status' "D8 is in the table and fires on terminal-status rows"
row_has D8 'docs/issues/archive/' "D8 moves to docs/issues/archive/"
row_has D8 'with its status and name unchanged, so only step 5c' "D8 keeps the status and name of a bug file"
row_has D10 '21 days' "D10 keeps the 21-day rule"
row_has D10 'the operator picks' "D10 distills only a log the operator picks"
row_has D13 '| memory-drift |' "D13 is in the table under its name"
row_has D13 '`references/memory-drift.md`' "the D13 row names its reference"

# One spelling of the skill directory placeholder in SKILL.md and the references.
if grep -lF '<skill-dir>' "$SKILL" "$SCRIPT_DIR"/references/*.md >/dev/null 2>&1; then
  fail "one spelling: <skill dir>" "$(grep -lF '<skill-dir>' "$SKILL" "$SCRIPT_DIR"/references/*.md | head -1)"
else pass "one spelling: <skill dir>"; fi

grep -qF 'a `defer` in the archive gate' "$SCRIPT_DIR/references/d10-distill.md" \
  && pass "d10-distill step 1 names the archive gate's defer" \
  || fail "d10-distill step 1 names the archive gate's defer" "missing"
grep -qF 'D3-style question' "$SCRIPT_DIR/references/d10-distill.md" \
  && fail "d10-distill no longer calls step 1 a D3-style question" "found" \
  || pass "d10-distill no longer calls step 1 a D3-style question"

grep -nE 'D8[^|]*v2|v2[^|]*D8|bug-file discipline is v2' "$SKILL" >/dev/null \
  && fail "SKILL.md no longer lists D8 as v2" "$(grep -nE 'D8[^|]*v2|v2[^|]*D8|bug-file discipline is v2' "$SKILL" | head -1)" \
  || pass "SKILL.md no longer lists D8 as v2"

MD="$SCRIPT_DIR/references/memory-drift.md"
for needle in 'memory_staleness' 'audit-doc-refs' '--no-emit-tracker' 'reviewed' 'box-layout' 'research/' 'rule (c) does not run'; do
  grep -qF -- "$needle" "$MD" 2>/dev/null && pass "memory-drift.md names $needle" \
    || fail "memory-drift.md names $needle" "missing"
done

TPL="$SCRIPT_DIR/references/tracker-hygiene-log-template.md"
grep -qF 'Archive batch' "$TPL" && pass "the sweep template has an Archive batch table" \
  || fail "the sweep template has an Archive batch table" "missing"
grep -qF '| path | reason | decision | open entries filed |' "$TPL" && pass "the Archive batch table has its columns" \
  || fail "the Archive batch table has its columns" "missing header"

SIZE=$(wc -c < "$SKILL")
[ "$SIZE" -le 15360 ] && pass "SKILL.md is at most 15360 bytes ($SIZE)" \
  || fail "SKILL.md is at most 15360 bytes" "$SIZE bytes"

DESC="$(sed -n 's/^description: //p' "$SKILL" | head -1)"
case "$DESC" in
  "Use when"*) pass "the description starts with 'Use when'" ;;
  *) fail "the description starts with 'Use when'" "$DESC" ;;
esac

echo "---"; echo "Passed: $PASS  Failed: $FAIL"
[ "$FAIL" = 0 ]
