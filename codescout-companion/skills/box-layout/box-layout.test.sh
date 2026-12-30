#!/usr/bin/env bash
# Colocated structural test for the box-layout skill. PHRASE-MATCHING: it proves the text names what
# it must (the survey calls, the findings, the plan contract and lifecycle), not that an agent
# follows it. The command lines are proven against the binary by hand (task report).
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL="$SCRIPT_DIR/SKILL.md"
REF="$SCRIPT_DIR/references/execute.md"
FREF="$SCRIPT_DIR/references/findings.md"
BREF="$SCRIPT_DIR/references/boxes.md"
PASS=0; FAIL=0
pass() { echo "PASS: $1"; PASS=$((PASS+1)); }
fail() { echo "FAIL: $1 -- $2"; FAIL=$((FAIL+1)); }
has() { grep -qF -- "$1" "$SKILL" && pass "$2" || fail "$2" "absent: $1"; }
# hasline NEEDLE... : one line holds every needle
hasline() {
  local label="$1"; shift
  local l; l=$(cat "$SKILL")
  while [ $# -gt 0 ]; do l=$(printf '%s\n' "$l" | grep -F -- "$1" || true); shift; done
  [ -n "$l" ] && pass "$label" || fail "$label" "no single line holds all needles"
}
# hasref / hasrefline: the same checks against references/execute.md (section 6 keeps its per-target rules there)
hasref() { grep -qF -- "$1" "$REF" 2>/dev/null && pass "$2" || fail "$2" "absent from references/execute.md: $1"; }
hasrefline() {
  local label="$1"; shift
  local l; l=$(cat "$REF" 2>/dev/null)
  while [ $# -gt 0 ]; do l=$(printf '%s\n' "$l" | grep -F -- "$1" || true); shift; done
  [ -n "$l" ] && pass "$label" || fail "$label" "no single line of references/execute.md holds all needles"
}
# hasfref / hasfrefline: the same checks against references/findings.md (section 2 keeps its per-finding detail there)
hasfref() { grep -qF -- "$1" "$FREF" 2>/dev/null && pass "$2" || fail "$2" "absent from references/findings.md: $1"; }
hasfrefline() {
  local label="$1"; shift
  local l; l=$(cat "$FREF" 2>/dev/null)
  while [ $# -gt 0 ]; do l=$(printf '%s\n' "$l" | grep -F -- "$1" || true); shift; done
  [ -n "$l" ] && pass "$label" || fail "$label" "no single line of references/findings.md holds all needles"
}
# hasbref / hasbrefline: the same checks against references/boxes.md (boxes outside the five, typed collections, templates, unplanned changes)
hasbref() { grep -qF -- "$1" "$BREF" 2>/dev/null && pass "$2" || fail "$2" "absent from references/boxes.md: $1"; }
hasbrefline() {
  local label="$1"; shift
  local l; l=$(cat "$BREF" 2>/dev/null)
  while [ $# -gt 0 ]; do l=$(printf '%s\n' "$l" | grep -F -- "$1" || true); shift; done
  [ -n "$l" ] && pass "$label" || fail "$label" "no single line of references/boxes.md holds all needles"
}
# inorder FILE LABEL NEEDLE... : one line of FILE holds every needle, in this order
inorder() {
  local file="$1" label="$2"; shift 2
  if NEEDLES=$(printf '%s\n' "$@") awk 'BEGIN{n=split(ENVIRON["NEEDLES"],w,"\n")} {p=0; ok=1; for(i=1;i<=n;i++){s=substr($0,p+1); j=index(s,w[i]); if(!j){ok=0;break}; p+=j+length(w[i])-1} if(ok){f=1; exit}} END{exit !f}' "$file" 2>/dev/null; then pass "$label"; else fail "$label" "no line of $(basename "$file") holds the needles in order"; fi
}

if [ ! -f "$SKILL" ]; then
  fail "skill exists" "no $SKILL"
  echo "$PASS passed, $FAIL failed"; exit 1
fi

FM=$(awk 'NR==1&&$0=="---"{f=1;next} f&&$0=="---"{exit} f{print}' "$SKILL")
echo "$FM" | grep -qx 'name: box-layout' && pass "frontmatter name" || fail "frontmatter name" "missing"
echo "$FM" | grep -Eq '^description: *"?Use when' && pass "description starts with 'Use when'" || fail "description" "does not start with 'Use when'"
# the frontmatter parses as YAML (a bare ": " in a plain description does not): same method as tests/test-skill-frontmatter-yaml.sh
if python3 -I -c 'import yaml' 2>/dev/null; then
  YV=$(python3 -I - "$SKILL" <<'PY'
import sys, yaml
lines = open(sys.argv[1], encoding="utf-8").read().split("\n")
end = next((i for i in range(1, len(lines)) if lines[i].strip() == "---"), None)
try:
    d = yaml.safe_load("\n".join(lines[1:end]))
except yaml.YAMLError as e:
    print("invalid YAML: " + str(e).replace("\n", " | ")); sys.exit()
ok = isinstance(d, dict) and all(isinstance(d.get(k), str) and d[k].strip() for k in ("name", "description")) and d["description"].startswith("Use when")
print("OK" if ok else "not a mapping with name and a 'Use when' description")
PY
)
  [ "$YV" = "OK" ] && pass "frontmatter parses as YAML with name and description" || fail "frontmatter YAML" "$YV"
else
  fail "PyYAML importable" "python3 cannot import yaml; install PyYAML (this check never skips)"
fi
SIZE=$(wc -c < "$SKILL")
[ "$SIZE" -lt 11903 ] && pass "SKILL.md is $SIZE bytes (< 11903, its size on 2026-12-13)" || fail "size" "$SIZE bytes, not under 11903"

# survey calls
has 'layout_inventory.py <repo> --json' "survey runs layout_inventory.py with --json"
has 'codescout box --json' "survey reads codescout box --json"
has 'codescout box check' "survey reads codescout box check"
N1='When `codescout box check --json` exits 2 with "no boxes in this repository" or "no root ledger"'
CK=$(grep -nxF 'codescout box check --json' "$SKILL" | head -1 | cut -d: -f1)
BJ=$(grep -nxF 'codescout box --json' "$SKILL" | head -1 | cut -d: -f1)
INV=$(grep -nF 'layout_inventory.py <repo> --json' "$SKILL" | head -1 | cut -d: -f1)
if [ -n "$CK" ] && [ -n "$BJ" ] && [ -n "$INV" ] && [ "$CK" -lt "$BJ" ] && [ "$CK" -lt "$INV" ]; then
  pass "survey: the block lists box check --json ($CK) before layout_inventory.py ($INV) and box --json ($BJ)"
else
  fail "survey order" "check '${CK:-none}', inventory '${INV:-none}', box --json '${BJ:-none}'"
fi
# the check is alone in its own fenced block: an agent that runs a block as one shell call must stop at exit 2, before the rest of the survey
CKB=$(awk '/^```/{if(inb){if(hit)print blk; inb=0; hit=0; blk=""} else {inb=1}; next} inb{blk=blk $0 "\n"; if($0=="codescout box check --json")hit=1}' "$SKILL")
if [ "$CKB" = "codescout box check --json" ]; then pass "survey: codescout box check --json sits alone in its own fenced block"; else fail "survey: check block alone" "the fenced block holding the check holds: $(printf '%s' "$CKB" | tr '\n' '|')"; fi
hasline "survey: check --json runs first, alone, in its own call" 'Run `codescout box check --json` first, alone, in its own call.'
hasline "survey: the survey stops on the exit-2 refusal and goes to the bootstrap" "$N1" 'Stop the survey' 'bootstrap of section 4'
hasline "survey: the rest of the survey runs only when check answers anything but that refusal" 'When it answers anything else, run these' 'ask the operator nothing yet'
hasline "survey: the survey starts again after the bootstrap" "$N1" 'bootstrap of section 4' 'start the survey again'
hasline "survey: the first write is box new <template> or box add, detail in execute.md" "$N1" 'The first `codescout box new <template>` or `codescout box add` writes into the tree' '`references/execute.md`'
for f in "$SKILL" "$REF"; do
  grep -qF 'bare `codescout box` writes' "$f" && fail "bootstrap: $(basename "$f") does not call a bare box a write" "found 'bare \`codescout box\` writes'" || pass "bootstrap: $(basename "$f") does not call a bare box a write"
done
hasrefline "bootstrap: the four survey calls make no skeleton when there is no root ledger (measured, layout-fixture.test.sh repo F)" 'With no root ledger, `codescout box`, `codescout box --json`, `codescout box check --json` and `codescout box new` with no argument make no skeleton'
hasrefline "bootstrap: both refusals of check --json are named (measured)" '`codescout box check --json` exits 2' '"no boxes in this repository; …"' '"this repository has no root ledger; …"' '`codescout box --json` answers `shown:true`'
hasrefline "bootstrap: what a first write does in a linked worktree (measured)" 'In a linked worktree, `box new` makes no `.codescout/harness.md`' 'only `codescout box new runtime` makes the root ledger' 'a key-less `codescout box add` is refused'
hasrefline "bootstrap: the first box new or box add makes the skeleton and commits nothing (measured)" 'The first `codescout box new <template>` or `codescout box add` makes the skeleton in the same call' '`.codescout/harness.md`' '`docs/boxes/runtime/runtime/`' 'It commits nothing.'
hasrefline "bootstrap: the first write adds both lines to .gitignore (measured, layout-fixture.test.sh repos F2, F4, F5)" 'The first `codescout box new <template>` or `codescout box add`' 'the lines `/.codescout/derived.db*` and `.hidden/` in `.gitignore` when it lacks them'
hasrefline "bootstrap: a linked worktree looks for the root ledger of the main checkout first" 'In a linked worktree, run `codescout box check --json` in the main checkout before step 1' 'do not make a second one'
hasrefline "bootstrap step 3: both printed groups of paths are committed" '3. Commit the paths of the `commit it:` line and of the `skeleton:` lines that step 2 prints'
grep -qF 'The survey writes nothing' "$SKILL" && fail "survey: no blanket 'writes nothing' claim" "found 'The survey writes nothing'" || pass "survey: no blanket 'writes nothing' claim"
grep -qF 'may create' "$SKILL" && fail "survey: no guess about what the binary writes" "found 'may create'" || pass "survey: no guess about what the binary writes"
has 'A row with status `template` is never a plan row.' "a template row is never a plan row"
hasline "an untracked row is not a plan row" '`last_touch` `untracked` is not a plan row' 'commit it first, or leave it out of the plan'
hasfrefline "the live bug files of one folder are one plan row" 'The `bug-file` rows of one folder whose `archive` is null make ONE plan row' '`source` the folder' 'shape `bug-file`' 'count of files'
hasrefline "a bug folder row is executed when it holds no bug file" 'Such a row is executed when the flat file is gone from its folder' 'or the bug folder holds no bug file' 'the target collection holds its entries'
grep -qF 'but its template' "$SKILL" && fail "no template kept in a migrated bug folder" "found 'but its template'" || pass "no template kept in a migrated bug folder"
# Compare owner and folder paths in the reference with the shipped template files.
template_diff="$(python3 - "$SCRIPT_DIR/../../.." "$BREF" <<'PY'
import re
import sys
from pathlib import Path

root = Path(sys.argv[1]).resolve()
reference = Path(sys.argv[2]).read_text(encoding="utf-8")
rows = re.findall(r"^\| `([^:`]+):([^`]+)` \| `([^`]+)` \|$", reference, re.M)
documented = {f"{plugin}/skills/{skill}/{folder}/readme.md" for plugin, skill, folder in rows}
shipped = set()
for plugin in ("buddy", "codescout-companion"):
    for path in root.glob(f"{plugin}/skills/*/*/readme.md"):
        frontmatter = path.read_text(encoding="utf-8").split("---", 2)
        if len(frontmatter) == 3 and not frontmatter[0] and re.search(r"^lifetime:", frontmatter[1], re.M):
            shipped.add(path.relative_to(root).as_posix())
if documented != shipped or not shipped or len(rows) != len(documented):
    print(f"missing: {sorted(shipped - documented)}; unexpected: {sorted(documented - shipped)}")
    raise SystemExit(1)
PY
)"
if [ "$?" -eq 0 ]; then
  pass "boxes.md lists every shipped skill template with its owning skill"
else
  fail "template catalogue matches the checkout" "$template_diff"
fi
grep -qF '<skill dir>/recon-box' "$SKILL" "$BREF" && fail "no <skill dir>/recon-box" "it resolves to box-layout/recon-box" || pass "no <skill dir>/recon-box"
hasline "unused box skips a ledger" '| unused box |' '`lifecycle` is not `ledger`'
hasrefline "no-box destination is asked at the gate" '`no-box`: move it out' 'into the folder the operator names at the gate'
grep -qE '^\| no-box source \|[^|]+\| `no-box` \(move it out, never make a box of it\) \|$' "$SKILL" && pass "findings: the no-box cell holds no procedure" || fail "findings: no-box cell" "not '\`no-box\` (move it out, never make a box of it)'"

# findings, each as a table row that carries its detect and proposal cells
for finding in 'homeless records' 'unused box' 'misused box' 'redundant boxes' 'box candidate' 'layout note' 'no-box source' 'ledger in memory'; do
  grep -qE "^\| $finding \|[^|]+\|[^|]+\|$" "$SKILL" && pass "finding row: $finding" || fail "finding row: $finding" "no 3-cell table row"
done
hasline "unused box row holds the 60-day threshold" '| unused box |' 'older than 60 days'
hasfrefline "precedence: archive set beats shape document" 'Precedence' '`archive` set' 'also when its shape is `document`'
hasfrefline "no-box is the plan's verdict, not a script value" '`no-box` is the plan' 'the script never prints it'
hasfrefline "candidate topic entries move with promote" 'codescout box <from> promote <entry> --to <box>/<collection>' 'one call per entry'

# section 2 keeps the table; its per-finding detail is in references/findings.md (moved word for word, pinned there)
has '`references/findings.md`' "findings: the per-finding detail is in references/findings.md"
hasline "findings: the pointer line names its four triggers" '`references/findings.md`' 'when a script row has `archive` set' 'when the `bug-file` rows of one folder fire' 'when `layout_notes` has a line' 'before a `new:` row for a box candidate'
[ -f "$FREF" ] && pass "references/findings.md exists" || fail "references/findings.md exists" "absent"
head -1 "$FREF" 2>/dev/null | grep -q '^# ' && pass "references/findings.md starts with a one-line title" || fail "findings title" "line 1 is not a '# ' heading"
hasfref 'holds the per-finding detail of section 2 of `SKILL.md`' "findings.md says what it holds"
for moved in 'make ONE plan row' 'Precedence:' '**Grown from:**' 'repeats its box name'; do
  grep -qF -- "$moved" "$SKILL" && fail "moved, not copied: $moved" "still in SKILL.md" || pass "moved, not copied: $moved is not in SKILL.md"
done
hasfrefline "findings.md: a known note makes no plan row, the rule is in execute.md" 'A known note makes no plan row' '`references/execute.md`' '"Known rejections"'
hasfrefline "findings.md: a layout note is finding layout-note, source the collection address" "A layout note's finding is \`layout-note\`" 'its `source` the collection address'
hasfrefline "findings.md: repeats its box name, pick from the root view, a default box first" 'repeats its box name' 'codescout box mv <from> <box>/<name>' 'pick from the boxes the root view lists' 'propose a default box first'
if grep -qF 'pick the box from `codescout`, `quality`, `knowledge`, `runtime`, `knowledge-log`' "$FREF" 2>/dev/null; then fail "findings.md: no pick from the five only" "the five-box pick list is still there"; else pass "findings.md: no pick from the five only"; fi
hasfrefline "findings.md: a skill's collection, the target mv:<to> is given" "is a skill's collection" 'codescout box mv <from> <to>' 'the target `mv:<to>` is given'
hasfrefline "findings.md: same summary, no target, one row per collection, the operator writes the sentence" 'carry the same summary' 'no target' 'one `summary:<new first sentence>` row per collection of the list' 'the operator writes the sentence at the gate'
hasfrefline "findings.md: archive set gets target archive, reason is the archive value" 'a script row with `archive` set (`idle-no-reader` or `terminal-status`) gets target `archive`' 'its reason is the `archive` value'
hasfrefline "findings.md: the archive move belongs to the hygiene sweep" 'The archive move itself belongs to the tracker hygiene sweep.'
hasfrefline "findings.md: a candidate row adds the Grown from line to the new readme" 'A `new:` row for a box candidate adds the line `**Grown from:** [[runtime-runtime]]` to the new readme.'

# the plan contract
has 'source | shape | target | reason' "plan columns"
has 'Box layout YYYY-MM-DD' "plan title"
has '  - `<box>/<collection>` (an existing collection takes the records),' "target form: existing collection"
has '  - `new:<template> <box>/<collection>` (make it from that template),' "target form: new:<template>"
has '  - `archive` (retire or archive whole),' "target form: archive"
has '  - `no-box` (not a record ledger),' "target form: no-box"
has 'The plan lists only approved rows. A rejected or deferred row is not filed in the plan.' "plan lists approved rows only"

# gate
has 'The operator answers per row: approve, approve with another target, reject or defer.' "gate: approve, another target, reject or defer"
hasfrefline "gate: another target replaces an archive proposal" 'Another target replaces the proposed one in the filed row' 'marks `archive` that the operator keeps gets `no-box` or a box target'
hasfrefline "precedence: the gate may override archive" 'Precedence' 'unless the operator gives it another target at the gate'
has 'Each of its three steps is its own approval. When the operator declines, nothing is filed and the run stops.' "bootstrap: per-step approval, decline stops"
hasline "gate: the bootstrap is asked when check refuses for the missing root ledger, and the survey starts again after it" "$N1" 'show only that line' 'ask for the bootstrap' 'start the survey again'
grep -F -- "$N1" "$SKILL" | grep -qF 'on the first line of the screen' && fail "gate: no plan screen exists before the bootstrap" "the text still says 'on the first line of the screen'" || pass "gate: no plan screen exists before the bootstrap"
[ "$(grep -cF -- "$N1" "$SKILL")" = "2" ] && pass "survey and gate use the same test for a missing root ledger (2 lines hold it)" || fail "same test for a missing root ledger" "$(grep -cF -- "$N1" "$SKILL") lines hold: $N1"
grep -qF 'no `runtime` collection' "$SKILL" && fail "gate: the bootstrap test is not 'no runtime collection'" "the old test is still in SKILL.md" || pass "gate: the bootstrap test is not 'no runtime collection'"
hasrefline "bootstrap diff guard: step 1 stops on any other change, because step 3 commits the whole file" '1. Run `git diff HEAD -- .gitignore`' 'changes other than the line `/.codescout/derived.db*`' 'stop and tell the operator' 'never commit them' 'step 3 commits the whole file'
IGN=$(grep -nF 'Run `git diff HEAD -- .gitignore`' "$REF" | head -1 | cut -d: -f1)
NEW=$(grep -nF 'codescout box new runtime --title Runtime' "$REF" | head -1 | cut -d: -f1)
if [ -n "$IGN" ] && [ -n "$NEW" ] && [ "$IGN" -lt "$NEW" ]; then
  pass "the ignore step ($IGN) comes before box new runtime ($NEW)"
else
  fail "bootstrap order" "ignore step '${IGN:-none}', box new line '${NEW:-none}'"
fi
hasrefline "bootstrap step 1 says that step 2 adds the ignore line" '1. Run `git diff HEAD -- .gitignore`' 'step 2 adds the line `/.codescout/derived.db*` when the file lacks it'

# filing: the plan add carries topics; lifecycle
has "--text body - '{\"fields\":{\"topics\":[\"box-layout\"]}}' < plan.md" "plan add carries the box-layout topic under fields"
has 'Consumers read the newest open `Box layout` entry.' "consumers read the newest open plan"
hasline "older open plan: supersede closes it as superseded" 'An older open plan' 'close the old one in one call' '`superseded`'
has 'codescout box runtime/runtime supersede <old key>... --title "Box layout YYYY-MM-DD"' "supersede line for an older plan"
hasrefline "same-day plan: add refuses, edit the rows" "A plan titled with today's date is open" '`add` refuses a second one' 'codescout box runtime/runtime edit <key> --old'
hasrefline "same-day closed plan: reopen call carries status open" "If today's plan is closed" 'reopen call' '"patch":{"status":"open"}' 'run it as printed'
hasrefline "no-box move: doc move action with id and new_rel_path, no executed doc() call" '`no-box`: move it out' "the \`doc\` tool's \`move\` action" '`id` and `new_rel_path`'
if grep -qE 'doc\(action="move"' "$SKILL"; then
  fail "no bare doc(action=\"move\") call" "tests/test-skill-call-legality.sh would execute it against its fixture"
else
  pass "no doc(action=\"move\") call spelled out (the legality test would execute it)"
fi

# not_a_box: nested under fields, topics value is the candidate's topic
hasref '{"fields":{"not_a_box":"<topic>","topics":["<topic>"]}}' "not_a_box nested under fields, topics value is <topic>"
if grep -hF '"not_a_box"' "$SKILL" "$REF" | grep -qF '"topics":["layout"]'; then
  fail "not_a_box topics value is not a fixed word" "a fixed topic word follows not_a_box"
else
  pass "not_a_box topics value is not a fixed word"
fi
hasrefline "not_a_box topic is the candidate's own" 'the topics value is the candidate' 'own topic'

# execute the approved rows
has '## 6. Execute the approved rows' "execute step exists"
has 'Execute the rows of the filed plan, row by row. Show each result and stop at a refusal. A rejected or deferred row is not executed.' "execute: filed plan, row by row, stop at a refusal, rejected or deferred row not executed"
has 'A command that prints a git line commits nothing: run that line, by exact name.' "execute: run the printed git line"
hasref '- `new:<template> <box>/<collection>`: `codescout box new <template> <box>/<collection> --title "<title>"`.' "execute: new: row runs codescout box new with a title"
hasrefline "execute: skill-folder template is a folder path" 'For a skill-folder template' 'its folder path'
hasrefline "execute: .gitignore goes into the commit only without other changes" '`codescout box new <template> <box>/<collection> --title "<title>"`' 'When it prints `warning: .gitignore also holds changes no commit has`, stop and tell the operator' 'takes the whole file'
hasrefline "bootstrap step 3 stops on the warning of step 2" '3. Commit the paths' 'When step 2 printed `warning: .gitignore also holds changes no commit has`, stop and tell the operator instead'
hasrefline "execute: Grown from line is added before the commit of the printed paths, readme among them" 'add the `**Grown from:**` line to the new readme before the commit' 'Then commit the paths `box new` printed, the readme among them.'
hasrefline "execute: box candidate promotes each open entry, --kind when several kinds" 'Then move each open entry of the topic' 'codescout box <from> promote <entry> --to <box>/<collection>' '--kind <kind>'
hasrefline "execute: no-box row uses the doc move action in prose, id is a key, commit stage_together" '- `no-box`:' "the \`doc\` tool's \`move\` action" 'never a path' 'commit the paths of `stage_together`'
hasref '- `archive` row whose source is a flat file: not executed here; the tracker hygiene sweep archives it.' "execute: flat-file archive rows are not executed here"
hasrefline "execute: archive row on a collection address is retired by end" '- `archive` row whose source is a collection address:' 'codescout box <box>/<collection> end' 'a ledger and a collection with an open entry' 'tell the operator, no move'
hasrefline "execute: merge or refile by promote, real refusals" '- Merge or refile:' 'codescout box <from> promote <entry> --to <box>/<collection>' 'a closed entry, the same collection as target' 'lacks the line `promoted: terminal`' 'end` the source when it is a stream with no open entry left'
if grep -qF 'same box' "$SKILL" "$REF" "$FREF" 2>/dev/null; then fail "no same-box refusal claim" "the skill says 'same box' (a promote into another collection of the same box works)"; else pass "no same-box refusal claim"; fi
if grep -F 'codescout box promote <entry>' "$SKILL" "$REF" "$FREF" >/dev/null 2>&1; then fail "one spelling of promote" "found 'codescout box promote <entry>'"; else pass "one spelling of promote"; fi
hasref "- The move of a flat file's or a bug folder's records into an existing collection is not done by this skill. It makes sure the target collection exists." "execute: records move into an existing collection is not done here"
has 'A row that no run can finish (a flat file whose target is an existing collection, or a retire that was refused) stays in the open plan until it is done.' "execute: an unfinishable row stays in the open plan"
E=$(grep -nF '## 6. Execute the approved rows' "$SKILL" | head -1 | cut -d: -f1)
F=$(grep -nF 'codescout box runtime/runtime add --kind decision --title "Box layout YYYY-MM-DD"' "$SKILL" | head -1 | cut -d: -f1)
C=$(grep -nF 'When every row of the plan entry is executed, close it' "$SKILL" | head -1 | cut -d: -f1)
if [ -n "$E" ] && [ -n "$F" ] && [ -n "$C" ] && [ "$F" -lt "$E" ] && [ "$E" -lt "$C" ]; then
  pass "execute step ($E) sits between filing the plan ($F) and the close rule ($C)"
else
  fail "execute step position" "file '${F:-none}', execute '${E:-none}', close '${C:-none}'"
fi

# executed and close
hasline "executed: section 8 points to the test of each target" 'A row counts as executed by the test of its target' '`references/execute.md`'
hasrefline "executed: an archived collection is retired" '`archive` row whose source is a collection address' 'Executed when the collection is retired'
hasrefline "executed: a merge or refile source is retired or merged" '- Merge or refile:' 'Executed when the source collection is retired or merged'
hasrefline "executed: a topic row has its open entries promoted" '- `new:<template>' 'A `topic <name>` row is executed when its open entries are promoted'
hasrefline "executed: a no-box file is gone" '- `no-box`:' 'Executed when the file is gone from its folder'
hasrefline "executed: a flat-file archive row is gone" '- `archive` row whose source is a flat file' 'Executed when the file is gone from its folder'
for moved in 'a bug folder holds no bug file' 'its target collection exists' 'the first sentence of the readme body is the new one' 'known: <note> rejected'; do
  grep -qF -- "$moved" "$SKILL" && fail "moved, not copied: $moved" "still in SKILL.md" || pass "moved, not copied: $moved is not in SKILL.md"
done
hasline "close step: close then the printed git line" 'When every row of the plan entry is executed, close it' 'run the git line that `close` prints'
has 'codescout box runtime/runtime close <entry key> done --text reason -' "close line"

# the rules and banned names (word-bounded never/not exempts a prohibition line)
has 'A source that the plan marks `archive` or `no-box` is never migrated into a box.' "rule: plan marks archive or no-box"
for banned in 'migrating-trackers' 'docs/superpowers' 'docs/plans'; do
  bad=$(grep -nF -- "$banned" "$SKILL" | grep -vE '\bnever\b|\bnot\b' || true)
  [ -z "$bad" ] && pass "names $banned only in a prohibition" || fail "names $banned" "$bad"
done
for banned in 'git add -A' 'git push'; do
  grep -qF -- "$banned" "$SKILL" && fail "does not name $banned" "found in SKILL.md" || pass "does not name $banned"
done

# default layout: templates come from the binary, layout notes, mv:/summary: rows, record, the layout box
if grep -qF '(`constitution`, `issues`, `runtime`, `worklog`)' "$SKILL"; then fail "no hand list of the binary's templates" "the hand list is still in SKILL.md"; else pass "no hand list of the binary's templates"; fi
hasline "Inputs: the binary lists its templates" 'Templates:' '`codescout box new` lists the binary'
hasline "Inputs: layout_notes of the check" '`codescout box check --json`' '`layout_notes`'
hasline "Inputs point from the summary field to the rule lookup" '`codescout box --json`' '`boxes[].summary` is the `summary:` line of a box readme, often null' '(#the-rule-of-a-box)'
if grep -qF 'is the one-line rule of a box' "$SKILL"; then fail "Inputs: summary is not the rule of a box" "SKILL.md calls boxes[].summary the one-line rule of a box"; else pass "Inputs: summary is not the rule of a box"; fi
hasline "finding row: layout note" '| layout note |' '`layout_notes`' 'mv:<box>/<collection>'
hasfrefline "layout note: the three shapes and the finding name" 'repeats its box name' "is a skill's collection" 'carry the same summary' '`layout-note`'
has 'summary:<new first sentence>' "plan grammar: summary: target"
hasline "plan grammar: mv: target" '`mv:<box>/<collection>` (move the collection'
hasrefline "plan grammar: executed-row test of mv:" '- `mv:<box>/<collection>`' 'Executed when its target collection exists'
hasrefline "plan grammar: executed-row test of summary:" '- `summary:<new first sentence>` of a collection' 'Executed when the first sentence of the readme body is the new one'
hasrefline "execute: mv: runs the dry run, then --apply" '`mv:<box>/<collection>`' 'codescout box mv <from> <to>' '--apply'
hasrefline "execute: mv: leaves fixtures and says which" 'fixture' 'say which'
hasrefline "execute: summary: edits the first sentence of the readme body" '`summary:' 'first sentence of the readme body'
has '## 7. Record the decisions' "Record step exists"
has "codescout box codescout/layout record <<'EOF'" "Record: the verb call, by the collection address"
hasref 'JSON lines on stdin, one object per row' "Record: the stdin format (references/execute.md)"
hasrefline "Record: row keys" '`finding`' '`source`' '`target`' '`decision`' '`outcome`' '`reason`' '`proposed_target`'
hasrefline "Record: outcomes" '`done`' '`refused`' '`none`'
hasline "Record: an empty table skips record" 'empty' 'skip'
hasline "Record: a bad row refuses the batch" 'NOT DONE' 'files nothing'
RS=$(grep -nF '## 7. Record the decisions' "$SKILL" | head -1 | cut -d: -f1)
CS=$(grep -nF '## 8. Close the plan' "$SKILL" | head -1 | cut -d: -f1)
if [ -n "$RS" ] && [ -n "$CS" ] && [ "$RS" -lt "$CS" ]; then pass "Record ($RS) comes before Close ($CS)"; else fail "Record before Close" "record '${RS:-none}', close '${CS:-none}'"; fi
hasline "Close: the layout box check" 'codescout box codescout/layout check'
hasline "first run: the layout box is made from the skill folder" 'codescout box new <skill dir>/layout-box --title "Layout proposals"'
hasline "execute: section 6 points to the reference" 'references/execute.md' 'new:' 'no-box' 'archive'
[ -f "$REF" ] && pass "references/execute.md exists" || fail "references/execute.md exists" "absent"

# every bare template word after `codescout box new ` (SKILL.md and the reference) is a name the binary lists
if command -v codescout >/dev/null 2>&1; then
  LISTED=$(codescout box new 2>/dev/null | awk '/^  [a-z]/{print $1}')
  if [ -z "$LISTED" ]; then
    echo "SKIP: codescout box new listed no templates; the template-name check was NOT run"
  else
    WORDS=$(grep -ohE 'codescout box new [^ `]+' "$SKILL" "$REF" 2>/dev/null | awk '{print $4}' | grep -v '^<' | sort -u)
    if [ -z "$WORDS" ]; then
      fail "template words" "no bare word after 'codescout box new ' found in SKILL.md or references/execute.md: nothing was checked"
    else
      N=0
      for w in $WORDS; do
        N=$((N+1))
        printf '%s\n' "$LISTED" | grep -qx -- "$w" && pass "template word '$w' is listed by codescout box new" || fail "template word '$w'" "not listed by codescout box new"
      done
      pass "the template-name check looked at $N word(s)"
    fi
  fi
else
  echo "SKIP: codescout not found; the template-name check was NOT run"
fi

# the layout box from this folder makes docs/boxes/codescout/layout and its check is clean
if command -v codescout >/dev/null 2>&1; then
  LT="$(mktemp -d "${TMPDIR:-/tmp}/box-layout-XXXXXX")"
  (
    cd "$LT" && git init -q . && git config user.email t@t && git config user.name t
    printf '/.codescout/derived.db*\n' > .gitignore && git add .gitignore && git commit -qm init
    codescout box new "$SCRIPT_DIR/layout-box" --title "Layout proposals" >/dev/null 2>&1
    [ -f docs/boxes/codescout/layout/readme.md ] || exit 3
    git add .gitignore docs/boxes && git commit -qm box || exit 4
    # not `grep -q`: it closes the pipe while codescout still writes, and pipefail reports that as a failure
    codescout box codescout/layout check 2>&1 | grep -F 'no findings' >/dev/null || exit 5
  )
  rc=$?
  case $rc in
    0) pass "codescout box new <skill dir>/layout-box makes codescout/layout and its check prints no findings";;
    3) fail "layout box" "docs/boxes/codescout/layout/readme.md was not made";;
    *) fail "layout box" "step failed (rc $rc)";;
  esac
  rm -rf "$LT"
else
  echo "SKIP: codescout not found; the layout box check was NOT run"
fi

# record and check work when another box also holds a collection named `layout` (the verb files by address)
if command -v codescout >/dev/null 2>&1; then
  LT="$(mktemp -d "${TMPDIR:-/tmp}/box-layout-twin-XXXXXX")"
  OUT="$LT/record.out"
  (
    cd "$LT" && git init -q . && git config user.email t@t && git config user.name t
    printf '/.codescout/derived.db*\n' > .gitignore && git add .gitignore && git commit -qm init
    codescout box new "$SCRIPT_DIR/layout-box" --title "Layout proposals" >/dev/null 2>&1 || exit 3
    codescout box new worklog a/layout --title X >/dev/null 2>&1 || exit 3
    git add .gitignore docs && git commit -qm boxes || exit 4
    BEFORE=$(git rev-parse HEAD)
    printf '%s\n' '{"finding":"layout-note","source":"bugs/bugs","target":"mv:quality/bugs","decision":"approved","outcome":"done"}' \
      | codescout box codescout/layout record > "$OUT" 2>&1
    grep -q '^filed ' "$OUT" || exit 5
    [ "$(git rev-parse HEAD)" != "$BEFORE" ] || exit 6
    codescout box codescout/layout check >/dev/null 2>&1 || exit 7
  )
  rc=$?
  case $rc in
    0) pass "record files by address, commits it and check exits 0 while a/layout also exists";;
    3|4) fail "twin layout setup" "could not make the boxes (rc $rc)";;
    5) fail "record with a twin collection named layout" "no 'filed' line: $(head -c 300 "$OUT")";;
    6) fail "record with a twin collection named layout" "no new commit";;
    *) fail "check with a twin collection named layout" "rc $rc";;
  esac
  rm -rf "$LT"
else
  echo "SKIP: codescout not found; the twin-collection record check was NOT run"
fi

# the verbs of the layout box: their pytest folder
if python3 -c 'import pytest' >/dev/null 2>&1; then
  if out="$(python3 -m pytest -q -p no:cacheprovider "$SCRIPT_DIR/layout-box/scripts/tests" 2>&1)"; then
    pass "the layout-box verb tests pass ($(printf '%s' "$out" | tail -1))"
  else fail "the layout-box verb tests" "$(printf '%s' "$out" | tail -3 | tr '\n' ' ')"; fi
else
  echo "SKIP: pytest not found; the layout-box verb tests were NOT run"
fi

# every shipped box template's verbs pass codescout's write-door scan (no subprocess, shutil, writes)
CS_REPO="${CODESCOUT_REPO:-$SCRIPT_DIR/../../../../codescout}"
GUARD="$CS_REPO/tests/test_box_verbs_write_only_through_the_door.py"
if [ -f "$GUARD" ]; then
  REPO_ROOT="$(cd "$SCRIPT_DIR/../../.." && pwd)"
  if out="$(python3 -c '
import importlib.util, os, sys
spec = importlib.util.spec_from_file_location("write_door_guard", sys.argv[1])
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
root = sys.argv[2]
bad = {}
for rel in ["codescout-companion/skills/box-layout/layout-box/scripts",
            "codescout-companion/skills/tracker-hygiene/hygiene-box/scripts",
            "codescout-companion/skills/reconnaissance/recon-box/scripts",
            "buddy/skills/codescout-pika/pika-box/scripts"]:
    p = os.path.join(root, rel)
    if os.path.isdir(p):
        bad.update(mod.scan(p))
if bad:
    print(bad)
    sys.exit(1)
' "$GUARD" "$REPO_ROOT" 2>&1)"; then
    pass "every shipped box template passes the codescout write-door scan"
  else fail "write-door scan of the box templates" "$(printf '%s' "$out" | tail -3 | tr '\n' ' ')"; fi
else
  echo "SKIP: codescout checkout not found; the write-door scan was NOT run"
fi

# fix round 1
hasline "Record: two calls, partitioned" 'run `record` twice' 'after the Gate answers' 'after Execute'
hasline "Record: the Gate call takes the rejected and deferred rows, Execute takes every other row" 'after the Gate answers, the rejected and deferred rows' 'after Execute, every other row'
hasline "Record: with no plan filed, the second call comes after the Gate" 'after Execute, every other row' 'after the Gate when no plan is filed'
hasline "Record: a row is filed by one call only (a run across midnight UTC files no row twice)" 'Each row is filed by one `record` call only' 'run `record` twice'
hasrefline "Record: the target forms start with the plan's own <box>/<collection>" '`target` (`<box>/<collection>`' '`mv:' '`archive` or `no-box`'
hasrefline "Record: none means a row not executed" '`none` for a row not executed' 'rejected, deferred' 'flat-file `archive`'
# rejected layout notes are known
hasrefline "Gate: a known rejection is one line, reopen turns it into a row" 'known: <note> rejected <date> [[key]]' 'reopen'
hasline "Gate: a rejected or deferred row is recorded at the gate, before the plan is filed" 'rejected or deferred row' '`record`' 'before the plan is filed'
has 'codescout box codescout/layout list --all --decision rejected --finding layout-note' "survey: the call that reads rejections"
hasline "survey: with no layout collection no note is known, and the call is skipped" 'no note is known' 'skipped' '`codescout/layout`'
hasline "layout note: a known note makes no plan row" 'A known note makes no plan row' 'references/execute.md'
hasref '## The five box rules' "execute: the five box rules table"
hasref '## Known rejections' "execute: the known rejections section"
hasref '| box | rule |' "execute: the rule table header"
hasref '| `codescout` | A codescout skill, hook or tool writes it, or it measures codescout tool use. |' "execute: rule row codescout"
hasref '| `quality` | A defect or a gap that someone found: something is wrong or missing. |' "execute: rule row quality"
hasref '| `knowledge` | Read to learn what is true or what was decided. |' "execute: rule row knowledge"
hasref '| `runtime` | Read to decide what to do next; the root ledger lives here. |' "execute: rule row runtime"
hasref '| `knowledge-log` | The log of one work stream, kept as history. |' "execute: rule row knowledge-log"
hasrefline "execute: the table identifies the binary source" 'Codescout 0.15.0' 'DEFAULT_BOXES'
hasref 'A note is known when every collection address it names has a `layout-note` row with `decision` `rejected`' "execute: the definition of known"
hasref 'A note that names several collections is known only when every one has a rejected row.' "execute: a note of several collections needs every one rejected"
hasref 'A deferred row is never known.' "execute: a deferred row is never known"
hasref 'A rejection stands until the operator reopens it.' "execute: a rejection stands until reopened"
hasrefline "execute: --all is required, it reads a row closed as mined" '`--all` is required' '`mined`'
hasrefline "execute: the title of a rejected row ends with its source, its key starts with the date" 'ends with its `source`' 'key starts with the date'
hasref 'A row with status `dropped` is not a rejection that stands' "execute: a dropped row does not make a note known"
hasref 'A row closed `mined` still makes its note known.' "execute: a mined row still makes its note known"
hasrefline "execute: on reopen the rejected row is closed dropped with the reason reopened <date>" 'reopen' 'codescout box codescout/layout close <entry> dropped --text reason -' 'reopened <date>'
hasrefline "execute: the call prints each row's status" 'prints each row' 'status'
hasref 'A run that stops at a refusal still makes the call after Execute; a row not run gets `none`.' "execute: a run that stops at a refusal still records"
hasrefline "execute: a same-day reopen files its row under the next key" 'does not block its title' 'next free key'
hasrefline "Gate: on reopen the rejected row is closed dropped" 'reopen' 'dropped'
hasline "findings: a same-summary note makes one row per collection" 'Each finding becomes at most one plan row' 'same-summary note'
hasrefline "execute: mv: commits the by-hand files with the printed paths" '`mv:<box>/<collection>`' 'Commit the files you fixed, by exact name' 'printed commit line' "trailer"
hasline "rules: commit the printed paths and the by-hand files" 'Commit only the paths a command prints and the by-hand files you fixed, by exact name.'
hasline "gate: the reference is read before the first bootstrap step" 'bootstrap' 'before the first step'
hasrefline "the reference title covers the gate, filing and execute" '# Gate, filing and execute'
if grep -qE 'codescout box layout (record|check)' "$SKILL" "$REF"; then fail "one spelling of the layout collection" "found 'codescout box layout record|check'"; else pass "one spelling of the layout collection (codescout/layout)"; fi

# final-review wave: I2, I3, I4, M6
hasline "Record: the source cell comes from the table decided at the gate" 'Take each row' '`source`' 'table decided at the gate' 'never from the filed plan'
hasrefline "Close: an mv: row is executed when its target exists; box mv rewrites its source cell" 'Executed when its target collection exists' 'rewrites the row' 'source cell to the target'
if grep -F -- '- `mv:<box>/<collection>`' "$REF" | grep -qF 'its source is gone'; then fail "mv: close rule does not wait for the source to go" "the text still says its source is gone"; else pass "mv: close rule does not wait for the source to go"; fi
hasline "target choice: the rule of a box not made yet is in the table" 'A box not made yet has no rule' '`references/execute.md`'
if grep -qF -- '--project' "$SKILL" "$REF"; then fail "record has no --project flag" "the skill text names --project"; else pass "record has no --project flag in the skill text"; fi
FR=$(grep -nF 'lists no `codescout/layout` collection, make it first' "$SKILL" | head -1 | cut -d: -f1)
RR=$(grep -nF 'run `record` twice' "$SKILL" | head -1 | cut -d: -f1)
if [ -n "$FR" ] && [ -n "$RR" ] && [ "$FR" -lt "$RR" ]; then pass "the box is made ($FR) before the first record call ($RR)"; else fail "make the layout box before record" "first-run line '${FR:-none}', record line '${RR:-none}'"; fi
hasrefline "references/execute.md holds the rejected-candidate rule" 'A rejected box candidate'

# boxes outside the five, typed collections, templates, unplanned changes (references/boxes.md);
# each quoted refusal was observed with codescout 0.15.0 (task 4 report)
[ -f "$BREF" ] && pass "references/boxes.md exists" || fail "references/boxes.md exists" "absent"
head -1 "$BREF" 2>/dev/null | grep -q '^# ' && pass "references/boxes.md starts with a one-line title" || fail "boxes title" "line 1 is not a '# ' heading"
for h in '## The rule of a box' '## A row to a new box' '## Typed collections' '## Templates' '## Scripts index' '## Unplanned changes'; do
  grep -qxF -- "$h" "$BREF" 2>/dev/null && pass "boxes.md heading: $h" || fail "boxes.md heading: $h" "absent"
done
inorder "$SKILL" "Findings: the first available rule wins in summary, body, default order" 'take the first available value' '`boxes[].summary`' 'the first sentence of the body of `docs/boxes/<box>/readme.md`' '(references/execute.md#the-five-box-rules)'
hasbref '[The rule of a box](../SKILL.md#the-rule-of-a-box)' "boxes.md points to the rule lookup in SKILL.md"
if anchor_errors="$(python3 - "$SKILL" "$BREF" "$FREF" "$REF" <<'PY'
import re
import sys
from pathlib import Path

broken = []
for document in map(Path, sys.argv[1:]):
    for relative, fragment in re.findall(r"\]\(([^)#]*?)#([a-z0-9-]+)\)", document.read_text()):
        if "://" in relative:
            continue
        target = document.parent / relative if relative else document
        headings = re.findall(r"^#{1,6}\s+(.+)$", target.read_text(), re.M) if target.is_file() else []
        anchors = {re.sub(r"[^a-z0-9 -]", "", heading.lower()).replace(" ", "-") for heading in headings}
        if fragment not in anchors:
            broken.append(f"{document.name}: {relative}#{fragment}")
if broken:
    print("\n".join(broken))
    raise SystemExit(1)
PY
)"; then
  pass "box-layout Markdown links point to existing headings"
else
  fail "box-layout Markdown headings" "$anchor_errors"
fi
if grep -qF 'the first sentence of the body of `docs/boxes/<box>/readme.md`' "$BREF" "$FREF"; then
  fail "the references leave the box rule lookup in SKILL.md" "found a second lookup"
else
  pass "the references leave the box rule lookup in SKILL.md"
fi
hasbrefline "boxes.md: the binary reads summary from the frontmatter only" '"summary": null'
hasbrefline "boxes.md: a row to a missing box carries its rule in the reason" '`reason` cell' 'rule of that box in one sentence'
hasbrefline "boxes.md: the made box readme gets summary in its frontmatter" 'summary: <the rule>' 'frontmatter'
hasbrefline "boxes.md: the four typed templates and their types" '`issues`, `adr`, `laws` and `residuals`' '`bug`, `decision`, `law` and `task`'
hasbrefline "boxes.md: the kinds, required fields and values are the card's" 'passes `--kind`' 'the kinds, fields and values its card (`codescout box <address>`) lists'
if grep -qF -e '--severity <high|med|low>' -e 'lists the kinds `bug` and `friction`' "$BREF"; then fail "boxes.md: no universal severity or kind values" "boxes.md states this repository's values as the type's"; else pass "boxes.md: no universal severity or kind values"; fi
hasbref 'NOT DONE — the target fields are invalid: field "severity" is required by the collection readme and the entry has none (one of "high", "med", "low")' "boxes.md quotes: promote into a bug collection without severity"
hasbref 'NOT DONE — box `quality/bugs` does not declare the status `promoted`, so an entry cannot be promoted out of it' "boxes.md quotes: promote out of a typed collection"
hasbref '`statuses` belongs to the type, and the readme names bug, delete `statuses`' "boxes.md quotes: a typed readme cannot declare statuses"
hasbrefline "boxes.md: a typed collection is a merge or refile target only" 'typed collection as target only, never as source'
hasbref 'NOT DONE — `quality/bugs` is a ledger, and a ledger has no end' "boxes.md quotes: end refuses a typed ledger"
hasbref 'NOT DONE — `done` is not a status that box `quality/bugs` declares' "boxes.md quotes: close done refuses in a bug collection"
hasbrefline "boxes.md: repository templates are marked (repo)" '.codescout/box/templates/<name>/' '`(repo)`'
hasbref '`kind` is not allowed in a template: the caller gives the title, and `box new` writes `kind` and the rest' "boxes.md quotes: kind refused in a template"
hasbref '`title` is not allowed in a template' "boxes.md quotes: title refused in a template"
hasbref '`summary` is required: one line saying what the template is for' "boxes.md quotes: summary required in a template"
hasbref '`lifetime` is required: stream, ledger or scratch' "boxes.md quotes: lifetime required in a template"
hasbref 'required key `entry_kinds` is missing | required key `statuses` is missing | required key `initial_status` is missing' "boxes.md quotes: the untyped keys required in a template"
hasbrefline "boxes.md: the scripts index gap is in the collection check" 'codescout box <address> check --json' '`scripts_index`'
hasbrefline "boxes.md: the skill fixes no scripts index" 'fix nothing'
hasbref 'python3 <skill dir>/layout_changes.py <repo> --json' "boxes.md: unplanned changes come from layout_changes.py"
hasbrefline "boxes.md: the skill collections are left out" '`codescout/recon`, `codescout/hygiene`, `codescout/pika`, `codescout/prompt-hamsa` and `codescout/layout`'
hasbrefline "boxes.md: drop only a change a row of the newest plan made, matched on its target address" 'Before the gate, drop a change that a row of the newest plan entry made' 'its target address' 'is the target address of a row'
hasbrefline "boxes.md: an archive change is dropped only for a row of that source with target archive" 'an `archive` of the `source` of a row whose target is `archive`'
if grep -qF 'a row of the newest plan entry names' "$BREF" "$FREF" 2>/dev/null; then fail "no drop by a mentioned address" "boxes.md or findings.md drops a change for any address the plan names"; else pass "no drop by a mentioned address"; fi
hasbrefline "boxes.md: each change receives its own record and verdict" 'one `record` row per change' 'Separate changes keep separate entries'
inorder "$BREF" "boxes.md: a typed target takes --kind, else the type's kind" 'passes `--kind` (a kind the target lists)' 'each field the type requires' 'without `--kind` the entry takes the type' 
if grep -qF 'and the entry takes the type' "$BREF" 2>/dev/null; then fail "one --kind rule" "boxes.md still says the entry always takes the type's kind"; else pass "one --kind rule"; fi
hasrefline "execute: --kind when the target lists several kinds, typed fields in boxes.md" '`--kind <kind>` when the target lists several kinds' '`references/boxes.md`'
if grep -qF 'in the order they come' "$BREF" 2>/dev/null; then fail "templates: no order claim" "boxes.md claims an order of the refusals"; else pass "templates: no order claim"; fi
hasbrefline "templates: write the whole contract at once" 'Write the whole contract' 'at once'
hasbref 'made without a plan: <sha> <date> <source> -> <target>' "boxes.md: the gate line of an unplanned change"
hasbrefline "boxes.md: an unplanned record carries the exact commit" 'finding `unplanned`' 'full `sha` in `change_sha`'
hasbrefline "boxes.md: keep is approved done, a mistake rejected none" 'decision `approved` and outcome `done`' 'decision `rejected` and outcome `none`'
hasbrefline "boxes.md: an unplanned-only run checkpoints without filing a plan" 'only rows are unplanned changes' 'without filing a plan'
hasfref '[Findings](../SKILL.md#2-findings)' "findings.md points to the detection and proposal table"
for finding in 'box without a rule' 'empty box' 'unplanned change'; do
  if grep -qE "^\\| $finding \\|[^|]+\\|[^|]+\\|$" "$FREF"; then
    fail "findings.md does not duplicate $finding" "found a second detection and proposal row"
  else
    pass "findings.md does not duplicate $finding"
  fi
done
hasfrefline "findings.md: record values of the box and unplanned findings" '`empty box` uses `empty-box`' '`box without a rule` uses `no-rule`' '`unplanned change` uses `unplanned`'
hasline "Record points to the codes for box and unplanned findings" 'box and unplanned findings' '(references/findings.md#record-values-for-box-and-unplanned-findings)'
hasrefline "execute: record findings list empty-box and no-rule" 'JSON lines on stdin' '`empty-box`' '`no-rule`'
hasfrefline "findings.md: unused box skips a folder git ignores" '`unused box` skips a collection' '`git check-ignore -q <dir>`'
hasref 'NOT DONE — box `<box>` holds no collection' "execute quotes: no verb removes an empty box"
# execute.md: the table is the rule of a default box not made yet; the box-key rows
hasrefline "execute: default rules link to the rule lookup" 'for a default box' '(../SKILL.md#the-rule-of-a-box)'
hasrefline "execute: an archive row of a box key removes its readme by path" '`archive` row whose source is a box key' 'git rm -- docs/boxes/<box>/readme.md'
hasrefline "execute: a summary row of a box key writes the frontmatter" '`summary:` row whose source is a box key' 'frontmatter of `docs/boxes/<box>/readme.md`'

# SKILL.md around one idea: the layout, three sources, a pointer per reference (task 5)
has 'The layout is what `codescout box --json` lists' "idea: the layout is what codescout box --json lists"
hasline "idea: every key of boxes[] is a box, default or not" 'each key of `boxes[]` is a box' 'one of the five default boxes or not'
hasline "idea: reconcile, one row per disagreement, gate, execute, record" 'three sources' 'one plan row' 'gate every row' 'records every row in `codescout/layout`'
hasline "source 1: what the binary reports" 'Source 1, what the binary reports' '`codescout box check --json`' '`root_problems`'
hasline "source 2: records with no box" 'Source 2, records with no box' '`layout_inventory.py`'
hasline "source 3: layout changes since the last record" 'Source 3, layout changes since the last record' '`layout_changes.py`'
has 'python3 <skill dir>/layout_changes.py <repo> --json' "survey runs layout_changes.py with --json"
LC=$(grep -nF 'layout_changes.py <repo> --json' "$SKILL" | head -1 | cut -d: -f1)
if [ -n "$CK" ] && [ -n "$LC" ] && [ "$CK" -lt "$LC" ]; then pass "survey: layout_changes.py ($LC) runs after the check ($CK)"; else fail "survey: layout_changes.py order" "check '${CK:-none}', layout_changes '${LC:-none}'"; fi
hasline "pointer: references/boxes.md and its trigger, on one line" 'Read `references/boxes.md` before a `new:` row, and when' 'a box that `boxes[]` does not list' 'a collection readme with `type:`' 'a `new:` row' 'a `scripts/` folder' '`layout_changes.py` lists a change'
if grep -F 'Read `references/' "$SKILL" | grep -qF 'a box has no `summary`'; then fail "pointers: no trigger that fires on every run" "a pointer still reads 'a box has no \`summary\`'"; else pass "pointers: no trigger that fires on every run"; fi
hasline "idea: lines no row fixes are relayed as printed" '`root_problems`' '`scripts_index`' 'relayed as printed'
has 'The JSON gives the entry its topic, which `codescout box check` requires.' "file: the plan's JSON gives the entry its topic"
hasline "survey: the scripts index comes from the collection check of each collection with scripts/" 'for each collection with a `scripts/` folder' 'codescout box <address> check --json' '`scripts_index`'
hasline "survey: the readme of each box with no summary is read" 'for each box with no `summary`, its readme'
for finding in 'box without a rule' 'empty box' 'unplanned change'; do
  grep -qE "^\| $finding \|[^|]+\|[^|]+\|$" "$SKILL" && pass "finding row in SKILL.md: $finding" || fail "finding row in SKILL.md: $finding" "no 3-cell table row"
done
hasline "finding row: box without a rule uses the rule lookup" '| box without a rule |' '(#the-rule-of-a-box)'
hasline "finding row: an empty box only gets an archive proposal" '| empty box |' 'whose `collections` is empty;' 'gets no `box without a rule` row' '`archive` of the box key'
hasline "finding row routes unplanned changes to the filter and gate" '| unplanned change |' '(references/boxes.md#unplanned-changes)' 'one gate line'
hasline "findings: the pointer names the unused box trigger" '`references/findings.md`' 'an `unused box` row'
if grep -qF 'holds the detail of four findings' "$SKILL"; then fail "findings: no stale count of findings" "SKILL.md still says 'holds the detail of four findings'"; else pass "findings: no stale count of findings"; fi
if grep -qF 'A `mv:` or `new:` row names one of the five boxes' "$SKILL"; then fail "plan: no row limited to the five boxes" "the five-box rule is still in SKILL.md"; else pass "plan: no row limited to the five boxes"; fi
hasline "plan: a row may name any box, its rule beside it" 'A row may name any box' '(#the-rule-of-a-box)'
hasline "plan: a box not made yet outside the five carries its rule in the reason" 'A box not made yet has no rule' 'for another box the `reason` cell carries its rule in one sentence'
hasline "plan: a box key is a source" '`source`:' 'a box key'
hasline "gate: unplanned changes show below the table as one block" 'made without a plan' '`references/boxes.md`' '"Unplanned changes"'
hasline "gate: root_problems and scripts_index lines are relayed, not fixed" '`root_problems`' '`scripts_index`' 'fixes neither'
hasline "file: a run with no plan row files no plan" 'A run with no plan row files no plan'
hasline "execute: a row to a box not listed writes the rule of the box" 'A row into a box not in `boxes[]` also writes its rule' '"A row to a new box"'
hasline "execute: section 6 points to execute.md for every target, mv: and summary: included" 'The rules of each target' '`mv:`' '`summary:`' '`references/execute.md`'
hasrefline "close: a summary: row of a box key is executed by its summary: line" '`summary:` row whose source is a box key' 'Executed when the readme has the new `summary:` line'
hasrefline "close: an archive row of a box key is executed when its readme is gone" '`archive` row whose source is a box key' 'Executed when its readme is gone'
hasline "close: the run has a done-condition" 'The run is done when' 'recorded' 'if one was filed' 'closed'
hasline "rules: a template is listed by the binary or a template folder" 'The plan names a template only if' '`codescout box new`' 'template folder'
if grep -qF 'must pass `--kind`' "$BREF" 2>/dev/null; then fail "boxes.md: one --kind verb" "boxes.md still says 'must pass'"; else pass "boxes.md: one --kind verb"; fi

echo "$PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
