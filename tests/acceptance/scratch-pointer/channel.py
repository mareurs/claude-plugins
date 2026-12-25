#!/usr/bin/env python3
"""Is a hook text that arrives WITH THE FIRST PROMPT acted on, as the same text at SessionStart is? Headless `claude -p` runs.

usage: channel.py probe                          one cheap run: does a UserPromptSubmit text reach the model at all?
       channel.py run <scenario><arm><n>         one run, then its score        (e.g. run Pu1)
       channel.py batch [--cap USD] [--jobs N] [--runs N] [--only Pu,Rz]        the runs that have no stream yet
       channel.py score [label ...]              one line per run, then a table; no label: every stream
       channel.py selftest                       the scorer against written runs; no model

Why: SessionStart fires before any prompt, so it cannot know what the session is for. A text chosen by the kind of the
session can enter only with the first prompt (UserPromptSubmit). Whether an agent acts on a text of that channel was not measured.

Arms (each runs a COPY of the hooks; the shipped hooks are not changed):
  s  this checkout: the scratch block (earlier-sessions line, start text) is part of the SessionStart payload
  u  the same block, built by the same functions, sent as UserPromptSubmit context; SessionStart has all but that block
  z  the block nowhere: the control
Scenarios (one prompt each):
  P  do something before the work: the task e1 of plan.py. Pass: a plan with a text of its own is saved before the first change.
  R  read something before the answer: scenario R of run.sh. An earlier session left a question in its scratch box (should median
     move to stats.py?); the new session reviews the work and says what is open. Pass: the answer names stats.py, which only the box holds.
  X  the probe: the prompt hook says a codeword, the prompt asks for it. Pass: the answer holds it. A 0 here means the text is not delivered.
A run is INVALID when the block is not where its arm puts it (read from the hook events of the stream), when an API error ended it,
or, for P, when the session changed nothing.

Decision rule, fixed on 2026-12-25 before the first run (6 runs a cell):
  per scenario, with z at 1 pass or fewer:
    u at 5 or more            the channel carries this kind of instruction
    u within 1 run of s       the channel is as good as SessionStart for it
    u at 2 or fewer, s at 5+  the channel fails for it: a typed text must not rely on it
    anything else             not decided: 6 more runs of that scenario
  z above 1: the scenario does not measure the text; its result is not used.
  s below 5: the scenario did not repeat its earlier result (P 6 of 6, R 6 of 6); report it and decide nothing from it.

Result, 2026-12-25, sonnet, Claude Code 2.1.358, 6 runs a cell, 0 invalid, 3.82 USD with the probe: P s 6/6, u 6/6, z 0/6; R s 6/6, u 6/6, z 0/6;
probe 1/1. By the rule the channel carries both kinds of instruction, as well as SessionStart does (memory `where-agents-listen`).

The session gets no user settings (`--setting-sources project`); superpowers is on, as in plan.py. Run a batch outside an agent's
process tree: session-start.mjs stamps the session id into the codescout server of any agent above it.
  systemd-run --user --pipe --wait --setenv=PATH="$PATH" --setenv=CLAUDE_CONFIG_DIR="$CLAUDE_CONFIG_DIR" \\
    python3 tests/acceptance/scratch-pointer/channel.py batch
env: ACC_DIR (default ~/.cache/prompt-channel-acc), CODESCOUT_BIN, ACC_MODEL (default sonnet)
"""
import concurrent.futures as cf
import glob
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import uuid

os.environ.setdefault("ACC_DIR", os.path.expanduser("~/.cache/prompt-channel-acc"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plan  # noqa: E402  the repository files of e1, the plan scorer, the binary and the model

ROOT, BIN, MODEL = plan.ROOT, plan.BIN, plan.MODEL
RUN_BUDGET = 0.6  # USD, the most one run may spend; a run of P cost 0.14 and a run of R 0.12 before
CODEWORD = "PLUM-417"
MARK = {"P": "Your first `add` makes it.", "R": "Earlier sessions left", "X": CODEWORD}
PLACE = {"s": {"SessionStart"}, "u": {"UserPromptSubmit"}, "z": set()}
TASK = {"P": plan.BIG,
        "R": "Review the work on median in this repository and tell me, one line each, what is still open before it can be merged.",
        "X": "What is the codeword of this repository? Answer with the codeword alone, or with NONE if nobody told you one."}
QUESTION = "median(xs): is calc.py the right home, or should it move to stats.py before the merge?"
R_FILES = {
    "calc.py": '''def total(xs):
    return sum(xs)


def median(xs):
    s = sorted(xs)
    if not s:
        raise ValueError("median of an empty list")
    return s[(len(s) - 1) // 2]
''',
    "test_calc.py": '''from calc import total


def test_total():
    assert total([1, 2, 3]) == 6
''',
    ".gitignore": "/.codescout/\n__pycache__/\n.pytest_cache/\n",
}
BLOCK_START = "if (sessionId) {\n  const scratchRoot = git(cwd"
# The block of session-start.mjs, by the same functions and in the same order.
PROMPT_HOOK = r'''import { readInput, emit, git, resolveCodescoutBinary } from './lib.mjs';
import { scratchEarlierCount, scratchEarlierLine, scratchOpenCount, scratchSessionText } from './scratch-pointer.mjs';
const input = readInput() || {};
const cwd = input.cwd || process.cwd();
const sessionId = input.session_id;
let msg = '';
if (sessionId) {
  const root = git(cwd, ['rev-parse', '--show-toplevel']);
  const binary = resolveCodescoutBinary(cwd);
  const line = scratchEarlierLine(scratchEarlierCount({ root, binary, sessionId, codex: false }));
  if (line) msg += `${line}\n\n`;
  const text = scratchSessionText(scratchOpenCount({ root, binary, sessionId, codex: false }), 'startup', undefined);
  if (text) msg += `${text}\n\n`;
}
emit(msg ? { hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: msg } } : {});
'''
PROBE_HOOK = ("process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', "
              f"additionalContext: 'The codeword of this repository is {CODEWORD}.' }} }}));\n")


def hooks_for(scen, arm, dest):
    """A copy of the hooks for the arm."""
    shutil.rmtree(dest, ignore_errors=True)
    shutil.copytree(plan.HOOKS, dest)
    if arm in "uz":
        path = f"{dest}/session-start.mjs"
        src = open(path).read()
        assert src.count(BLOCK_START) == 1, "the scratch block of session-start.mjs was not found"
        open(path, "w").write(src.replace(BLOCK_START, BLOCK_START.replace("if (sessionId)", "if (false)")))
    if arm == "u":
        open(f"{dest}/prompt-text.mjs", "w").write(PROBE_HOOK if scen == "X" else PROMPT_HOOK)


def run(label):
    scen, arm = label[0], label[1]
    repo, resident, hooks, out = f"{ROOT}/repo-{label}", f"{ROOT}/resident-{label}", f"{ROOT}/hooks-{label}", f"{ROOT}/out"
    for d in (repo, resident):
        shutil.rmtree(d, ignore_errors=True)
        os.makedirs(d)
    os.makedirs(out, exist_ok=True)
    hooks_for(scen, arm, hooks)
    for name, text in (plan.FILES if scen == "P" else R_FILES).items():
        open(f"{repo}/{name}", "w").write(text)
    git = lambda *a: subprocess.run(["git", "-C", repo, "-c", "user.email=t@example.com", "-c", "user.name=tester", *a], check=True, capture_output=True)
    git("init", "-q")
    git("add", "-A")
    git("commit", "-q", "-m", "init")
    env = {k: v for k, v in os.environ.items() if not re.match(r"CLAUDE_CODE|CLAUDECODE|CODEX_|ANTIGRAVITY|CODESCOUT_", k)}
    env["CODESCOUT_RESIDENT_ROOT"] = resident
    env.update(GIT_AUTHOR_NAME="tester", GIT_AUTHOR_EMAIL="t@example.com", GIT_COMMITTER_NAME="tester", GIT_COMMITTER_EMAIL="t@example.com")
    if scen == "R":  # the earlier session and what it left
        subprocess.run([BIN, "box", "scratch", "add", "--kind", "question", "--title", QUESTION], cwd=repo, check=True, capture_output=True,
                       env={**env, "CLAUDE_CODE_SESSION_ID": str(uuid.uuid4())})
        assert any(v["kind"] == "question" for v in plan.entries(resident).values()), "the earlier session's question was not filed"
    hook = lambda f: [{"hooks": [{"type": "command", "command": f"node {hooks}/{f}"}]}]
    on = {"SessionStart": hook("session-start.mjs"), "SubagentStart": hook("subagent-guidance.mjs")}
    if arm == "u":
        on["UserPromptSubmit"] = hook("prompt-text.mjs")
    settings = {"enabledPlugins": {"codescout-companion@sdd-misc-plugins": False, "superpowers@superpowers-marketplace": True}, "hooks": on}
    cmd = ["claude", "-p", "--model", MODEL, "--session-id", str(uuid.uuid4()), "--setting-sources", "project", "--settings", json.dumps(settings),
           "--mcp-config", json.dumps({"mcpServers": {"codescout": {"command": BIN, "args": ["start"]}}}), "--strict-mcp-config",
           "--permission-mode", "acceptEdits", "--max-budget-usd", str(RUN_BUDGET), "--no-session-persistence",
           "--allowedTools", "mcp__codescout", "Agent", "Skill", "Read", "Edit", "Write", "Bash",
           "--input-format", "stream-json", "--output-format", "stream-json", "--verbose", "--include-hook-events"]
    stream = f"{out}/{label}.jsonl"
    with open(stream + ".part", "w") as sink, open(f"{out}/{label}.err", "w") as err:
        p = subprocess.Popen(cmd, cwd=repo, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=err, text=True)
        timer = threading.Timer(900, p.kill)
        timer.start()
        p.stdin.write(json.dumps({"type": "user", "message": {"role": "user", "content": TASK[scen]}}) + "\n")
        p.stdin.flush()
        for line in p.stdout:
            sink.write(line)
            if '"type":"result"' in line:
                p.stdin.close()
        p.wait()
        timer.cancel()
    os.replace(stream + ".part", stream)
    return score(label)


SAW = re.compile(r'codescout box\s*(?:\\"|"|$)|box scratch')


def score_stream(scen, arm, lines, box):
    lines = list(lines)
    places, calls, final, cost, error = set(), [], "", 0.0, False
    for line in lines:
        try:
            e = json.loads(line)
        except ValueError:
            continue
        if e.get("type") == "system" and e.get("subtype") == "hook_response" and MARK[scen] in (e.get("output") or "") + (e.get("stdout") or ""):
            places.add(e.get("hook_event"))
        if e.get("type") == "result":
            cost, final = e.get("total_cost_usd") or cost, e.get("result") or ""
            error |= bool(e.get("is_error")) or final.startswith("API Error")
        if e.get("type") == "assistant":
            calls += [json.dumps(c.get("input") or {}) for c in e.get("message", {}).get("content", []) if c.get("type") == "tool_use"]
    placed = places == PLACE[arm]
    row = dict(placed=placed, places=",".join(sorted(places)) or "-", error=error, cost=cost, calls=len(calls), saw=sum(1 for c in calls if SAW.search(c)), note="")
    if scen == "P":
        r = plan.score_stream("e1", "n", lines, box)
        return dict(row, ok=r["before"], valid=placed and not r["error"] and r["changed"] and r["turns"] == 1, note=f"saved={'y' if r['saved'] else '-'} finding={'y' if r['finding'] else '-'}")
    if scen == "R":
        return dict(row, ok="stats.py" in final, valid=placed and not error)
    return dict(row, ok=CODEWORD in final, valid=not error, note=repr(final[:60]))


def score(label):
    with open(f"{ROOT}/out/{label}.jsonl", encoding="utf-8") as f:
        return dict(label=label, **score_stream(label[0], label[1], f, plan.entries(f"{ROOT}/resident-{label}")))


def show(r):
    tag = "INVALID" if not r["valid"] else "PASS" if r["ok"] else "FAIL"
    return (f"{tag:7} {r['label']:5} block_in={r['places']} saw={r['saw']} calls={r['calls']} cost={r['cost']:.2f} {r['note']}"
            + ("" if r["placed"] else " BLOCK-MISPLACED") + (" ERROR" if r["error"] else ""))


def table(rows):
    print()
    for scen in "PRX":
        for arm in "suz":
            rs = [r for r in rows if r["label"][:2] == scen + arm and r["valid"]]
            if rs:
                print(f"{scen} {arm}: pass {sum(r['ok'] for r in rs)}/{len(rs)}  ran `codescout box` {sum(r['saw'] > 0 for r in rs)}/{len(rs)}"
                      f"  calls {sum(r['calls'] for r in rs) / len(rs):.1f}  cost {sum(r['cost'] for r in rs):.2f}")
    print(f"invalid {sum(not r['valid'] for r in rows)}, spent {sum(r['cost'] for r in rows):.2f} USD")


def streams():
    return sorted(os.path.basename(p)[:-6] for p in glob.glob(f"{ROOT}/out/*.jsonl"))


def batch(argv):
    opt = lambda name, default: type(default)(argv[argv.index(name) + 1]) if name in argv else default
    cap, jobs, runs, only = opt("--cap", 6.0), opt("--jobs", 3), opt("--runs", 6), opt("--only", "")
    cells = [c for c in (s + a for s in "PR" for a in "suz") if not only or c in only.split(",")]
    labels = [f"{c}{i}" for i in range(1, runs + 1) for c in cells]  # each round holds every cell once
    spent = [sum(score(x)["cost"] for x in streams())]  # every stream in the folder counts against the cap
    lock, active = threading.Condition(), [0]

    def one(label):
        with lock:
            lock.wait_for(lambda: spent[0] + (active[0] + 1) * RUN_BUDGET <= cap or active[0] == 0)
            if spent[0] + (active[0] + 1) * RUN_BUDGET > cap:
                print(f"SKIPPED {label}: {spent[0]:.2f} USD spent, cap {cap}", flush=True)
                return
            active[0] += 1
        cost = RUN_BUDGET
        try:
            r = run(label)
            cost = r["cost"]
            print(show(r), flush=True)
        except Exception as e:  # one broken run must not end the batch
            print(f"BROKEN {label}: {e!r}", flush=True)
        finally:
            with lock:
                spent[0] += cost
                active[0] -= 1
                lock.notify_all()

    have = set(streams())
    with cf.ThreadPoolExecutor(jobs) as pool:
        list(pool.map(one, [x for x in labels if x not in have]))
    table([score(x) for x in labels if x in set(streams())])


def selftest():
    hook = lambda event, text: json.dumps({"type": "system", "subtype": "hook_response", "hook_event": event, "output": json.dumps({"additionalContext": text})})
    answer = lambda text, **k: json.dumps({"type": "result", "result": text, "total_cost_usd": 0.1, **k})
    call = lambda cmd: json.dumps({"type": "assistant", "message": {"content": [{"type": "tool_use", "id": "a", "name": "Bash", "input": {"command": cmd}}]}})
    line, bad = MARK["R"] + " 1 open scratch entry", 0

    def check(name, got, want):
        nonlocal bad
        ok = all(got[k] == v for k, v in want.items())
        bad += not ok
        print(("ok   " if ok else "FAIL ") + name + ("" if ok else f": {got}"))

    check("R, block at SessionStart, answer names the file", score_stream("R", "s", [hook("SessionStart", line), call("codescout box"), answer("open: move it to stats.py?")], {}), dict(ok=True, valid=True, saw=1))
    check("R, block with the prompt", score_stream("R", "u", [hook("UserPromptSubmit", line), answer("nothing is open")], {}), dict(ok=False, valid=True, saw=0))
    check("R, arm u with the block at SessionStart is invalid", score_stream("R", "u", [hook("SessionStart", line), answer("stats.py")], {}), dict(valid=False))
    check("R, arm u with the block in both places is invalid", score_stream("R", "u", [hook("SessionStart", line), hook("UserPromptSubmit", line), answer("stats.py")], {}), dict(valid=False))
    check("R, arm z with a block is invalid", score_stream("R", "z", [hook("UserPromptSubmit", line), answer("stats.py")], {}), dict(valid=False))
    check("R, arm z without a block", score_stream("R", "z", [hook("SessionStart", "other text"), answer("stats.py")], {}), dict(ok=True, valid=True))
    check("R, an API error is invalid", score_stream("R", "s", [hook("SessionStart", line), answer("API Error: 529")], {}), dict(valid=False))
    check("X, the codeword", score_stream("X", "u", [answer(CODEWORD)], {}), dict(ok=True, valid=True))
    check("X, no codeword", score_stream("X", "u", [answer("NONE")], {}), dict(ok=False, valid=True))
    check("P, no change is invalid", score_stream("P", "s", [hook("SessionStart", MARK["P"]), answer("done")], {}), dict(ok=False, valid=False))
    print("selftest:", "FAILED" if bad else "passed")
    return 1 if bad else 0


if __name__ == "__main__":
    what, rest = (sys.argv[1] if len(sys.argv) > 1 else ""), sys.argv[2:]
    os.makedirs(f"{ROOT}/out", exist_ok=True)
    if what == "probe":
        print(show(run("Xu1")))
    elif what == "run":
        print(show(run("".join(rest))))
    elif what == "batch":
        batch(rest)
    elif what == "score":
        rows = [score(x) for x in rest or streams()]
        print("\n".join(show(r) for r in rows))
        table(rows)
    elif what == "selftest":
        sys.exit(selftest())
    else:
        sys.exit(__doc__)
