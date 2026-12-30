#!/usr/bin/env bash
# Fixture test for the layout notes of `codescout box check --json`: one collection per note shape,
# made with the real binary in a temp git repo. A repository without such a collection has no note.
# SKIP (never FAIL) when `codescout` is not found. It proves the binary's note texts the skill reads.
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RECON_BOX="$SCRIPT_DIR/../reconnaissance/recon-box"
LAYOUT_BOX="$SCRIPT_DIR/layout-box"
REF="$SCRIPT_DIR/references/execute.md"
PASS=0; FAIL=0
pass() { echo "PASS: $1"; PASS=$((PASS+1)); }
fail() { echo "FAIL: $1 -- $2"; FAIL=$((FAIL+1)); }

if ! command -v codescout >/dev/null 2>&1; then
  echo "SKIP: codescout not found; the layout-note fixture was NOT run"
  exit 0
fi
if ! command -v jq >/dev/null 2>&1; then
  echo "SKIP: jq not found; the layout-note fixture was NOT run"
  exit 0
fi

TMP="$(mktemp -d "${TMPDIR:-/tmp}/layout-fixture-XXXXXX")"
trap 'rm -rf "$TMP"' EXIT

# newrepo DIR: a git repo whose .gitignore holds the derived-db line, with the root ledger
newrepo() {
  mkdir -p "$1" && cd "$1" || return 1
  git init -q . && git config user.email t@t && git config user.name t
  printf '/.codescout/derived.db*\n' > .gitignore && git add .gitignore && git commit -qm init
  codescout box new runtime --title Runtime >/dev/null 2>&1
  git add .gitignore docs && git commit -qm runtime
}
# mk TEMPLATE ADDRESS TITLE: make a collection and commit it by directory
mk() {
  codescout box new "$1" "$2" --title "$3" >/dev/null 2>&1 || return 1
  git add .gitignore docs && git commit -qm "$2"
}

# repo A: one collection per note shape
( newrepo "$TMP/a" \
  && mk issues bugs/bugs Bugs \
  && mk "$RECON_BOX" notes/recon Recon \
  && mk worklog a/one One \
  && mk worklog a/two Two ) || { fail "fixture repo A" "could not make the collections"; echo "$PASS passed, $FAIL failed"; exit 1; }

cd "$TMP/a" || exit 1
J=$(codescout box check --json 2>/dev/null)
N=$(printf '%s' "$J" | jq '.layout_notes | length' 2>/dev/null)
[ "$N" = "3" ] && pass "three layout notes, one per shape" || fail "three layout notes" "got '${N:-none}': $(printf '%s' "$J" | jq -c '.layout_notes' 2>/dev/null)"
for shape in 'repeats its box name' "is a skill's collection" 'carry the same summary'; do
  C=$(printf '%s' "$J" | jq --arg s "$shape" '[.layout_notes[] | select(contains($s))] | length' 2>/dev/null)
  [ "$C" = "1" ] && pass "one note holds: $shape" || fail "note shape: $shape" "count '${C:-none}'"
done
printf '%s' "$J" | jq -e '.layout_notes[] | select(contains("repeats its box name")) | contains("codescout box mv bugs/bugs <box>/<name>")' >/dev/null 2>&1 \
  && pass "the repeated-name note carries the move line with <box>/<name>" || fail "repeated-name note text" "no 'codescout box mv bugs/bugs <box>/<name>'"
printf '%s' "$J" | jq -e '.layout_notes[] | select(contains("is a skill'"'"'s collection")) | contains("codescout box mv notes/recon ")' >/dev/null 2>&1 \
  && pass "the skill-collection note carries the move line with its target" || fail "skill-collection note text" "no 'codescout box mv notes/recon <to>'"
printf '%s' "$J" | jq -e '.layout_notes[] | select(contains("carry the same summary")) | contains("a/one") and contains("a/two")' >/dev/null 2>&1 \
  && pass "the same-summary note lists both collections" || fail "same-summary note text" "a/one and a/two not both named"

out=$(codescout box mv bugs/bugs quality/bugs 2>&1); rc=$?
[ "$rc" -eq 0 ] && pass "codescout box mv bugs/bugs quality/bugs (dry run) exits 0" || fail "box mv dry run" "rc $rc: $out"
printf '%s' "$out" | grep -q 'a dry run' && pass "the dry run says nothing was written" || fail "box mv dry run text" "no 'a dry run' in: $out"
[ -d docs/boxes/bugs/bugs ] && pass "the dry run left the collection in place" || fail "dry run wrote" "docs/boxes/bugs/bugs is gone"

# repo B: no such collection, no note
( newrepo "$TMP/b" && mk worklog solo/one One ) || { fail "fixture repo B" "could not make the collection"; echo "$PASS passed, $FAIL failed"; exit 1; }
cd "$TMP/b" || exit 1
JB=$(codescout box check --json 2>/dev/null)
printf '%s' "$JB" | jq -e '.layout_notes == []' >/dev/null 2>&1 \
  && pass "a repository without such a collection has layout_notes == []" || fail "no notes expected" "$(printf '%s' "$JB" | jq -c '.layout_notes' 2>/dev/null)"

# repo C: the five box rules of references/execute.md equal the rules the binary writes into the readmes
( newrepo "$TMP/c" \
  && mk worklog codescout/x X \
  && mk worklog quality/x X \
  && mk worklog knowledge/x X \
  && mk worklog knowledge-log/x X ) || { fail "fixture repo C" "could not make the five default boxes"; echo "$PASS passed, $FAIL failed"; exit 1; }
cd "$TMP/c" || exit 1
SUMMARIES=$(codescout box --json 2>/dev/null | jq -r '.boxes[] | "\(.key)\t\(.summary)"' 2>/dev/null)
for k in codescout quality knowledge runtime knowledge-log; do
  want=$(printf '%s\n' "$SUMMARIES" | awk -F'\t' -v k="$k" '$1==k{print $2}')
  got=$(sed -n "s/^| \`$k\` | \(.*\) |\$/\1/p" "$REF")
  if [ -z "$got" ]; then fail "rule table: row of box $k" "no '| \`$k\` | <rule> |' row in references/execute.md"
  elif [ "$got" = "$want" ]; then pass "rule table: box $k equals the binary's summary"
  else fail "rule table: box $k" "table '$got' vs binary '${want:-none}'"; fi
done
NROWS=$(grep -cE '^\| `[a-z-]+` \| ' "$REF")
[ "$NROWS" = "5" ] && pass "the rule table has five rows" || fail "rule table rows" "found $NROWS rows of the form '| \`box\` | rule |'"

# repo D: known rejections. A rejected layout-note row is read by `list --all --decision rejected --finding layout-note`,
# also closed as `mined`; a deferred row and a rejected row of another finding are not.
( newrepo "$TMP/d" && mk "$LAYOUT_BOX" codescout/layout "Layout proposals" ) || { fail "fixture repo D" "could not make codescout/layout"; echo "$PASS passed, $FAIL failed"; exit 1; }
cd "$TMP/d" || exit 1
REC=$(cat <<'EOF' | codescout box codescout/layout record 2>&1
{"finding":"layout-note","source":"bugs/bugs","target":"mv:quality/bugs","decision":"rejected","outcome":"none"}
{"finding":"layout-note","source":"notes/recon","target":"mv:codescout/recon","decision":"deferred","outcome":"none"}
{"finding":"homeless","source":"docs/trackers/x.md","target":"no-box","decision":"rejected","outcome":"none"}
EOF
)
printf '%s' "$REC" | grep -q '^committed ' && pass "record files the three rows" || fail "record of the three rows" "$(printf '%s' "$REC" | head -c 300)"
REJ="codescout box codescout/layout list --all --decision rejected --finding layout-note"
R1=$($REJ 2>&1)
printf '%s\n' "$R1" | grep -q 'layout-note-bugs-bugs.*layout-note bugs/bugs' && pass "the rejected layout-note row is listed" || fail "rejected layout-note listed" "$R1"
printf '%s\n' "$R1" | grep -q 'notes/recon' && fail "a deferred layout-note row is not listed" "$R1" || pass "a deferred layout-note row is not listed"
printf '%s\n' "$R1" | grep -q 'homeless' && fail "a rejected row of another finding is not listed" "$R1" || pass "a rejected row of another finding is not listed"
KEY=$(printf '%s\n' "$R1" | awk '/layout-note bugs\/bugs/{print $1; exit}')
printf '%s' "$KEY" | grep -Eq '^[0-9]{4}-[0-9]{2}-[0-9]{2}-' && pass "the key starts with the date" || fail "key shape" "'$KEY'"
codescout box codescout/layout close "$KEY" mined --text reason - <<< "mined" >/dev/null 2>&1 && git add docs && git commit -qm close \
  || fail "close the rejected row as mined" "close or commit failed"
R2=$(codescout box codescout/layout list 2>&1)
printf '%s\n' "$R2" | grep -q 'bugs/bugs' && fail "list without --all hides a row closed as mined" "$R2" || pass "list without --all hides a row closed as mined"
R3=$($REJ 2>&1)
printf '%s\n' "$R3" | grep -q "$KEY.*mined" && pass "the call with --all still prints the row closed as mined" || fail "mined row listed with --all" "$R3"

# repo E: a reopen closes the rejected row `dropped`. The call still prints it, with its status, so a reader can skip it.
# `record` then files the row again on the same day, under the next free key, and skips a third one; a row of an
# earlier day does not block (the date prefix of the key is moved to the day before to stand for a later run).
( newrepo "$TMP/e" && mk "$LAYOUT_BOX" codescout/layout "Layout proposals" ) || { fail "fixture repo E" "could not make codescout/layout"; echo "$PASS passed, $FAIL failed"; exit 1; }
cd "$TMP/e" || exit 1
ROW='{"finding":"layout-note","source":"bugs/bugs","target":"mv:quality/bugs","decision":"%s","outcome":"none"}\n'
printf "$ROW" rejected | codescout box codescout/layout record >/dev/null 2>&1 || fail "record of the rejected row" "record failed"
KEYE=$($REJ 2>&1 | awk '/layout-note bugs\/bugs/{print $1; exit}')
codescout box codescout/layout close "$KEYE" dropped --text reason - <<< "reopened $(date -u +%F)" >/dev/null 2>&1 && git add docs && git commit -qm drop \
  || fail "close the rejected row as dropped" "close or commit failed"
E1=$($REJ 2>&1)
printf '%s\n' "$E1" | grep -q "$KEYE.*dropped" && pass "the call with --all prints the dropped row with its status" || fail "dropped row listed with its status" "$E1"
E2=$(printf "$ROW" deferred | codescout box codescout/layout record 2>&1)
printf '%s\n' "$E2" | grep -q "^filed $KEYE-2\$" && pass "after a drop, a row of the same title and day is filed under the next key" || fail "same-day row after a drop" "$E2"
E2B=$(printf "$ROW" deferred | codescout box codescout/layout record 2>&1)
printf '%s\n' "$E2B" | grep -q '^skipped ' && pass "a row of the same title filed the same day is skipped while the old row is open" || fail "same-day row beside an open one" "$E2B"
codescout box codescout/layout close "$KEYE-2" dropped --text reason - <<< "again" >/dev/null 2>&1 && git add docs && git commit -qm drop2 || fail "close the second row as dropped" "close or commit failed"
git mv "docs/boxes/codescout/layout/$KEYE-2.md" "docs/boxes/codescout/layout/2000-01-01-${KEYE#????-??-??-}-2.md"
git mv "docs/boxes/codescout/layout/$KEYE.md" "docs/boxes/codescout/layout/2000-01-01-${KEYE#????-??-??-}.md" && git commit -qm older || fail "move the dropped row to an earlier day" "git mv failed"
E3=$(printf "$ROW" deferred | codescout box codescout/layout record 2>&1)
printf '%s\n' "$E3" | grep -q '^filed ' && pass "after a drop, a row of a later day is filed" || fail "later-day row after a drop" "$E3"

# repo F: a git repository with one commit and NO root ledger (not newrepo: it makes the root ledger). Each call
# (the four survey calls, then the first writes) runs alone, in a fresh copy of the repository, and `git status --short` is
# read after it. F1 holds a
# committed .gitignore with the derived-db line `/.codescout/derived.db*`; F2 holds a README only; F3 also holds `.hidden/`;
# F4 holds the derived-db line without the leading slash; F5 holds the right line, uncommitted.
mkf() {  # mkf DIR derived|plain|hidden|noslash|uncommitted
  mkdir -p "$1" && cd "$1" || return 1
  git init -q . && git config user.email t@t && git config user.name t
  printf 'x\n' > README && git add README
  case "$2" in
    derived) printf '/.codescout/derived.db*\n' > .gitignore && git add .gitignore;;
    hidden) printf '/.codescout/derived.db*\n.hidden/\n' > .gitignore && git add .gitignore;;
    noslash) printf '.codescout/derived.db*\n' > .gitignore && git add .gitignore;;
    uncommitted) git commit -qm init && printf '/.codescout/derived.db*\n' > .gitignore; return;;
  esac
  git commit -qm init
}
# surveycall BASE LABEL ARGS...: a fresh copy of BASE, one call; sets RC, OUT, ST (the status lines joined by '|')
surveycall() {
  local base="$1" label="$2"; shift 2
  rm -rf "$TMP/w-$label" && cp -a "$base" "$TMP/w-$label" && cd "$TMP/w-$label" || return 1
  OUT=$(codescout "$@" 2>&1); RC=$?
  ST=$(git status --short | tr '\n' '|')
  echo "F call: codescout $* -> exit $RC, git status --short: '${ST:-}'"
}
( mkf "$TMP/f1" derived && mkf "$TMP/f2" plain && mkf "$TMP/f3" hidden && mkf "$TMP/f4" noslash && mkf "$TMP/f5" uncommitted ) || { fail "fixture repo F" "could not make the repositories"; echo "$PASS passed, $FAIL failed"; exit 1; }
surveycall "$TMP/f1" f1c box check --json
printf '%s' "$OUT" | jq -e '.shown == false and (.not_shown | contains("no boxes"))' >/dev/null 2>&1 \
  && pass "F: box check --json answers shown false with a not_shown text 'no boxes in this repository'" || fail "F: check --json answer" "rc $RC: $(printf '%s' "$OUT" | head -c 300)"
[ -z "$ST" ] && pass "F: box check --json leaves git status --short empty" || fail "F: box check --json wrote into the tree" "'$ST'"
surveycall "$TMP/f1" f1j box --json
[ "$RC" = "2" ] && [ "$ST" = "" ] && printf '%s' "$OUT" | jq -e '.shown == false and (.not_shown | contains("no boxes"))' >/dev/null 2>&1 \
  && pass "F: box --json in a repository with the derived-db line: exit 2, shown false, and nothing written" || fail "F: box --json, derived line" "rc $RC, status '$ST', out: $(printf '%s' "$OUT" | head -c 200)"
surveycall "$TMP/f1" f1n box new
[ "$RC" = "0" ] && [ -z "$ST" ] && pass "F: box new (the list) leaves git status --short empty" || fail "F: box new writes" "rc $RC, status '$ST'"
surveycall "$TMP/f1" f1b box
[ "$RC" = "0" ] && [ -z "$ST" ] && [ ! -e .codescout ] && [ ! -e docs ] \
  && pass "F: box (no argument) writes nothing" || fail "F: box writes" "rc $RC, status '$ST'"
printf '%s' "$OUT" | grep -F 'codescout box add' | grep -qF 'codescout box new' \
  && pass "F: box (no argument) names the two commands that make the root ledger" || fail "F: box names the first write" "$(printf '%s' "$OUT" | head -c 400)"
surveycall "$TMP/f2" f2b box
[ "$RC" = "0" ] && [ -z "$ST" ] && pass "F: box (no argument) in a plain repository writes nothing" || fail "F: box writes, plain repository" "rc $RC, status '$ST'"
surveycall "$TMP/f2" f2j box --json
[ "$RC" = "2" ] && [ "$ST" = "" ] && printf '%s' "$OUT" | jq -e '.shown == false and (.not_shown | contains("no boxes"))' >/dev/null 2>&1 \
  && pass "F: box --json in a plain repository: exit 2, shown false, and nothing written" || fail "F: box --json, plain repository" "rc $RC, status '$ST', out: $(printf '%s' "$OUT" | head -c 200)"
surveycall "$TMP/f3" f3j box --json
[ "$RC" = "2" ] && [ "$ST" = "" ] && printf '%s' "$OUT" | jq -e '.shown == false and (.not_shown | contains("no boxes"))' >/dev/null 2>&1 \
  && pass "F: box --json where .gitignore holds .hidden/: exit 2, shown false, and nothing written" || fail "F: box --json, .hidden/ present" "rc $RC, status '$ST', out: $(printf '%s' "$OUT" | head -c 200)"
surveycall "$TMP/f4" f4j box --json
[ "$RC" = "2" ] && [ "$ST" = "" ] && printf '%s' "$OUT" | jq -e '.shown == false and (.not_shown | contains("no boxes"))' >/dev/null 2>&1 \
  && pass "F: box --json with the derived-db line without the leading slash: exit 2, shown false, and nothing written" || fail "F: box --json, no leading slash" "rc $RC, status '$ST', out: $(printf '%s' "$OUT" | head -c 200)"
surveycall "$TMP/f5" f5j box --json
[ "$RC" = "2" ] && [ "$ST" = "?? .gitignore|" ] && printf '%s' "$OUT" | jq -e '.shown == false and (.not_shown | contains("no boxes"))' >/dev/null 2>&1 \
  && pass "F: box --json with the right line uncommitted (the '?? .gitignore' is the fixture's own): exit 2, shown false, and nothing written" || fail "F: box --json, line uncommitted" "rc $RC, status '$ST', out: $(printf '%s' "$OUT" | head -c 200)"
# the first write: step 2 of the bootstrap, and the root `add`, each make the whole skeleton and commit nothing
SKELETON=' M .gitignore|?? .codescout/|?? docs/|'
# firstwrite LABEL ARGS...: the call makes the skeleton, prints it with its commit line, and check --json then answers
firstwrite() {
  local label="$1"; shift
  surveycall "$TMP/f1" "$label" "$@"
  [ "$RC" = "0" ] && [ "$ST" = "$SKELETON" ] && [ -f .codescout/harness.md ] && [ -f docs/boxes/runtime/runtime/readme.md ] && grep -qxF '.hidden/' .gitignore \
    && pass "F: $1 $2 makes the skeleton, uncommitted" || fail "F: $1 $2 makes the skeleton" "rc $RC, status '$ST', out: $(printf '%s' "$OUT" | head -c 400)"
  printf '%s\n' "$OUT" | grep -q '^skeleton: made .*\.codescout/harness\.md' && printf '%s\n' "$OUT" | grep -q '^skeleton: git commit ' \
    && pass "F: $1 $2 prints the skeleton: lines with their commit line" || fail "F: $1 $2 skeleton: lines" "$(printf '%s' "$OUT" | head -c 400)"
  # a check that lists a finding (the entry has no topic) exits 1, so its exit code stays out of the test
  printf '%s' "$(codescout box check --json 2>/dev/null)" | jq -e '.shown == true' >/dev/null 2>&1 \
    && pass "F: after $1 $2, check --json no longer reports the missing root ledger" || fail "F: check after $1 $2" "not shown"
}
firstwrite f1w box new runtime --title Runtime
printf '%s\n' "$OUT" | grep '^commit it: ' | grep -qF 'docs/boxes/runtime/runtime/readme.md' \
  && pass "F: box new prints the paths of the root ledger on its commit it: line" || fail "F: box new commit it: line" "$(printf '%s' "$OUT" | head -c 400)"
firstwrite f1a box add --kind note --title First
surveycall "$TMP/f3" f3w box new runtime --title Runtime
[ "$RC" = "0" ] && [ "$ST" = '?? .codescout/|?? docs/|' ] && pass "F: box new leaves a .gitignore that holds .hidden/ as it is" || fail "F: box new, .hidden/ present" "rc $RC, status '$ST'"
# F2 has no line, F4 a line without the leading slash, F5 the right line but not committed
# The first write opts each of them in: it makes the skeleton, leaves the line in .gitignore once, and commits nothing.
for base in f2 f4 f5; do for w in 'new runtime --title Runtime' 'add --kind note --title First'; do
  want='?? .codescout/|?? .gitignore|?? docs/|'; [ "$base" = f4 ] && want="$SKELETON"  # only F4 commits a .gitignore
  surveycall "$TMP/$base" "${base}w" box $w
  [ "$RC" = "0" ] && [ "$ST" = "$want" ] && [ -f .codescout/harness.md ] && [ -f docs/boxes/runtime/runtime/readme.md ] \
    && pass "F: box ${w%% *} without the committed derived-db line ($base): exit 0, the skeleton and the root ledger, uncommitted" || fail "F: box ${w%% *}, $base" "rc $RC, status '$ST', out: $(printf '%s' "$OUT" | head -c 300)"
  [ "$(grep -cxF '/.codescout/derived.db*' .gitignore)" = "1" ] && grep -qxF '.hidden/' .gitignore \
    && pass "F: after box ${w%% *} ($base) .gitignore holds the derived-db line once, and .hidden/" || fail "F: .gitignore after box ${w%% *}, $base" "$(tr '\n' '|' < .gitignore)"
  said=yes; [ "$base" = f5 ] && said=no  # F5 has the line already
  got=no; printf '%s' "$OUT" | grep -qF 'added the line /.codescout/derived.db* to .gitignore' && got=yes
  [ "$got" = "$said" ] && pass "F: box ${w%% *} ($base) says that it added the derived-db line: $said" || fail "F: note of box ${w%% *}, $base" "want $said, out: $(printf '%s' "$OUT" | head -c 400)"
  printf '%s\n' "$OUT" | grep -E '^(commit it|skeleton): +git add ' | grep -qF ' .gitignore' \
    && pass "F: a printed git add line of box ${w%% *} ($base) names .gitignore" || fail "F: git add line of box ${w%% *}, $base" "out: $(printf '%s' "$OUT" | head -c 600)"
done; done
# another change in .gitignore, staged or in a file git does not track: the write warns, in the words that the skills quote
WARNING='warning: .gitignore also holds changes no commit has'
for how in staged untracked; do
  base=f4; [ "$how" = untracked ] && base=f2
  cp -r "$TMP/$base" "$TMP/dirty-$how" && cd "$TMP/dirty-$how" && printf 'peer\n' >> .gitignore || exit 1
  [ "$how" = staged ] && git add .gitignore
  OUT=$(codescout box new runtime --title Runtime 2>&1); RC=$?
  [ "$RC" = "0" ] && printf '%s' "$OUT" | grep -qF "$WARNING" \
    && pass "F: box new warns of another change in .gitignore ($how)" || fail "F: box new, .gitignore dirty ($how)" "rc $RC, out: $(printf '%s' "$OUT" | head -c 400)"
done
printf '%s' "$(cd "$TMP/f2" && cp -r . "$TMP/clean" && cd "$TMP/clean" && codescout box new runtime --title Runtime 2>&1)" | grep -qF "$WARNING" \
  && fail "F: box new with a clean .gitignore" "it warns" || pass "F: box new with no other change in .gitignore does not warn"
# F6: .codescout/ is there and the root ledger is not: check --json refuses with not_done, and box --json does not refuse
( mkf "$TMP/f6" derived && mkdir .codescout && printf 'x = 1\n' > .codescout/project.toml && git add .codescout && git commit -qm config ) || fail "fixture repo F6" "could not make the repository"
surveycall "$TMP/f6" f6c box check --json
[ "$RC" = "2" ] && [ -z "$ST" ] && printf '%s' "$OUT" | jq -e '.done == false and (.not_done | contains("no root ledger"))' >/dev/null 2>&1 \
  && pass "F: box check --json with .codescout/ and no root ledger: exit 2, not_done 'no root ledger', nothing written" || fail "F: check --json, .codescout/ present" "rc $RC, status '$ST', out: $(printf '%s' "$OUT" | head -c 300)"
surveycall "$TMP/f6" f6j box --json
[ "$RC" = "0" ] && [ -z "$ST" ] && printf '%s' "$OUT" | jq -e '.shown == true and .boxes == []' >/dev/null 2>&1 \
  && pass "F: box --json with .codescout/ and no root ledger: shown true, no box, nothing written" || fail "F: box --json, .codescout/ present" "rc $RC, status '$ST', out: $(printf '%s' "$OUT" | head -c 300)"
# in a linked worktree
git -C "$TMP/f1" worktree add -q "$TMP/f1-tree" -b tree && cd "$TMP/f1-tree" || exit 1
OUT=$(codescout box add --kind note --title First 2>&1); RC=$?
[ "$RC" = "2" ] && [ -z "$(git status --short)" ] && pass "F: a root box add in a linked worktree is refused and writes nothing" || fail "F: add in a linked worktree" "rc $RC, out: $(printf '%s' "$OUT" | head -c 300)"
codescout box new worklog notes/one --title One >/dev/null 2>&1
[ -f docs/boxes/notes/one/readme.md ] && [ ! -e .codescout/harness.md ] && [ ! -e docs/boxes/runtime ] && pass "F: box new worklog in a linked worktree makes no skeleton" || fail "F: box new worklog in a linked worktree" "$(git status --short -uall | tr '\n' '|')"
# a collection is there and the root ledger is not
OUT=$(codescout box check --json 2>/dev/null); RC=$?
[ "$RC" = "2" ] && printf '%s' "$OUT" | jq -e '.done == false and (.not_done | contains("no root ledger"))' >/dev/null 2>&1 \
  && pass "F: box check --json with a collection and no root ledger: exit 2, not_done 'no root ledger'" || fail "F: check --json, a collection only" "rc $RC, out: $(printf '%s' "$OUT" | head -c 300)"
codescout box new runtime --title Runtime >/dev/null 2>&1
[ -f docs/boxes/runtime/runtime/readme.md ] && [ ! -e .codescout/harness.md ] && pass "F: box new runtime in a linked worktree makes the root ledger only" || fail "F: box new runtime in a linked worktree" "$(git status --short -uall | tr '\n' '|')"

# repo G: an approved creation and a rejected move from the same source both reach the ledger.
( newrepo "$TMP/g" && mk "$LAYOUT_BOX" codescout/layout "Layout proposals" && mk worklog notes/review Review ) \
  || { fail "fixture repo G" "could not make the collections"; exit 1; }
cd "$TMP/g" || exit 1
mkdir -p docs/boxes/knowledge && git mv docs/boxes/notes/review docs/boxes/knowledge/review &&
  git commit -qm "move review" || exit 1
python3 "$SCRIPT_DIR/layout_changes.py" "$PWD" --json > "$TMP/g-survey.json" || exit 1
jq -e '[.changes[] | [.source, .target]] ==
  [["notes/review", "new:worklog notes/review"], ["notes/review", "mv:knowledge/review"]]' "$TMP/g-survey.json" >/dev/null \
  || { fail "G: survey found both events" "$(cat "$TMP/g-survey.json")"; exit 1; }

codescout box codescout/layout record > "$TMP/g-deferred.out" <<'EOF' || exit 1
{"finding":"layout-note","source":"notes/unrelated","target":"mv:knowledge/unrelated","decision":"deferred","outcome":"none"}
EOF
python3 "$SCRIPT_DIR/layout_changes.py" "$PWD" --json > "$TMP/g-retry-survey.json" || exit 1
if jq -e --slurpfile first "$TMP/g-survey.json" '.changes == $first[0].changes' "$TMP/g-retry-survey.json" >/dev/null; then
  pass "G: a real deferred record leaves both unreviewed changes visible"
else
  fail "G: the deferred record changed the surveyed history" "$(cat "$TMP/g-retry-survey.json")"
fi

jq -c '.changes[] | {
  finding: "unplanned", source, target, change_sha: .sha,
  decision: (if (.target | startswith("new:")) then "approved" else "rejected" end),
  outcome: (if (.target | startswith("new:")) then "done" else "none" end)
}' "$TMP/g-survey.json" > "$TMP/g-decisions.jsonl"
REC="$(codescout box codescout/layout record < "$TMP/g-decisions.jsonl")" || exit 1
mapfile -t FILED < <(awk '/^filed / {print $2}' <<< "$REC")
if [ "${#FILED[@]}" = 2 ] &&
  grep -qx 'decision: approved' "docs/boxes/codescout/layout/${FILED[0]}.md" &&
  grep -qx 'decision: rejected' "docs/boxes/codescout/layout/${FILED[1]}.md"; then
  pass "G: the real record verb keeps both verdicts for the same source"
else
  fail "G: distinct verdicts" "$REC"
fi
RETRY="$(codescout box codescout/layout record < "$TMP/g-decisions.jsonl")" || exit 1
mapfile -t SKIPPED < <(awk '/^skipped / {print $0}' <<< "$RETRY")
[ "${#SKIPPED[@]}" = 2 ] && pass "G: replay files no duplicate event" || fail "G: event replay" "$RETRY"

THROUGH="$(jq -er '.through' "$TMP/g-survey.json")" || exit 1
mk worklog notes/later Later || exit 1
python3 "$SCRIPT_DIR/layout_changes.py" "$PWD" --checkpoint "$THROUGH" || exit 1
CHECKPOINT=docs/boxes/codescout/layout/files/.layout-reviewed-through
git add -- "$CHECKPOINT" && git commit -qm "checkpoint the survey" -- "$CHECKPOINT" || exit 1
if COLLECTION_CHECK="$(codescout box codescout/layout check 2>&1)"; then
  pass "G: collection validation accepts its committed checkpoint"
else
  fail "G: collection validation with a checkpoint" "$COLLECTION_CHECK"
fi
python3 "$SCRIPT_DIR/layout_changes.py" "$PWD" --json > "$TMP/g-next.json" || exit 1
if jq -e --arg through "$THROUGH" '.mark == $through and [.changes[].source] == ["notes/later"]' "$TMP/g-next.json" >/dev/null; then
  pass "G: a committed checkpoint keeps the change that arrived during the review"
else
  fail "G: the checkpoint passed the surveyed commit" "$(cat "$TMP/g-next.json")"
fi

echo "$PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
