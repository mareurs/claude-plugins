#!/usr/bin/env bash
# Colocated test for the transcripts-miner skill: the pytest folder of the box template, and structure checks.
# The structure checks match phrases: they prove that the text names what it must, not that an agent follows it.
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL="$SCRIPT_DIR/SKILL.md"
BOX="$SCRIPT_DIR/transcripts-box"
BOXES_MD="$SCRIPT_DIR/../box-layout/references/boxes.md"
PASS=0; FAIL=0
pass() { echo "PASS: $1"; PASS=$((PASS+1)); }
fail() { echo "FAIL: $1 -- $2"; FAIL=$((FAIL+1)); }
has() { grep -qF -- "$1" "$SKILL" 2>/dev/null && pass "SKILL.md names: $1" || fail "SKILL.md names: $1" "absent"; }

for text in 'codescout transcripts search' 'codescout box new' '--project <main>' 'READER_VERSION' '--hidden' \
            '/.codescout/derived.db*' 'references/claude-code-linux.md' 'buddy:codescout-pika' \
            'tool_error' 'refused' 'timeout' 'exit'; do
  has "$text"
done

# every verb of the template is in SKILL.md, and every verb SKILL.md calls is in the template
for file in "$BOX"/scripts/*.py; do
  verb="$(basename "$file" .py)"
  [ "$verb" = tx ] || has "\`$verb"
  grep -qF "\`$verb\`" "$BOX/readme.md" && pass "the box readme says who owns: $verb" || fail "the box readme says who owns: $verb" "absent"
done
while read -r verb; do
  case "$verb" in add|check|close|edit|list|promote|show) continue ;; esac
  [ -f "$BOX/scripts/$verb.py" ] && pass "verb exists: $verb" || fail "verb exists: $verb" "no scripts/$verb.py"
done < <(grep -oE 'codescout box codescout/transcripts [a-z]+' "$SKILL" 2>/dev/null | awk '{print $4}' | sort -u)

lines=$(wc -l < "$SKILL" 2>/dev/null || echo 999)
[ "$lines" -le 90 ] && pass "SKILL.md is at most 90 lines" || fail "SKILL.md is at most 90 lines" "$lines"
[ -f "$SCRIPT_DIR/references/claude-code-linux.md" ] && pass "the format reference exists" || fail "the format reference exists" "missing"
body=$(awk 'n>=2; /^---$/{n++}' "$BOX/readme.md" | wc -c)
[ "$body" -lt 3000 ] && pass "the box readme body is under 3000 bytes" || fail "the box readme body is under 3000 bytes" "$body"
grep -qF '| `codescout-companion:transcripts-miner` | `transcripts-box` |' "$BOXES_MD" \
  && pass "box-layout lists the template" || fail "box-layout lists the template" "no row in references/boxes.md"

# the example script of SKILL.md runs as written, and leaves nothing in the box, which git tracks
tmp="$(mktemp -d)"
mkdir -p "$tmp/docs/boxes/codescout/transcripts" "$tmp/profile/projects"
cp -r "$BOX/scripts" "$tmp/docs/boxes/codescout/transcripts/scripts"
find "$tmp" -name __pycache__ -prune -exec rm -rf {} +
example="$(awk "/^codescout py - <<'EOF'\$/{on=1; next} /^EOF\$/{on=0} on" "$SKILL")"
if [ -n "$example" ] && out="$(cd "$tmp" && env -u PYTHONDONTWRITEBYTECODE TX_PROFILES="$tmp/profile" python3 - <<<"$example" 2>&1)"; then
  pass "the example of SKILL.md runs"
else
  fail "the example of SKILL.md runs" "${out:-no example found}"
fi
[ -z "$(find "$tmp" -name __pycache__)" ] && pass "the example leaves no __pycache__" || fail "the example leaves no __pycache__" "found one in the box"
rm -rf "$tmp"

# `box new` refuses a template with a test that has no script
for file in "$BOX"/scripts/tests/test_*.py; do
  verb="$(basename "$file" .py)"; verb="${verb#test_}"
  [ -f "$BOX/scripts/$verb.py" ] && pass "test_$verb has its script" || fail "test_$verb has its script" "box new refuses the template"
done

if python3 -c 'import pytest' >/dev/null 2>&1; then
  # the committed box stays out of the repository's own test run, also when both have a test_session.py
  tmp="$(mktemp -d)"; box="docs/boxes/codescout/transcripts"
  mkdir -p "$tmp/$box" "$tmp/tests"; cp -r "$BOX/scripts" "$tmp/$box/scripts"
  echo 'def test_own(): pass' > "$tmp/tests/test_session.py"
  collect() { (cd "$tmp" && python3 -B -m pytest -q -p no:cacheprovider --collect-only "$@" 2>&1); }
  out="$(collect)"; [[ "$out" == *"1 test collected"* ]] \
    && pass "a plain pytest does not collect the box" || fail "a plain pytest does not collect the box" "$out"
  for named in "$box" "$box/scripts/tests/test_cost.py"; do
    out="$(collect "$named")"; [[ "$out" == *test_nothing_found_says_so* ]] \
      && pass "pytest $named collects its tests" || fail "pytest $named collects its tests" "$out"
  done
  rm -rf "$tmp"
  if out="$(python3 -m pytest -q -p no:cacheprovider "$BOX/scripts/tests" 2>&1)"; then
    pass "the scripts of the template: $(tail -1 <<<"$out")"
  else
    echo "$out"; fail "the scripts of the template" "pytest failed"
  fi
else
  echo "SKIP: pytest not found; the tests of the template's scripts were NOT run"
fi

echo; echo "transcripts-miner: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
