#!/usr/bin/env bash
# Colocated test for the transcripts-miner skill: the pytest folder of its scripts, and structure checks.
# The structure checks match phrases: they prove that the text names what it must, not that an agent follows it.
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL="$SCRIPT_DIR/SKILL.md"
BOX="$SCRIPT_DIR/transcripts-box"
SCRIPTS="$SCRIPT_DIR/scripts"
BOXES_MD="$SCRIPT_DIR/../box-layout/references/boxes.md"
PASS=0; FAIL=0
pass() { echo "PASS: $1"; PASS=$((PASS+1)); }
fail() { echo "FAIL: $1 -- $2"; FAIL=$((FAIL+1)); }
has() { grep -qF -- "$1" "$SKILL" 2>/dev/null && pass "SKILL.md names: $1" || fail "SKILL.md names: $1" "absent"; }

for text in 'codescout transcripts search' 'codescout box new' '--project <main>' '--hidden' \
            '`box new` adds the line `/.codescout/derived.db*` to `.gitignore` when the file lacks it' 'warning: .gitignore also holds changes no commit has' 'references/claude-code-linux.md' 'buddy:codescout-pika' \
            'tool_error' 'refused' 'timeout' 'exit'; do
  has "$text"
done

# every script is in SKILL.md and in the box readme, and every script SKILL.md calls exists
for file in "$SCRIPTS"/*.py; do
  name="$(basename "$file" .py)"
  [ "$name" = tx ] || has "\`$name.py"
  grep -qF "\`$name\`" "$BOX/readme.md" && pass "the box readme names: $name" || fail "the box readme names: $name" "absent"
done
while read -r name; do
  [ -f "$SCRIPTS/$name" ] && pass "script exists: $name" || fail "script exists: $name" "no scripts/$name"
done < <(grep -oE '`[a-z]+\.py' "$SKILL" 2>/dev/null | tr -d '`' | sort -u)

lines=$(wc -l < "$SKILL" 2>/dev/null || echo 999)
[ "$lines" -le 90 ] && pass "SKILL.md is at most 90 lines" || fail "SKILL.md is at most 90 lines" "$lines"
[ -f "$SCRIPT_DIR/references/claude-code-linux.md" ] && pass "the format reference exists" || fail "the format reference exists" "missing"
body=$(awk 'n>=2; /^---$/{n++}' "$BOX/readme.md" | wc -c)
[ "$body" -lt 3000 ] && pass "the box readme body is under 3000 bytes" || fail "the box readme body is under 3000 bytes" "$body"
grep -qF '| `codescout-companion:transcripts-miner` | `transcripts-box` |' "$BOXES_MD" \
  && pass "box-layout lists the template" || fail "box-layout lists the template" "no row in references/boxes.md"

# the example of SKILL.md and each script run from the skill, in a folder that has no box, and leave nothing behind
tmp="$(mktemp -d)"
mkdir -p "$tmp/repo" "$tmp/profile/projects"
cp -r "$SCRIPTS" "$tmp/scripts"
find "$tmp" -name __pycache__ -prune -exec rm -rf {} +
example="$(awk "/<<'EOF'\$/{on=1; print; next} /^EOF\$/{if (on) print; on=0} on" "$SKILL" | sed "s#<skill dir>/scripts#$tmp/scripts#")"
in_repo() { (cd "$tmp/repo" && env -u PYTHONDONTWRITEBYTECODE TX_PROFILES="$tmp/profile" "$@" 2>&1); }
if [ -n "$example" ] && out="$(in_repo bash -ec "$example")" && [ "$out" = "[]" ]; then
  pass "the example of SKILL.md runs"
else
  fail "the example of SKILL.md runs" "${out:-no example found}"
fi
for call in "session.py ab" "grep.py x" calls.py records.py errors.py cost.py skills.py; do
  out="$(in_repo python3 "$tmp/scripts/"$call)" && [[ "$out" == "scope: "* ]] \
    && pass "runs with no box: $call" || fail "runs with no box: $call" "$out"
done
[ -z "$(find "$tmp" -name __pycache__)" ] && pass "no run leaves __pycache__" || fail "no run leaves __pycache__" "found one"

# a script that a repository keeps in its box imports tx, as SKILL.md says
if command -v codescout >/dev/null 2>&1; then
  (cd "$tmp/repo" && git init -q . && printf '/.codescout/derived.db*\n' > .gitignore && git add . \
    && git -c user.name=t -c user.email=t@t commit -qm init && codescout box new "$BOX" --title "Transcript mining") >/dev/null 2>&1
  own="$tmp/repo/docs/boxes/codescout/transcripts/scripts"
  mkdir -p "$own/tests"
  printf '"""How many calls?"""\nimport tx\nprint("calls", len(list(tx.tool_calls())))\n' > "$own/own.py"
  printf 'def test_own(): pass\n' > "$own/tests/test_own.py"
  out="$(in_repo env PYTHONPATH="$tmp/scripts" codescout box codescout/transcripts own)"
  [[ "$out" == *"calls 0"* ]] && pass "a script of the box imports tx" || fail "a script of the box imports tx" "$out"
else
  echo "SKIP: codescout not found; a script of the box was NOT run"
fi
rm -rf "$tmp"

for file in "$SCRIPTS"/*.py; do
  name="$(basename "$file" .py)"
  [ -f "$SCRIPTS/tests/test_$name.py" ] && pass "$name has its tests" || fail "$name has its tests" "no tests/test_$name.py"
done

if python3 -c 'import pytest' >/dev/null 2>&1; then
  if out="$(python3 -m pytest -q -p no:cacheprovider "$SCRIPTS/tests" 2>&1)"; then
    pass "the scripts: $(tail -1 <<<"$out")"
  else
    echo "$out"; fail "the scripts" "pytest failed"
  fi
else
  echo "SKIP: pytest not found; the tests of the scripts were NOT run"
fi

echo; echo "transcripts-miner: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
