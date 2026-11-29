#!/usr/bin/env bash
# Colocated structural test for the box-layout skill. PHRASE-MATCHING: it proves the text names what
# it must (the survey calls, the findings, the plan contract and lifecycle), not that an agent
# follows it. The command lines are proven against the binary by hand (task report).
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL="$SCRIPT_DIR/SKILL.md"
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
[ "$SIZE" -lt 12288 ] && pass "SKILL.md is $SIZE bytes (< 12288)" || fail "size" "$SIZE bytes"

# survey calls
has 'layout_inventory.py <repo> --json' "survey runs layout_inventory.py with --json"
has 'codescout box --json' "survey reads codescout box --json"
has 'codescout box check' "survey reads codescout box check"
has 'The survey writes nothing to the project tree' "survey states what it writes"
has 'A row with status `template` is never a plan row.' "a template row is never a plan row"
hasline "an untracked row is not a plan row" '`last_touch` `untracked` is not a plan row' 'commit it first, or leave it out of the plan'
hasline "the live bug files of one folder are one plan row" 'The `bug-file` rows of one folder whose `archive` is null make ONE plan row' '`source` the folder' 'shape `bug-file`' 'count of files'
hasline "a bug folder row is executed when it holds no bug file" 'A row counts as executed' 'a bug folder holds no bug file, and,'
grep -qF 'but its template' "$SKILL" && fail "no template kept in a migrated bug folder" "found 'but its template'" || pass "no template kept in a migrated bug folder"
for t in 'the `recon-box` folder of skill `codescout-companion:reconnaissance`' 'the `hygiene-box` folder of `codescout-companion:tracker-hygiene`' 'the `pika-box` folder of the `buddy` skill `codescout-pika`'; do
  has "$t" "template folder named by its owner skill: ${t%% folder*}"
done
grep -qF '<skill dir>/recon-box' "$SKILL" && fail "no <skill dir>/recon-box" "it resolves to box-layout/recon-box" || pass "no <skill dir>/recon-box"
hasline "unused box skips a ledger" '| unused box |' '`lifecycle` is not `ledger`'
hasline "no-box destination is asked at the gate" '`no-box`: move it out' 'into the folder the operator names at the gate'

# findings, each as a table row that carries its detect and proposal cells
for finding in 'homeless records' 'unused box' 'misused box' 'redundant boxes' 'box candidate' 'no-box source' 'ledger in memory'; do
  grep -qE "^\| $finding \|[^|]+\|[^|]+\|$" "$SKILL" && pass "finding row: $finding" || fail "finding row: $finding" "no 3-cell table row"
done
hasline "unused box row holds the 60-day threshold" '| unused box |' 'older than 60 days'
hasline "precedence: archive set beats shape document" 'Precedence' '`archive` set' 'also when its shape is `document`'
hasline "no-box is the plan's verdict, not a script value" '`no-box` is the plan' 'the script never prints it'
hasline "candidate topic entries move with promote" 'codescout box <from> promote <entry> --to <box>/<collection>' 'one call per entry'

# the plan contract
has 'source | shape | target | reason' "plan columns"
has 'Box layout YYYY-MM-DD' "plan title"
has '  - `<box>/<collection>` (an existing collection takes the records),' "target form: existing collection"
has '  - `new:<template> <box>/<collection>` (make it from that template),' "target form: new:<template>"
has '  - `archive` (retire or archive whole),' "target form: archive"
has '  - `no-box` (not a record ledger).' "target form: no-box"
has 'The plan lists only approved rows. A rejected or deferred row is not filed.' "plan lists approved rows only"

# gate
has 'The operator answers per row: approve, approve with another target, reject or defer.' "gate: approve, another target, reject or defer"
hasline "gate: another target replaces an archive proposal" 'Another target replaces the proposed one in the filed row' 'marks `archive` that the operator keeps gets `no-box` or a box target'
hasline "precedence: the gate may override archive" 'Precedence' 'unless the operator gives it another target at the gate'
has 'Each of its three steps is its own approval. When the operator declines, nothing is filed and the run stops.' "bootstrap: per-step approval, decline stops"
hasline "bootstrap diff guard" 'git diff -- .gitignore' 'never commit them'
IGN=$(grep -nF 'Run `git diff -- .gitignore`' "$SKILL" | head -1 | cut -d: -f1)
NEW=$(grep -nF 'codescout box new runtime --title Runtime' "$SKILL" | head -1 | cut -d: -f1)
if [ -n "$IGN" ] && [ -n "$NEW" ] && [ "$IGN" -lt "$NEW" ]; then
  pass "the ignore step ($IGN) comes before box new runtime ($NEW)"
else
  fail "bootstrap order" "ignore step '${IGN:-none}', box new line '${NEW:-none}'"
fi
has '/.codescout/derived.db*' "bootstrap names the ignore line"

# filing: the plan add carries topics; lifecycle
has "--text body - '{\"fields\":{\"topics\":[\"box-layout\"]}}' < plan.md" "plan add carries the box-layout topic under fields"
has 'Consumers read the newest open `Box layout` entry.' "consumers read the newest open plan"
hasline "older open plan: supersede closes it as superseded" 'An older open plan' 'close the old one in one call' '`superseded`'
has 'codescout box runtime/runtime supersede <old key>... --title "Box layout YYYY-MM-DD"' "supersede line for an older plan"
hasline "same-day plan: add refuses, edit the rows" "A plan titled with today's date is open" '`add` refuses a second one' 'codescout box runtime/runtime edit <key> --old'
hasline "same-day closed plan: reopen call carries status open" "If today's plan is closed" 'reopen call' '"patch":{"status":"open"}' 'run it as printed'
hasline "no-box move: doc move action with id and new_rel_path, no executed doc() call" '`no-box`: move it out' "the \`doc\` tool's \`move\` action" '`id` and `new_rel_path`'
if grep -qE 'doc\(action="move"' "$SKILL"; then
  fail "no bare doc(action=\"move\") call" "tests/test-skill-call-legality.sh would execute it against its fixture"
else
  pass "no doc(action=\"move\") call spelled out (the legality test would execute it)"
fi

# not_a_box: nested under fields, topics value is the candidate's topic
has '{"fields":{"not_a_box":"<topic>","topics":["<topic>"]}}' "not_a_box nested under fields, topics value is <topic>"
if grep -F '"not_a_box"' "$SKILL" | grep -qF '"topics":["layout"]'; then
  fail "not_a_box topics value is not a fixed word" "a fixed topic word follows not_a_box"
else
  pass "not_a_box topics value is not a fixed word"
fi
hasline "not_a_box topic is the candidate's own" 'the topics value is the candidate' 'own topic'

# execute the approved rows
has '## 6. Execute the approved rows' "execute step exists"
has 'Execute the rows of the filed plan, row by row. Show each result and stop at a refusal. A rejected or deferred row is not executed.' "execute: filed plan, row by row, stop at a refusal, rejected or deferred row not executed"
has 'A command that prints a git line commits nothing: run that line, by exact name.' "execute: run the printed git line"
has '- `new:<template> <box>/<collection>`: `codescout box new <template> <box>/<collection> --title "<title>"`.' "execute: new: row runs codescout box new with a title"
hasline "execute: skill-folder template is a folder path" 'For a skill-folder template' 'its folder path'
hasline "execute: NOT DONE about .gitignore means commit that line first" 'prints `NOT DONE` about the `.gitignore` line' 'commit that line first'
hasline "execute: Grown from line is added before the commit of the printed paths, readme among them" 'add the `**Grown from:**` line to the new readme before the commit' 'Then commit the paths `box new` printed, the readme among them.'
hasline "execute: box candidate promotes each open entry, --kind when several kinds" 'Then move each open entry of the topic' 'codescout box <from> promote <entry> --to <box>/<collection>' '--kind <kind>'
hasline "execute: no-box row uses the doc move action in prose, id is a key, commit stage_together" '- `no-box`:' "the \`doc\` tool's \`move\` action" 'never a path' 'commit the paths of `stage_together`'
has '- `archive` row whose source is a flat file: not executed here; the tracker hygiene sweep archives it.' "execute: flat-file archive rows are not executed here"
hasline "execute: archive row on a collection address is retired by end" '- `archive` row whose source is a collection address:' 'codescout box <box>/<collection> end' 'a ledger and a collection with an open entry' 'tell the operator, no move'
hasline "execute: merge or refile by promote, real refusals" '- Merge or refile:' 'codescout box <from> promote <entry> --to <box>/<collection>' 'a closed entry, the same collection as target' 'lacks the line `promoted: terminal`' 'end` the source when it is a stream with no open entry left'
if grep -qF 'same box' "$SKILL"; then fail "no same-box refusal claim" "SKILL.md says 'same box' (a promote into another collection of the same box works)"; else pass "no same-box refusal claim"; fi
if grep -F 'codescout box promote <entry>' "$SKILL" >/dev/null; then fail "one spelling of promote" "found 'codescout box promote <entry>'"; else pass "one spelling of promote"; fi
has "- The move of a flat file's or a bug folder's records into an existing collection is not done by this skill. It makes sure the target collection exists." "execute: records move into an existing collection is not done here"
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
hasline "executed: flat file, collection address and topic rows" 'A row counts as executed when its source is done' 'a flat file is gone from its folder' 'the target collection holds its entries' 'a collection address is retired or merged' 'a `topic <name>` row has its open entries promoted'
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

echo "$PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
