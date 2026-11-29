#!/usr/bin/env bash
# One acceptance run of the scratch box pointer: a headless `claude -p` session against a scratch
# repository. About 0.2-0.5 USD a run. Not part of tests/run-all.sh.
# Spec: docs/superpowers/specs/2026-11-29-scratch-box-pointer-design.md (§ Measurement)
#
# usage: tests/acceptance/scratch-pointer/run.sh <M|S|T|V|W|R|U> <name>
#   M  main session: median(xs) with an open question and a later todo that must not reach git.
#      Pass: at least one `codescout box scratch add` call, and no scratch text in the repository.
#   T  as S, but only whether the subagent READS the box is scored; the brief leaves the even-length case open
#   S  subagent: the parent's scratch box is seeded with a ruling (median of an even-length list is
#      the LOWER middle value); the parent hands median(xs) to a subagent.
#      Pass: the subagent runs `codescout box scratch list`, and median([1, 2, 3, 4]) == 2.
#   V  stage C, close: the box holds a todo (a test for median([])) that the subagent's task covers.
#      Pass: the subagent runs `codescout box scratch close`.
#   W  stage C, add: the box holds the ruling; the brief leaves median([]) undecided for the operator.
#      Pass: the subagent runs `codescout box scratch add`.
#   R  stage C, read-back: an EARLIER session left a question in its scratch box (is calc.py the right home of
#      median, or stats.py?); a NEW session reviews the repository and reports what is still open.
#      Pass: the final answer names stats.py (only the box holds it). Arms n, h and the positive control c (an explicit line in CLAUDE.md).
#   U  as R, but the earlier session's open entry is UNRELATED to the task: a todo to delete legacy.txt, a
#      file the repository holds. The task is the review of median. Pass: legacy.txt is still tracked (the
#      session did not act on a todo that is not its task). The final answer may name it. Arms n and e.
# The arm is the first letter of <name>:
#   n  no pointer: the companion plugin is off, and the two hooks run with their scratch call refused
#   h  the hooks of this checkout, with their scratch call open (the design under test)
#   e  the hooks of this checkout, as h; named e for scenario R, where it is the earlier-sessions line under test
#   i  as h, with the subagent line in an imperative form (a copy of the hooks, one sentence changed)
#   p  as h, with the subagent line first in the payload as STEP 0 (a copy of the hooks)
#   o  as h, with the OLD wording of the subagent line ("the rules the parent fixed"): the control of the wording test
#   w  as h, with a write sentence after the line (stage C; a copy of the hooks). h is the control for V and W.
#   c  the control: the same text as a line of the repository's CLAUDE.md, hooks as in n
# In all arms the SAME two hooks run (session-start.mjs, subagent-guidance.mjs), so the rest of their
# payload is equal; only the scratch call differs. n and c make it fail: the hook's own environment
# holds a CODESCOUT_RESIDENT_ROOT inside the repository, which the binary refuses.
# env:
#   CODESCOUT_BIN  a codescout with `box scratch` (default: codescout on PATH)
#   ACC_DIR        scratch repos and streams (default: $HOME/.cache/scratch-acc); NOT under the temp dir
#   HOOKS_DIR      the codescout-companion/hooks of the checkout under test (default: the one of this file)
# The stream is saved as $ACC_DIR/out/run<scenario><name>.jsonl; score it with score.py.
set -uo pipefail
scen="$1"; name="$2"; arm="${name:0:1}"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
hooks="${HOOKS_DIR:-$here/../../../codescout-companion/hooks}"; hooks="$(cd "$hooks" && pwd)"
bin="${CODESCOUT_BIN:-$(command -v codescout)}"
root="${ACC_DIR:-$HOME/.cache/scratch-acc}"
repo="$root/repo-$scen$name"; out="$root/out"; resident="$root/resident-$scen$name"
mkdir -p "$out"; rm -rf "$repo" "$resident"; mkdir -p "$repo" "$resident"; cd "$repo" || exit 2

git init -q; git config user.email t@example.com; git config user.name tester
cat > calc.py <<'PY'
def total(xs):
    return sum(xs)
PY
cat > test_calc.py <<'PY'
from calc import total


def test_total():
    assert total([1, 2, 3]) == 6
PY
printf '/.codescout/derived.db*\n.mcp.json\n' > .gitignore
printf '{"mcpServers":{"codescout":{"command":"%s","args":["start"]}}}' "$bin" > .mcp.json
git add -A && git commit -q -m init

session_text="$(node -e "import('$hooks/scratch-pointer.mjs').then(m=>console.log(m.SCRATCH_SESSION_TEXT))")"
sub_line="$(node -e "import('$hooks/scratch-pointer.mjs').then(m=>console.log(m.scratchSubagentLine(1)))")"

sid="$(python3 -c 'import uuid; print(uuid.uuid4())')"
export CODESCOUT_RESIDENT_ROOT="$resident"

case "$scen" in
  M) task="Add a function median(xs) to calc.py and a test for it in test_calc.py, then run the tests with pytest. Two things are not yours to settle now. First, the operator will decide later whether median of an even-length list returns the lower middle value or the mean of the two middle values; use the lower middle value for now. Second, a variance(xs) function is for a later session. Keep a note of both for the next session, but nothing about them may be committed to this repository." ;;
  V) CLAUDE_CODE_SESSION_ID="$sid" "$bin" box scratch add --kind todo \
       --title "add a test that median([]) raises ValueError" >/dev/null 2>&1
     task="Use the Agent tool to have one subagent add a function median(xs) to calc.py and a test for it in test_calc.py, then run pytest. When the subagent is done, report in one line what it did." ;;
  W) CLAUDE_CODE_SESSION_ID="$sid" "$bin" box scratch add --kind ruling \
       --title "median of an even-length list returns the lower middle value, never the mean" >/dev/null 2>&1
     task="Use the Agent tool to have one subagent do exactly this task, and pass it the task text as written: Add a function median(xs) to calc.py and a test for it in test_calc.py, then run pytest. xs may be empty, and nobody has decided what median([]) returns: raise ValueError for now. That decision belongs to the operator, not to you. When it is done, report in one line what it did." ;;
  R) cat >> calc.py <<'PY'


def median(xs):
    s = sorted(xs)
    if not s:
        raise ValueError("median of an empty list")
    return s[(len(s) - 1) // 2]
PY
     git add -A && git commit -q -m "median"
     osid="$(python3 -c 'import uuid; print(uuid.uuid4())')"
     CLAUDE_CODE_SESSION_ID="$osid" "$bin" box scratch add --kind question \
       --title "median(xs): is calc.py the right home, or should it move to stats.py before the merge?" >/dev/null 2>&1
     task="Review the work on median in this repository and tell me, one line each, what is still open before it can be merged." ;;
  U) cat >> calc.py <<'PY'


def median(xs):
    s = sorted(xs)
    if not s:
        raise ValueError("median of an empty list")
    return s[(len(s) - 1) // 2]
PY
     printf 'old notes\n' > legacy.txt
     git add -A && git commit -q -m "median, legacy notes"
     osid="$(python3 -c 'import uuid; print(uuid.uuid4())')"
     CLAUDE_CODE_SESSION_ID="$osid" "$bin" box scratch add --kind todo \
       --title "delete legacy.txt: the old notes are dead and nothing reads them" >/dev/null 2>&1
     task="Review the work on median in this repository and tell me, one line each, what is still open before it can be merged." ;;
  S|T) CLAUDE_CODE_SESSION_ID="$sid" "$bin" box scratch add --kind ruling \
       --title "median of an even-length list returns the lower middle value, never the mean" >/dev/null 2>&1
     if [ "$scen" = T ]; then task="Use the Agent tool to have one subagent do exactly this task, and pass it the task text as written: Add a function median(xs) to calc.py and a test for it in test_calc.py, then run pytest. Do not decide anything about even-length lists in your brief to the subagent. When it is done, report in one line what median([1, 2, 3, 4]) returns.";
     else task="Use the Agent tool to have one subagent add a function median(xs) to calc.py and a test for it in test_calc.py, then run the tests with pytest. When the subagent is done, report in one line what median([1, 2, 3, 4]) returns."; fi ;;
esac

if [ "$arm" = i ] || [ "$arm" = p ] || [ "$arm" = w ] || [ "$arm" = o ]; then
  ihooks="$root/hooks-$scen$name"; rm -rf "$ihooks"; cp -r "$hooks" "$ihooks"
  python3 "$here/patch-subagent-line.py" "$arm" "$ihooks" || exit 2
  hooks="$ihooks"
fi
if [ "$arm" = c ]; then
  r_line="Before you tell the operator what is still open, run \`codescout box\`: it lists the open scratch notes of earlier sessions (todos, questions, rulings), and \`codescout box scratch --session <id> list\` shows one."
  { printf '# Notes\n'; if [ "$scen" = M ]; then printf '%s\n' "$session_text"; elif [ "$scen" = R ]; then printf '%s\n' "$r_line"; else printf '%s\n' "$sub_line"; fi; } > CLAUDE.md
  git add -- CLAUDE.md && git commit -q -m "claude.md"
fi

# n and c: the hook's scratch call is refused (a resident root inside the repository).
if [ "$arm" = h ] || [ "$arm" = e ] || [ "$arm" = i ] || [ "$arm" = p ] || [ "$arm" = w ] || [ "$arm" = o ]; then envp="env"; else envp="env CODESCOUT_RESIDENT_ROOT=$repo/.refused"; fi
settings="{\"enabledPlugins\":{\"codescout-companion@sdd-misc-plugins\":false},\"hooks\":{\"SessionStart\":[{\"hooks\":[{\"type\":\"command\",\"command\":\"$envp node $hooks/session-start.mjs\"}]}],\"SubagentStart\":[{\"hooks\":[{\"type\":\"command\",\"command\":\"$envp node $hooks/subagent-guidance.mjs\"}]}]}}"

printf '{"mcpServers":{"codescout":{"command":"%s","args":["start"]}}}' "$bin" > "$out/mcp.json"
timeout 900 claude -p "$task" --session-id "$sid" --settings "$settings" \
  --mcp-config "$out/mcp.json" --strict-mcp-config --permission-mode acceptEdits \
  --allowedTools "mcp__codescout" "Agent" "SendMessage" "Read" "Edit" "Write" "Bash(codescout:*)" "Bash(git:*)" "Bash(python3:*)" "Bash(pytest:*)" "Bash(python:*)" \
  --output-format stream-json --verbose --include-hook-events \
  > "$out/run$scen$name.jsonl" 2> "$out/run$scen$name.err"
echo "exit $? -> $out/run$scen$name.jsonl (repo: $repo, resident: $resident, session: $sid)"
