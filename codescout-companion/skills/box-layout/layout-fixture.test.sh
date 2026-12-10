#!/usr/bin/env bash
# Fixture test for the layout notes of `codescout box check --json`: one collection per note shape,
# made with the real binary in a temp git repo. A repository without such a collection has no note.
# SKIP (never FAIL) when `codescout` is not found. It proves the binary's note texts the skill reads.
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RECON_BOX="$SCRIPT_DIR/../reconnaissance/recon-box"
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

echo "$PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
