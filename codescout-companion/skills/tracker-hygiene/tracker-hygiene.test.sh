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

for f in catalog-repair d7-entry-defects d10-distill d11-promotion supersedes memory-drift degradation layout-notes; do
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
d7-entry-defects|Renumber the entry
d10-distill|D10 distill-then-archive — the session-log decay policy
d11-promotion|D11 promotion-pointer drift — check the target, never the entry
degradation|a pinned-not-activated sweep silently runs at most half the detectors
catalog-repair|vanished_kept_ids
catalog-repair|439 of 457
catalog-repair|A derived-index checkout has no
catalog-repair|### Phase 2 citation graph
NEEDLES

# Archive by default: the inventory script, the two archive reasons, one batch gate, box checks.
while IFS='|' read -r what needle; do
  grep -qF -- "$needle" "$SKILL" && pass "SKILL.md: $what" || fail "SKILL.md: $what" "missing: $needle"
done <<'NEEDLES'
Phase 2 runs the inventory script of box-layout|python3 <skill dir>/../box-layout/layout_inventory.py <repo> --json
Phase 2 relays each collection's own check by address|codescout box <address> check
Phase 2 names the address|its `address`
the card sentence names the address, not a key|(`codescout box <address>` prints a box's statuses, fields and rules
the Convention row names a typed collection's verbs|prints its type and natural verbs
Phase 4 names the archive batch|archive batch
the archive batch is outside trust graduation|outside trust graduation
the archive gate names the finding owner reference|references/finding-owner.md
a bug-file template is never archived|`status: template` is never archived
D13 points at its reference|references/memory-drift.md
the archive gate's default answer is archive|Per file: **archive** (the default), **reject** (one-line reason), **defer**
the per-entry answer is real or stale, for an approved file only|For a file approved for archive, each open entry is **real** or **stale**
a real entry is filed before its file moves|each `real` entry is filed in the bug home before its file moves
a rejected or deferred file files nothing|A rejected or deferred file has neither.
Phase 5 moves a file only after its real entries are filed|Each waits until that file's `real` entries are filed.
Phase 5 sends a D8 move through step 5c only|a D8 move only its step 5c
D3 and D10 split the rows, D2 keeps archived files|D3 takes the rows that are not `session-log`, D10 the `session-log` rows; a live file already
the catalog cross-check excludes docs/issues/|Exclude `docs/issues/` from this cross-check
no fallback names an all-individual table|with none, the starting table of the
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
row_has D14 '| instruction-surface drift |' "D14 is in the table under its name"
row_has D14 '`references/instruction-drift.md`' "the D14 row names its reference"
row_has D15 '| layout-note |' "D15 is in the table under its name"
row_has D15 '`references/layout-notes.md`' "the D15 row names its reference"
row_has D15 '| high |' "D15 confidence is high"

LN="$SCRIPT_DIR/references/layout-notes.md"
for needle in 'box-layout' 'layout_notes' 'codescout box check --json' 'writes no move and no record' 'declared: the layout of `codescout box --json`'; do
  grep -qF -- "$needle" "$LN" 2>/dev/null && pass "layout-notes.md names $needle" \
    || fail "layout-notes.md names $needle" "missing"
done
grep -qF -- '`codescout box check --json`: relay `layout_notes` as printed; the move belongs to `box-layout`.' "$SKILL" \
  && pass "Phase 2 relays layout_notes of codescout box check --json" \
  || fail "Phase 2 relays layout_notes of codescout box check --json" "missing"
grep -qF -- 'D11, D13, D14, D15 and D16 run every sweep.' "$SKILL" && pass "D15 and D16 run every sweep" \
  || fail "D15 and D16 run every sweep" "missing"
row_has D16 '| stale-collection |' "D16 is in the table under its name"
row_has D16 '`d16_collections.py`' "the D16 row names its script"
row_has D16 'never close on age alone' "D16 verifies each entry before it closes one"
row_has D16 '`references/d16-collections.md`' "the D16 row names its reference"
row_has D16 '| low, by design |' "D16 confidence is low, by design"
grep -qF -- '`python3 <skill dir>/d16_collections.py <repo>`' "$SKILL" \
  && pass "Phase 2 gives the d16_collections.py call" || fail "Phase 2 gives the d16_collections.py call" "missing"
for needle in 'Age is a signal, never proof' 'Verify an entry before you propose a verdict' 'One gate per collection' 'find its host first' \
  '`close … promoted` writes no `**Promoted to:**` line' 'needs the files staged'; do
  grep -qF -- "$needle" "$SCRIPT_DIR/references/d16-collections.md" 2>/dev/null \
    && pass "d16-collections.md says: $needle" || fail "d16-collections.md says: $needle" "missing"
done
grep -qF -- '- **Citation graph:** `references/catalog-repair.md`, § Phase 2 citation graph.' "$SKILL" \
  && pass "Phase 2 points to the citation graph section of catalog-repair.md by its heading" \
  || fail "Phase 2 points to the citation graph section of catalog-repair.md by its heading" "missing"
grep -qF -- 'across sweeps (§ Comparing `counts.dangling` across sweeps).' "$SCRIPT_DIR/references/catalog-repair.md" \
  && pass "catalog-repair.md names the counts.dangling section by its heading" \
  || fail "catalog-repair.md names the counts.dangling section by its heading" "missing"
if grep -qF -- 'last section' "$SKILL" "$SCRIPT_DIR/references/catalog-repair.md"; then
  fail "no 'last section' pointer" "a section is named by position, not by its heading"
else
  pass "no 'last section' pointer"
fi
# one spelling of the hygiene box call: the address comes from the template
if grep -qF -- 'hygiene-box codescout/hygiene' "$SKILL" "$SCRIPT_DIR/references/migration.md" "$SCRIPT_DIR/references/tracker-hygiene-log-template.md"; then
  fail "one spelling of box new hygiene-box" "an address follows hygiene-box"
else
  pass "one spelling of box new hygiene-box (no address)"
fi
# D15: approve means the operator runs box-layout after the sweep; Phase 5 applies nothing for D15
grep -qF -- 'approve: the sweep entry lists the note and the operator runs `box-layout` after the sweep; Phase 5 applies nothing for D15.' "$LN" 2>/dev/null \
  && pass "layout-notes.md says what approve means for D15" \
  || fail "layout-notes.md says what approve means for D15" "missing"
# D15 skips a known note: the call, the definition, the status rules, the streak rule
ln_has() {  # needle, label
  grep -qF -- "$1" "$LN" 2>/dev/null && pass "$2" || fail "$2" "layout-notes.md lacks: $1"
}
ln_has 'codescout box codescout/layout list --all --decision rejected --finding layout-note' "layout-notes.md gives the exact call with --all"
ln_has 'A known note is not a finding' "layout-notes.md: a known note is not a finding"
ln_has 'does not count toward the streak' "layout-notes.md: a known note does not count toward the streak"
ln_has 'prints it as one line' "layout-notes.md: the sweep prints a known note as one line"
ln_has 'A note is known when every collection address it names has a `layout-note` row with `decision` `rejected`.' "layout-notes.md defines a known note"
ln_has 'A deferred row is never known.' "layout-notes.md: a deferred row is never known"
ln_has 'A row with status `dropped` is not a rejection that stands: skip it.' "layout-notes.md: a dropped row is skipped"
ln_has 'A row closed `mined` still makes its note known.' "layout-notes.md: a mined row still makes a note known"
ln_has 'With no `codescout/layout` collection, no note is known: skip the call' "layout-notes.md: with no layout collection no note is known and the call is skipped"
ln_has '`layout_notes` that are all known is no finding.' "layout-notes.md: all-known layout_notes is no finding"
ln_has '`known: <note> rejected <date> [[key]]`' "layout-notes.md: the line format of a known note"
ln_has 'relays each note that is not known as printed' "layout-notes.md: the sweep relays each note that is not known as printed"
row_has D15 'a note that is not known' "the D15 row fires on a note that is not known"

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

# migration.md: the `box new` step stops on the binary's warning (other changes in .gitignore are never committed).
MIG="$SCRIPT_DIR/references/migration.md"
GUARD=$(grep -nF '`warning: .gitignore also holds changes no commit has`' "$MIG" | head -1 | cut -d: -f1)
BOXNEW=$(grep -nF 'codescout box new <skill dir>/hygiene-box --title "Tracker hygiene sweeps"' "$MIG" | head -1 | cut -d: -f1)
if [ -n "$GUARD" ] && [ -n "$BOXNEW" ] && [ "$GUARD" -gt "$BOXNEW" ]; then
  pass "migration.md: the .gitignore warning ($GUARD) follows box new ($BOXNEW)"
else
  fail "migration.md guard order" "guard '${GUARD:-none}', box new '${BOXNEW:-none}'"
fi
flat() { tr '\n' ' ' < "$1" | tr -s ' '; }
MIG_FLAT="$(flat "$MIG")"; SKILL_FLAT="$(flat "$SKILL")"
mig_has() { case "$MIG_FLAT" in *"$1"*) pass "migration.md: $2" ;; *) fail "migration.md: $2" "missing: $1" ;; esac; }
skill_has() { case "$SKILL_FLAT" in *"$1"*) pass "SKILL.md: $2" ;; *) fail "SKILL.md: $2" "missing: $1" ;; esac; }
mig_has 'When it prints `warning: .gitignore also holds changes no commit has`, stop and tell the operator' "other .gitignore changes stop the run"
case "$MIG_FLAT" in *derived.db*) fail "migration.md: names no ignore line" "it does" ;; *) pass "migration.md: names no ignore line" ;; esac
skill_has 'read `references/migration.md` first: it makes the box and retires the old log' "Phase 1 sends a missing box and an old log to migration.md"

# A note about the skill belongs to the repository that develops the skill, never to a project's hygiene box.
skill_has 'is a friction of the repository that develops the skill, never an entry of this project'"'"'s hygiene box' "a note about the skill has one owner"
skill_has 'search its `quality/frictions` first' "the owner is searched before a note is filed"
skill_has 'write there only after the operator'"'"'s yes' "a note in another repository needs the operator's yes"
if grep -rnE --include='*.md' --include='*.py' -e '--kind meta|`meta`' "$SKILL" "$SCRIPT_DIR/references" "$SCRIPT_DIR/hygiene-box" >/dev/null; then
  fail "no text files a meta entry" "$(grep -rnE --include='*.md' --include='*.py' -e '--kind meta|`meta`' "$SKILL" "$SCRIPT_DIR/references" "$SCRIPT_DIR/hygiene-box" | head -1)"
else pass "no text files a meta entry"; fi

# The detectors use what a tool already computed: the doctor's rows (D7) and the inventory's sizes (D12).
for c in entry_defined_twice validity_unparseable cited_prefix_with_no_definer entry_conditional_past_due; do
  row_has D7 "$c" "D7 reads the doctor check $c"
done
row_has D7 'a prefix can be prose' "D7 reads the line before it calls a prefix undefined"
row_has D7 'an inventory row has `defects`' "D7 takes the defects of the inventory"
row_has D7 'ask whose edit it is' "D7 does not commit a peer's edit"
for c in entry_defined_twice validity_unparseable cited_prefix_with_no_definer entry_conditional_past_due 'line N' uncommitted; do
  grep -qF "| \`$c\`" "$SCRIPT_DIR/references/d7-entry-defects.md" && pass "d7-entry-defects.md repairs $c" \
    || fail "d7-entry-defects.md repairs $c" "no row"
done
row_has D3 'a commit over many trackers is no work' "D3 says what the idle clock leaves out"
row_has D4 'repair the script' "D4 repairs the script that writes a generated file"
row_has D11 'no destination named' "D11 fires on a promoted status that names no place"
row_has D7 'leave the file out of the sweep until it is committed' "a sweep does not move a file with an open edit"
row_has D11 'in a field or in prose' "D11 reads a promotion claim written in prose"
skill_has "read the tracker index once and run one \`git grep\`" "a finding is checked once for a reason before it is shown"
skill_has 'the operator still decides' "a reason does not drop the finding"
# Run the search that the reference gives: it finds the bare field and a claim in prose, not the archive.
PR_TMP=$(mktemp -d); mkdir -p "$PR_TMP/docs/trackers/archive"
printf '%s\n' '**Promoted-to:** docs/x.md § Rule' '**Promote-when:** twice. REACHED, written to memory' \
  '**Status:** open, landed 2026-01-01' 'Promoted into `CLAUDE.md` § Tests' '**Promoted to:** docs/y.md' \
  '**Status:** open' '**Promote-when:** seen twice' > "$PR_TMP/docs/trackers/t.md"
cp "$PR_TMP/docs/trackers/t.md" "$PR_TMP/docs/trackers/archive/a.md"
git -C "$PR_TMP" init -q && git -C "$PR_TMP" add docs
PR_CMD="$(grep -m1 '^git grep' "$SCRIPT_DIR/references/d11-promotion.md")"
PR_GOT="$(cd "$PR_TMP" && bash -c "$PR_CMD" | cut -d: -f1,2 | tr '\n' ' ')"
PR_WANT="$(printf 'docs/trackers/t.md:%s ' 1 2 3 4 5)"
[ "$PR_GOT" = "$PR_WANT" ] && pass "d11-promotion.md: its search finds each form of a claim" \
  || fail "d11-promotion.md: its search finds each form of a claim" "got $PR_GOT"
rm -rf "$PR_TMP"
for needle in 'how many carry `Promoted-to:`' 'never `docs/boxes/`'; do
  grep -qF -- "$needle" "$SCRIPT_DIR/references/d11-promotion.md" && pass "d11-promotion.md: $needle" \
    || fail "d11-promotion.md: $needle" "missing"
done
grep -qF '**Promotions (D11):**' "$TPL" && pass "the sweep template counts the promotion claims" \
  || fail "the sweep template counts the promotion claims" "missing"
grep -qF 'quality/frictions add --kind friction --severity low' "$SCRIPT_DIR/references/finding-owner.md" \
  && pass "finding-owner.md gives the call for a note about the skill" || fail "finding-owner.md gives the call for a note about the skill" "missing"
row_has D12 '`bytes` ≥ 150000 or `records` ≥ 300' "D12 reads the sizes of the inventory"
[ ! -e "$SCRIPT_DIR/d12_sizes.py" ] && pass "one size measure: no d12_sizes.py" || fail "one size measure: no d12_sizes.py" "still there"
row_has D1 'An untracked or ignored file is no finding' "D1 leaves a local file out of a published index"
row_has D2 'joins the archive batch' "a D2 move into the archive shows its open entries"
skill_has 'archive moves, then the other edits, then the index, once, against the final paths' "Phase 5 has one order of edits"
skill_has 'judge D3 and D10 by the `days_idle` of Phase 2' "the sweep's own edits do not reset the idle clock"
skill_has 'tracker table in `CLAUDE.md` or `AGENTS.md`' "the index can live in the agent file"
for d in D1 D2 D3 D4 D5 D7 D8 D10 D11 D12 D13 D14 D15 D16; do
  [ "$(grep -cE "^\| $d " "$TPL")" = 2 ] && pass "$d is in the trust table and in the sweep table" \
    || fail "$d is in the trust table and in the sweep table" "$(grep -cE "^\| $d " "$TPL") rows"
done

# D9 (augmentation freshness) rests on the `doc` action `list_stale`, which no binary has. No text names the
# detector or the action. Paired: D10, the row after it, stays, so deleting the whole table fails too.
if grep -rnE 'D9|list_stale|d9-refresh' "$SKILL" "$SCRIPT_DIR"/references >/dev/null; then
  fail "no D9 detector and no list_stale action" "$(grep -rnE 'D9|list_stale|d9-refresh' "$SKILL" "$SCRIPT_DIR"/references | head -1)"
else pass "no D9 detector and no list_stale action"; fi
[ ! -e "$SCRIPT_DIR/references/d9-refresh.md" ] && pass "references/d9-refresh.md is gone" || fail "references/d9-refresh.md is gone" "still there"
grep -qF '| **D10** |' "$SKILL" && grep -qF '| D10 session-log-decay |' "$SCRIPT_DIR/references/tracker-hygiene-log-template.md" \
  && pass "D10 stays in the table and in the sweep template" || fail "D10 stays in the table and in the sweep template" "missing"
grep -qF 'callable all the same' "$SKILL" && fail "no claim that list_stale is callable" "found" || pass "no claim that list_stale is callable"
while IFS='|' read -r file what needle; do
  grep -qF -- "$needle" "$SCRIPT_DIR/$file" && pass "$file: $what" || fail "$file: $what" "missing: $needle"
done <<'NEEDLES'
SKILL.md|doc and librarian are reached from a shell|`doc(...)` and `librarian(...)` below are shell calls: `codescout call doc '<json>'`
SKILL.md|a D8 bug file skips the open-entry call|A D8 bug file has no open
references/d10-distill.md|a D8 move repairs citations against docs/issues/archive/|For a D8 move,
references/d10-distill.md|the D8 archive folder replaces the tracker archive folder|read `docs/issues/archive/` in place of `docs/trackers/archive/**` in this step.
references/d10-distill.md|D3 dates the archive name by the sweep|For D3, which skips step 1,
NEEDLES

# A skill line that cites another repository's flat tracker by its basename makes the survey count
# it as a reader of the user's tracker of the same name. Run the survey against the skills of this
# checkout: these idle trackers have no reader and are archived.
ROOT="$(cd "$SCRIPT_DIR/../../.." && pwd)"
TMPR="$(mktemp -d "${TMPDIR:-/tmp}/hygiene-readers-XXXXXX")"
mkdir -p "$TMPR/repo/docs/trackers" "$TMPR/profile/plugins"
python3 -I - "$ROOT" "$TMPR/profile/plugins/installed_plugins.json" <<'PY'
import glob, json, os, sys
root, out = sys.argv[1], sys.argv[2]
plugins = {os.path.basename(d) + "@t": [{"installPath": d}] for d in
           (os.path.dirname(os.path.dirname(p)) for p in sorted(glob.glob(root + "/*/.claude-plugin/plugin.json")))
           if os.path.isdir(d + "/skills")}
json.dump({"version": 2, "plugins": plugins}, open(out, "w"))
PY
CITED="reconnaissance-patterns bug-fix-session-log tracker-management-redesign session-log"
for n in $CITED; do printf '# %s\n\ntext\n' "$n" > "$TMPR/repo/docs/trackers/$n.md"; done
(
  cd "$TMPR/repo" && git init -q . && git add docs \
    && W="$(date -u -d '100 days ago' +%Y-%m-%dT12:00:00Z)" \
    && GIT_AUTHOR_DATE="$W" GIT_COMMITTER_DATE="$W" git -c user.email=t@t -c user.name=t commit -qm c
)
RJ="$(python3 "$SCRIPT_DIR/../box-layout/layout_inventory.py" "$TMPR/repo" --profile-dir "$TMPR/profile" --json 2>&1)"
for n in $CITED; do
  got="$(printf '%s' "$RJ" | python3 -I -c 'import json,sys; r={x["path"]:x for x in json.load(sys.stdin)}["docs/trackers/"+sys.argv[1]+".md"]; print(json.dumps([r["readers"], r["archive"]]))' "$n" 2>&1)"
  [ "$got" = '[[], "idle-no-reader"]' ] && pass "no skill line reads a user's $n.md" || fail "no skill line reads a user's $n.md" "$got"
done
rm -rf "$TMPR"

# D14 inventories candidate instruction files without copying their content into the output.
D14_TMP=$(mktemp -d)
(
  cd "$D14_TMP" || exit 1
  export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
  git init -q
  mkdir -p .codescout packages/ui/.codescout
  printf '/CLAUDE.local.md\n/.codescout/\n' > .gitignore
  printf 'é\n' > CLAUDE.md
  printf 'Root instructions\n' > AGENTS.md
  printf 'Scoped instructions\n' > packages/ui/AGENTS.override.md
  printf 'Scoped project prompt\n' > packages/ui/.codescout/system-prompt.md
  git add -- .gitignore CLAUDE.md AGENTS.md packages/ui/AGENTS.override.md packages/ui/.codescout/system-prompt.md
  git -c user.email=t@t -c user.name=t commit -qm initial
  printf 'Staged update\n' >> AGENTS.md
  git add -- AGENTS.md
  printf 'Local instructions fixture text\n' > CLAUDE.local.md
  printf 'Project prompt\n' > .codescout/system-prompt.md
)
if D14_OUT="$(python3 "$SCRIPT_DIR/d14_inventory.py" "$D14_TMP" 2>&1)" && python3 -I -c '
import json, sys

inventory = json.load(sys.stdin)
rows = {row["path"]: row for row in inventory["surfaces"]}
assert set(rows) == {"CLAUDE.md", "AGENTS.md", "CLAUDE.local.md",
                     ".codescout/system-prompt.md", "packages/ui/AGENTS.override.md",
                     "packages/ui/.codescout/system-prompt.md"}, rows
assert rows["CLAUDE.md"]["bytes"] == 3 and rows["CLAUDE.md"]["characters"] == 2, rows
assert rows["CLAUDE.md"]["state"] == "clean", rows
assert rows["AGENTS.md"]["state"] == "dirty", rows
assert rows["CLAUDE.local.md"]["state"] == "local", rows
assert rows[".codescout/system-prompt.md"]["harness"] == "codescout", rows
assert rows["packages/ui/.codescout/system-prompt.md"]["harness"] == "codescout", rows
assert rows["packages/ui/AGENTS.override.md"]["harness"] == "codex", rows
assert "Local instructions fixture text" not in json.dumps(inventory), rows
' <<< "$D14_OUT"; then
  pass "D14 inventories scoped, dirty and ignored instruction candidates with measured units"
else
  fail "D14 inventories scoped, dirty and ignored instruction candidates with measured units" "$D14_OUT"
fi
rm -rf "$D14_TMP"

# All cleanup routes must share the ownership gate. Then exercise the explicit
# CodeScout project routing from the source checkout against a separate owner.
ROUTE="$SCRIPT_DIR/references/finding-owner.md"
MIGRATING="$SCRIPT_DIR/../migrating-trackers/SKILL.md"
if grep -qF 'references/finding-owner.md' "$SKILL" \
  && grep -qF 'references/finding-owner.md' "$SCRIPT_DIR/references/d10-distill.md" \
  && grep -qF 'tracker-hygiene/references/finding-owner.md' "$MIGRATING" \
  && grep -qF 'leave the source active' "$ROUTE" 2>/dev/null \
  && grep -qF 'find "$query" --all' "$ROUTE" \
  && grep -qF 'add --title "$title" --severity "$severity" --text body "$body_file"' "$ROUTE"; then
  pass "archive, distill and migration share the owner gate"
else
  fail "archive, distill and migration share the owner gate" "missing pointer or deferral"
fi

if command -v codescout >/dev/null 2>&1 && command -v jq >/dev/null 2>&1; then
  OWNER_TMP=$(mktemp -d)
  if (
    set -e
    export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
    export LIBRARIAN_DB="$OWNER_TMP/catalog/librarian.db"
    source="$OWNER_TMP/source"
    owner="$OWNER_TMP/owner"
    bug_box=quality/bugs
    title='Owner routing fixture'
    for repo in "$source" "$owner"; do
      git init -q "$repo"
      printf '/.codescout/derived.db*\n' > "$repo/.gitignore"
      git -C "$repo" config user.email t@t
      git -C "$repo" config user.name t
      git -C "$repo" add -- .gitignore
      git -C "$repo" commit -qm initial
    done
    mkdir -p "$source/docs/trackers"
    printf '## F-1 — foreign bug\n\nA finding owned by the other checkout.\n' > "$source/docs/trackers/sweep.md"
    git -C "$source" add -- docs/trackers/sweep.md
    git -C "$source" commit -qm finding
    codescout box --project "$owner" new issues "$bug_box" --title 'Owner bugs'
    git -C "$owner" add -- docs/boxes
    git -C "$owner" commit -qm 'owner issue collection'
    cd "$source"
    source_head=$(git rev-parse HEAD)
    before=$(codescout box --project "$owner" --json "$bug_box" find "$title" --all)
    jq -e '.shown == true and .hits == [] and .not_read == 0' <<< "$before" >/dev/null
    body_file="$OWNER_TMP/finding.md"
    printf '**Origin:** source checkout, docs/trackers/sweep.md, F-1.\n' > "$body_file"
    codescout box --project "$owner" "$bug_box" add --title "$title" --severity medium --text body "$body_file"
    after=$(codescout box --project "$owner" --json "$bug_box" find "$title" --all)
    owner_entry=$(jq -er '.hits | select(length == 1) | .[0].path' <<< "$after")
    git -C "$owner" show "HEAD:$owner_entry" | grep -qF 'docs/trackers/sweep.md, F-1'
    [ "$(git rev-parse HEAD)" = "$source_head" ]
    [ -z "$(git status --porcelain -- docs/trackers docs/boxes)" ]
  ) >"$OWNER_TMP/test.log" 2>&1; then
    pass "explicit search and filing reach the owner from the source checkout"
  else
    fail "explicit search and filing reach the owner from the source checkout" "$(tail -12 "$OWNER_TMP/test.log")"
  fi
  rm -rf "$OWNER_TMP"
else
  echo "SKIP: cross-repository owner fixture needs codescout and jq"
fi

# The template names its default box: `box new <folder> --title X` makes docs/boxes/codescout/hygiene/.
if command -v codescout >/dev/null 2>&1; then
  BN_TMP=$(mktemp -d)
  if (
    cd "$BN_TMP" || exit 1
    export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1
    git init -q && printf '/.codescout/derived.db*\n' > .gitignore
    git add .gitignore && git -c user.email=t@t -c user.name=t commit -qm init
    codescout box new "$SCRIPT_DIR/hygiene-box" --title X
    [ -f docs/boxes/codescout/hygiene/readme.md ]
  ) >"$BN_TMP/out.log" 2>&1; then
    pass "box new <hygiene-box> --title X makes docs/boxes/codescout/hygiene/"
  else
    fail "box new <hygiene-box> --title X makes docs/boxes/codescout/hygiene/" "$(tail -5 "$BN_TMP/out.log")"
  fi
  rm -rf "$BN_TMP"
else
  echo "SKIP: codescout not found; box new of the hygiene template was NOT run"
fi

if grep -rnE 'codescout box <key>( check)?([^a-z<]|$)' "$SCRIPT_DIR" --include='*.md' --include='*.sh' --exclude=tracker-hygiene.test.sh >/dev/null; then
  fail "the skill folder prints a card by <address>, never <key>" "$(grep -rnE 'codescout box <key>( check)?([^a-z<]|$)' "$SCRIPT_DIR" --include='*.md' --include='*.sh' --exclude=tracker-hygiene.test.sh | head -3)"
else pass "the skill folder prints a card by <address>, never <key>"; fi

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
