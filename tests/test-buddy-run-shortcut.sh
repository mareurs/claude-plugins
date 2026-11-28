#!/bin/bash
# tests/test-buddy-run-shortcut.sh
#
# buddy/hooks/run.mjs starts no Python for pre-tool-use when no judge is on (the hook is then a
# no-op on every tool call: a second process start per call, a shell, node and Python on Windows).
# The launcher applies hook_dispatch.py's rule itself, so this test runs the SAME cases through the
# real Python loader (scripts.hook_helpers.load_judge_env) and through the launcher and compares:
#   - Python says a judge is on  -> the launcher MUST start Python (else a judge block is lost);
#   - Python says none is on     -> the launcher starts nothing, except where it cannot decide
#     (a `${VAR:-default}` whose VAR is unset), where starting Python is the safe side.
# The other events always start Python.
source "$(dirname "${BASH_SOURCE[0]}")/lib/fixtures.sh"

echo "── buddy run.mjs pre-tool-use shortcut ──"
REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BUDDY="$REPO/buddy"
PY="$(command -v python3 || command -v python)"

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

# A plugin copy the launcher resolves against: run.mjs, a dispatcher file that exists, a judge.env.
HOOKS="$TMP/plugin/hooks"
mkdir -p "$HOOKS"
cp "$BUDDY/hooks/run.mjs" "$HOOKS/run.mjs"
: > "$HOOKS/hook_dispatch.py"

# Stub interpreters: record the call, read stdin, exit with $STUB_RC.
STUBS="$TMP/stubs"
mkdir -p "$STUBS"
for n in python3 python py; do
  printf '#!/bin/bash\necho "%s $*" >> "$STUB_LOG"\ncat >/dev/null\nexit "${STUB_RC:-0}"\n' "$n" > "$STUBS/$n"
  chmod +x "$STUBS/$n"
done
export STUB_LOG="$TMP/calls.log"

CLEAN=(-u BUDDY_JUDGE_ENABLED -u BUDDY_CS_JUDGE_ENABLED -u BUDDY_X -u BUDDY_JUDGE_BLOCK)

# launcher_started <event> [ENV=VAL ...]  -> prints "yes" when a stub interpreter was started.
launcher_started() {
  local ev="$1"; shift
  : > "$STUB_LOG"
  printf '{"session_id":"s","cwd":"/tmp","tool_name":"Bash"}' \
    | env "${CLEAN[@]}" "$@" PATH="$STUBS:$PATH" node "$HOOKS/run.mjs" "$ev" >/dev/null 2>&1
  [ -s "$STUB_LOG" ] && echo yes || echo no
}

# python_says_on [ENV=VAL ...] -> "yes" when the real loader leaves a judge on.
python_says_on() {
  env "${CLEAN[@]}" "$@" "$PY" -I - "$BUDDY" "$TMP/plugin" <<'PYEOF'
import os, sys
sys.path.insert(0, sys.argv[1])
from pathlib import Path
from scripts.hook_helpers import load_judge_env
load_judge_env(Path(sys.argv[2]), override=False)
on = os.environ.get("BUDDY_JUDGE_ENABLED") == "true" or os.environ.get("BUDDY_CS_JUDGE_ENABLED") == "true"
print("yes" if on else "no")
PYEOF
}

# case <name> <judge.env text, COPY (the shipped file) or MISSING> <may_overstart: 0|1> [ENV=VAL ...]
n_case() {
  local name="$1" file="$2" over="$3"; shift 3
  if [ "$file" = "MISSING" ]; then rm -f "$HOOKS/judge.env"
  elif [ "$file" = "COPY" ]; then cp "$BUDDY/hooks/judge.env" "$HOOKS/judge.env"
  else printf '%b' "$file" > "$HOOKS/judge.env"; fi
  local want got
  want="$(python_says_on "$@")"
  got="$(launcher_started pre-tool-use "$@")"
  if [ "$want" = "yes" ]; then
    [ "$got" = "yes" ] && pass "$name: a judge is on, Python starts" || fail "$name: a judge is on, Python starts" "launcher started nothing"
  else
    if [ "$got" = "no" ]; then pass "$name: no judge, nothing starts"
    elif [ "$over" = "1" ]; then pass "$name: no judge, the launcher could not decide and started Python (safe side)"
    else fail "$name: no judge, nothing starts" "launcher started Python"; fi
  fi
}

DEFAULTS='export BUDDY_JUDGE_ENABLED=false\nexport BUDDY_CS_JUDGE_ENABLED=false\nexport BUDDY_JUDGE_BLOCK="${BUDDY_JUDGE_BLOCK:-false}"\n'

n_case "shipped judge.env"               COPY 0
n_case "both false"                      "$DEFAULTS" 0
n_case "judge true"                      'export BUDDY_JUDGE_ENABLED=true\nexport BUDDY_CS_JUDGE_ENABLED=false\n' 0
n_case "cs judge true"                   'export BUDDY_JUDGE_ENABLED=false\nexport BUDDY_CS_JUDGE_ENABLED=true\n' 0
n_case "env false beats file true"       'export BUDDY_JUDGE_ENABLED=true\nexport BUDDY_CS_JUDGE_ENABLED=true\n' 0 BUDDY_JUDGE_ENABLED=false BUDDY_CS_JUDGE_ENABLED=false
n_case "env true beats file false"       "$DEFAULTS" 0 BUDDY_JUDGE_ENABLED=true
n_case "quoted true"                     'export BUDDY_JUDGE_ENABLED="true"\n' 0
n_case "single-quoted true"              "export BUDDY_JUDGE_ENABLED='true'\n" 0
n_case "spaces around ="                 'export BUDDY_JUDGE_ENABLED = true\n' 0
n_case "no export keyword"               'BUDDY_JUDGE_ENABLED=true\n' 0
n_case "first assignment wins (false,true)" 'BUDDY_JUDGE_ENABLED=false\nBUDDY_JUDGE_ENABLED=true\n' 0
n_case "first assignment wins (true,false)" 'BUDDY_JUDGE_ENABLED=true\nBUDDY_JUDGE_ENABLED=false\n' 0
n_case "TRUE is not true"                'BUDDY_JUDGE_ENABLED=TRUE\n' 0
n_case "1 is not true"                   'BUDDY_JUDGE_ENABLED=1\n' 0
n_case "comment line"                    '# BUDDY_JUDGE_ENABLED=true\nBUDDY_JUDGE_ENABLED=false\n' 0
n_case "CRLF line endings"               'BUDDY_JUDGE_ENABLED=true\r\nBUDDY_CS_JUDGE_ENABLED=false\r\n' 0
n_case "default form, VAR unset"         'BUDDY_JUDGE_ENABLED=${BUDDY_X:-true}\n' 1
n_case "default form, VAR=false"         'BUDDY_JUDGE_ENABLED=${BUDDY_X:-true}\n' 0 BUDDY_X=false
n_case "default form, VAR=true"          'BUDDY_JUDGE_ENABLED=${BUDDY_X:-false}\n' 0 BUDDY_X=true
n_case "no judge.env"                    MISSING 0
n_case "empty judge.env"                 '' 0

# The other events always start Python, judge or not.
printf '%b' "$DEFAULTS" > "$HOOKS/judge.env"
for ev in session-start post-tool-use user-prompt-submit session-end; do
  [ "$(launcher_started "$ev")" = "yes" ] && pass "$ev always starts Python" || fail "$ev always starts Python" "nothing started"
done

# A judge block still reaches Claude Code: exit 2 of the dispatcher is forwarded.
printf '%b' 'export BUDDY_JUDGE_ENABLED=true\n' > "$HOOKS/judge.env"
printf '{}' | env "${CLEAN[@]}" STUB_RC=2 PATH="$STUBS:$PATH" node "$HOOKS/run.mjs" pre-tool-use >/dev/null 2>&1
[ "$?" = "2" ] && pass "a judge block (exit 2) is forwarded" || fail "a judge block (exit 2) is forwarded" "exit was not 2"

# The shortcut itself exits 0 and reads nothing from stdin it needs.
printf '%b' "$DEFAULTS" > "$HOOKS/judge.env"
printf '{}' | env "${CLEAN[@]}" PATH="$STUBS:$PATH" node "$HOOKS/run.mjs" pre-tool-use >/dev/null 2>&1
[ "$?" = "0" ] && pass "the shortcut exits 0" || fail "the shortcut exits 0" "non-zero exit"

print_summary "buddy run shortcut"
