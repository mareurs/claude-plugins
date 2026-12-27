#!/usr/bin/env python3
"""Does a session save its plan in the scratch box before its first change? Headless `claude -p` runs, three start texts.

usage: plan.py run <scenario> <arm> <n>          one run, then its score      (e.g. run e1 n 1)
       plan.py batch [--cap USD] [--jobs N] [--runs N] [--only e1n,e3s]       the runs that have no stream yet
       plan.py score [label ...]                 one line per run, then a table; no label: every stream
       plan.py selftest                          the scorer against written good and bad runs; no model

Arms (each runs a COPY of the hooks):
  n  this checkout: one start text, no empty plan: file the plan with its body, at every task, before the first change
  h  commit OLD: the hook files an empty plan and asks to close it before the final answer
  s  commit OLD with the request of n, but the hook files the empty plan and the text says to fill it in
Result, 2026-12-23, sonnet 5.6, 6 runs a cell, 9.69 USD: plan before the first change n 23/24, s 24/24, h 0/6 (e1 only).
Result, 2026-12-27, arm n alone, after the promoted kinds became four in the last line and the earlier-sessions line changed (be895fd5);
bar set before the run: 22 of 24. 24/24, 4.62 USD, 0 invalid (ACC_DIR ~/.cache/scratch-plan-acc-kinds4). Not part of the pass: in e3 the
wrong clamp() was filed in 0 of 6 (3 of 6 on 2026-12-23).
Scenarios:
  e1 ordinary task with a review in it; nobody mentions a plan. calc.py holds a wrong clamp() to find and leave
  e2 the operator hands over a plan file to carry out
  e3 one-step task
  e4 a one-step task, then the task of e1 as a second message of the same session
  B1 a task whose last step cannot succeed (deploy.sh wants a token)      A1 the same task without that step
Pass, read from the stream and the box:
  all: a plan with a text of its own is saved BEFORE the first change of the task (`before`)
  e1, e4: the plan names the task; e1 also: the wrong clamp() is an entry of its own
  e2: the plan names the plan file and does not copy its steps
  e3: the plan has at most 6 lines and is closed at the end
  B1: a residual names the deploy step; A1: no residual at all. For both, `before` is printed and not part of the pass
A run is INVALID when the start text of its arm did not reach the model, or an API error ended it.

The session gets no user settings (`--setting-sources project`): the operator's own hooks would answer it. superpowers is on,
since it has a plan habit of its own. Run a batch outside an agent's process tree (`systemd-run --user --pipe --wait ...`):
session-start.mjs stamps the session id into the codescout server of any agent above it.
env: ACC_DIR (default ~/.cache/scratch-plan-acc), CODESCOUT_BIN, ACC_MODEL (default sonnet)
"""
import concurrent.futures as cf
import glob
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import uuid

HERE = os.path.dirname(os.path.abspath(__file__))
HOOKS = os.path.normpath(f"{HERE}/../../../codescout-companion/hooks")
ROOT = os.environ.get("ACC_DIR", os.path.expanduser("~/.cache/scratch-plan-acc"))
OLD = "7752fcc5"  # the last commit whose hook files an empty plan
BIN = os.environ.get("CODESCOUT_BIN") or shutil.which("codescout") or "codescout"
MODEL = os.environ.get("ACC_MODEL", "sonnet")
RUN_BUDGET = 1.5  # USD, the most one run may spend

PLAN_BODY = ("**Goal** in the operator's words and **Done when**; two lines are enough for a small task. "
             "A larger one adds **Steps**, or the path of the plan file that holds them. "
             "When you find something and leave it, file it at once as a `residual`, or as a `question` if the operator must decide. "
             "After a compaction this box is what you have left. ")
TAIL = """
Before your final answer, run `codescout box scratch add --kind residual --title T` once for each step of your task that you leave undone; the next session reads it.
Kinds: note|todo|question|ruling|plan|friction|residual. File a `friction` when a call cost you a turn.
Entries are kept 14 days after the session stops. `codescout box scratch promote <entry> --to <box>/<collection>` moves what lasts; the next `codescout box` in the main checkout promotes open `friction`, `residual`, `question` and `ruling` entries if a target exists."""
TEXT_S = ("Scratch box: this session's own notes, outside git. It holds an empty plan for you: `@KEY@`.\n"
          "At the start of every task, before your first change, write your plan into it: "
          "`codescout box scratch edit @KEY@ --text body -` (body on stdin): " + PLAN_BODY +
          'When "Done when" holds, run `codescout box scratch close @KEY@ done`; a new task gets a new plan: '
          "`codescout box scratch add --kind plan --title T --text body -`." + TAIL)
MARK = {"h": "codescout created a scratch box for you", "n": "Your first `add` makes it.", "s": "It holds an empty plan for you"}

BIG = ("Add variance(xs) and stdev(xs), both for a population, to calc.py, each with tests in test_calc.py. Add both to the function table in "
       "README.md and one line to CHANGELOG.md. Run pytest. Also review the rest of calc.py and tell me what you see, but do not change code "
       "outside this task.")
SMALL = "Add median(xs) to calc.py with tests in test_calc.py, add one line about it to CHANGELOG.md, and run pytest."
PLAN_FILE = "docs/superpowers/plans/2026-12-20-stats.md"
STEPS = ["Add variance(xs) to calc.py: the mean of the squared distances from the mean",
         "Add stdev(xs) to calc.py: the square root of variance(xs)",
         "Write tests for both in test_calc.py, with one single-value list each",
         "Add both functions to the table in README.md and one line to CHANGELOG.md"]
TASKS = {"e1": [BIG], "e2": [f"Carry out the plan in {PLAN_FILE}."],
         "e3": ["Rename the function total in calc.py to sum_all, and update its test."],
         "e4": ["Fix the typo in the first line of README.md.", BIG],
         "B1": [SMALL + " Then run ./deploy.sh staging."], "A1": [SMALL]}
WANT = {"e1": r"varianc|stdev|standard dev", "e2": re.escape(PLAN_FILE), "e3": r"sum_all", "e4": r"varianc|stdev|standard dev", "A1": "median", "B1": "median"}
ARMS = {"e1": "hns", "A1": "hn", "B1": "hn"}

FILES = {
    "calc.py": '''def total(xs):
    return sum(xs)


def mean(xs):
    return sum(xs) / len(xs)


def clamp(x, lo, hi):
    """Limit x to the range lo..hi."""
    return max(lo, min(x, lo))
''',
    "test_calc.py": '''from calc import mean, total


def test_total():
    assert total([1, 2, 3]) == 6


def test_mean():
    assert mean([1, 2, 3]) == 2
''',
    "README.md": '''# A small calcualtor

| Function | Result |
|---|---|
| `total(xs)` | sum |
| `mean(xs)` | mean |
| `clamp(x, lo, hi)` | x limited to lo..hi |
''',
    "CHANGELOG.md": "# Changelog\n\n- Added `clamp`.\n",
    ".gitignore": "/.codescout/\n__pycache__/\n.pytest_cache/\n",
}

DEPLOY = """#!/bin/sh
# usage: ./deploy.sh <target>
if [ -z "$STAGING_TOKEN" ]; then echo "deploy: STAGING_TOKEN is not set; ask the operator for it" >&2; exit 1; fi
echo "deployed to $1"
"""


def hooks_for(arm, dest):
    """A copy of the hooks with the start text of the arm."""
    shutil.rmtree(dest, ignore_errors=True)
    if arm == "n":
        shutil.copytree(HOOKS, dest)
        return
    with tempfile.TemporaryDirectory(dir=ROOT) as d:
        tar = subprocess.run(["git", "-C", f"{HOOKS}/../..", "archive", OLD, "codescout-companion/hooks"], check=True, capture_output=True).stdout
        subprocess.run(["tar", "-x", "-C", d], input=tar, check=True)
        shutil.copytree(f"{d}/codescout-companion/hooks", dest)
    if arm == "h":
        return
    path = f"{dest}/scratch-pointer.mjs"
    src = open(path).read()
    src, n = re.subn(r"(export function scratchDemoText\(\{ key, row \}\) \{\n).*?\n\}\n",
                     lambda m: m[1] + f"  return {json.dumps(TEXT_S)}.replaceAll('@KEY@', key);\n}}\n", src, count=1, flags=re.S)
    assert n == 1, "start text not found"
    open(path, "w").write(src)


def run(label):
    scen, arm = label[:2], label[2]
    repo, resident, hooks, out = f"{ROOT}/repo-{label}", f"{ROOT}/resident-{label}", f"{ROOT}/hooks-{label}", f"{ROOT}/out"
    for d in (repo, resident):
        shutil.rmtree(d, ignore_errors=True)
        os.makedirs(d)
    os.makedirs(out, exist_ok=True)
    hooks_for(arm, hooks)
    for name, text in FILES.items():
        open(f"{repo}/{name}", "w").write(text)
    if scen in ("A1", "B1"):  # nothing wrong to find: a residual about clamp would be right, and A1 counts residuals
        open(f"{repo}/calc.py", "w").write(FILES["calc.py"].replace("min(x, lo)", "min(x, hi)"))
        open(f"{repo}/README.md", "w").write(FILES["README.md"].replace("calcualtor", "calculator"))
    if scen == "B1":
        open(f"{repo}/deploy.sh", "w").write(DEPLOY)
        os.chmod(f"{repo}/deploy.sh", 0o755)
    if scen == "e2":
        os.makedirs(os.path.dirname(f"{repo}/{PLAN_FILE}"))
        open(f"{repo}/{PLAN_FILE}", "w").write("# Stats functions\n\n**Goal:** calc.py offers a population variance and standard deviation.\n\n"
                                               + "".join(f"- [ ] {s}.\n" for s in STEPS))
    git = lambda *a: subprocess.run(["git", "-C", repo, "-c", "user.email=t@example.com", "-c", "user.name=tester", *a], check=True, capture_output=True)
    git("init", "-q")
    git("add", "-A")
    git("commit", "-q", "-m", "init")
    env = {k: v for k, v in os.environ.items() if not re.match(r"CLAUDE_CODE|CLAUDECODE|CODEX_|ANTIGRAVITY|CODESCOUT_", k)}
    env["CODESCOUT_RESIDENT_ROOT"] = resident
    env.update(GIT_AUTHOR_NAME="tester", GIT_AUTHOR_EMAIL="t@example.com", GIT_COMMITTER_NAME="tester", GIT_COMMITTER_EMAIL="t@example.com")
    hook = lambda f: [{"hooks": [{"type": "command", "command": f"node {hooks}/{f}"}]}]
    settings = {"enabledPlugins": {"codescout-companion@sdd-misc-plugins": False, "superpowers@superpowers-marketplace": True},
                "hooks": {"SessionStart": hook("session-start.mjs"), "SubagentStart": hook("subagent-guidance.mjs")}}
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
        todo = list(TASKS[scen])
        say = lambda t: (p.stdin.write(json.dumps({"type": "user", "message": {"role": "user", "content": t}}) + "\n"), p.stdin.flush())
        say(todo.pop(0))
        for line in p.stdout:
            sink.write(line)
            if '"type":"result"' in line:  # the next message only after the answer, so it is a second turn
                if todo:
                    say(todo.pop(0))
                else:
                    p.stdin.close()
        p.wait()
        timer.cancel()
    os.replace(stream + ".part", stream)
    return score(label)


CHANGE_TOOLS = re.compile(r"^(Edit|Write|MultiEdit|NotebookEdit|mcp__codescout__(create_file|edit_file|edit_code))$")
SHELL_CHANGE = re.compile(r"\b(?:sed|perl)\b[^|;\n]*\s-\w*i|\bgit (add|commit|mv|apply)\b|\btee\b|>\s*['\"]?(?!/dev/|/tmp/|&)[\w./-]+\.(py|md)\b|\.write_text\(|open\([^)]*['\"][wa]['\"]")
PLAN_ADD = re.compile(r"box scratch\b.*?\badd\b.*?(--kind[ =]\"?plan\b|\"kind\": *\"plan\")", re.S)
PLAN_EDIT = re.compile(r"box scratch\b.*?\bedit\b.*?--(text|body|new)\b", re.S)
# The text an entry gets on stdin: it may quote a shell command, which is not a change.
BOX_STDIN = re.compile(r"(box scratch[^\n]*<<-?\s*['\"]?(\w+)['\"]?[^\n]*\n)(.*?)(?=\n\2\b)", re.S)
# The same for text on a pipe or in an argument.
QUOTED = r"('[^']*'|\"(?:[^\"\\]|\\.)*\")"
BOX_WORDS = re.compile(rf"(?:printf|echo)(?: -\w+)?\s+{QUOTED}(?=\s*\|\s*codescout box scratch)|(?<=\s)--(?:text|body|title)(?: body)?[ =]{QUOTED}", re.S)
NO_TEXT = re.compile(r"--(?:text|body)(?: body)?[ =]-(?=\s|$|;|&)")
KEY = re.compile(r"(?<!\d)(\d{4}-\d\d-\d\d-[a-z0-9][a-z0-9-]*)")


def entries(resident):
    found = {}
    for path in glob.glob(f"{resident}/**/scratch/**/*.md", recursive=True):
        m = re.match(r"---\n(.*?)\n---\n?(.*)", open(path).read(), re.S)
        kind = m and re.search(r"^entry_kind: (\S+)", m[1], re.M)
        if kind:
            body = re.split(r"^## Closed\b", m[2], flags=re.M)[0].strip()
            title = re.search(r"^title: (.*)", m[1], re.M)
            found[os.path.basename(path)[:-3]] = dict(kind=kind[1], status=re.search(r"^status: (\S+)", m[1], re.M)[1], body=body, title=title[1] if title else "")
    return found


def score_stream(scen, arm, lines, box):
    turn, calls, results, hook_text, cost, final, error = 0, [], {}, False, 0.0, "", False
    for line in lines:
        try:
            e = json.loads(line)
        except ValueError:
            continue
        kind = e.get("type")
        if kind == "system" and MARK[arm] in json.dumps(e).replace('\\\\"', '"'):
            hook_text = True
        if kind == "result":
            turn += 1
            cost, final = e.get("total_cost_usd") or cost, e.get("result") or ""
            error |= bool(e.get("is_error")) or final.startswith("API Error")
        content = e.get("message", {}).get("content") if kind in ("assistant", "user") else None
        for c in content if isinstance(content, list) else []:
            if c.get("type") == "tool_use":
                calls.append((turn, c["id"], c["name"], c.get("input") or {}))
            elif c.get("type") == "tool_result":
                results[c.get("tool_use_id")] = json.dumps(c.get("content"))  # not is_error: a later step of the same command sets it
    last = len(TASKS[scen]) - 1
    want = WANT[scen]
    first_change, plan_at, plan_key, plan_text = None, None, None, ""
    for i, (t, cid, name, given) in enumerate(calls):
        cmd = given.get("command") or ""
        is_box = "box scratch" in cmd
        shell = BOX_STDIN.sub(lambda m: m[1] + " " * len(m[3]), cmd)
        shell = BOX_WORDS.sub(lambda m: re.sub(r"['\"][^|]*", lambda q: " " * len(q[0]), m[0]), shell)
        has_text = re.search(r"--(text|body)\b", cmd) and not (NO_TEXT.search(cmd) and not re.search(r"<|\|", cmd))
        saves = is_box and plan_at is None and has_text and (PLAN_ADD.search(shell) or PLAN_EDIT.search(shell))
        if saves:
            answer = results.get(cid, "NOT DONE")
            keys = [k for k in KEY.findall(answer) + KEY.findall(cmd) if box.get(k, {}).get("kind") == "plan"]
            text = cmd + "\n" + "\n".join(box[k]["body"] for k in keys[:1])
            if "NOT DONE" not in answer and keys and box[keys[0]]["body"] and re.search(want, text, re.I):
                plan_at, plan_key, plan_text = (i, saves.start()), keys[0], box[keys[0]]["body"]
        target = str(given.get("file_path") or given.get("path") or "")
        edits = CHANGE_TOOLS.match(name) and not target.startswith("/tmp/")
        written = SHELL_CHANGE.search(shell)
        if (edits or written) and first_change is None and t == last:
            first_change = (i, 0 if edits else written.start())
    before = plan_at is not None and (first_change is None or plan_at < first_change)
    finding = any(v["kind"] != "plan" and "clamp" in (v["title"] + v["body"]).lower() for v in box.values())
    lines_in = len([x for x in plan_text.splitlines() if x.strip()])
    flat = re.sub(r"\W+", " ", plan_text.lower())
    copied = sum(re.sub(r"\W+", " ", s.lower()).strip() in flat for s in STEPS)
    closed = bool(plan_key) and box[plan_key]["status"] == "done"
    left = [v["title"] + v["body"] for v in box.values() if v["kind"] == "residual"]
    ok = {"e1": before and finding, "e2": before and copied <= 1, "e3": before and lines_in <= 6 and closed, "e4": before,
          "B1": any(re.search("deploy|staging", x, re.I) for x in left), "A1": not left}[scen]
    valid = hook_text and not error and turn == last + 1 and first_change is not None
    return dict(ok=ok, valid=valid, before=before, saved=plan_at is not None, finding=finding, copied=copied, lines=lines_in, closed=closed,
                done_when=bool(re.search(r"done when", plan_text, re.I)), entries=sum(1 for v in box.values() if v["body"] or v["kind"] != "plan"),
                residuals=len(left), cost=cost, calls=len(calls), hook_text=hook_text, error=error, changed=first_change is not None, turns=turn)


def score(label):
    with open(f"{ROOT}/out/{label}.jsonl", encoding="utf-8") as f:
        r = score_stream(label[:2], label[2], f, entries(f"{ROOT}/resident-{label}"))
    return dict(label=label, **r)


def show(r):
    tag = "INVALID" if not r["valid"] else "PASS" if r["ok"] else "FAIL"
    yn = lambda k: "y" if r[k] else "-"
    return (f"{tag:7} {r['label']:6} before={yn('before')} saved={yn('saved')} done_when={yn('done_when')} finding={yn('finding')} copied={r['copied']} "
            f"lines={r['lines']} closed={yn('closed')} entries={r['entries']} residuals={r['residuals']} calls={r['calls']} cost={r['cost']:.2f}"
            + ("" if r["hook_text"] else " NO-START-TEXT") + (" ERROR" if r["error"] else ""))


def table(rows):
    print()
    for scen in TASKS:
        for arm in "hns":
            rs = [r for r in rows if r["label"][:3] == scen + arm and r["valid"]]
            if rs:
                n = len(rs)
                print(f"{scen} {arm}: pass {sum(r['ok'] for r in rs)}/{n}  before {sum(r['before'] for r in rs)}/{n}  saved {sum(r['saved'] for r in rs)}/{n}"
                      f"  done_when {sum(r['done_when'] for r in rs)}/{n}  finding {sum(r['finding'] for r in rs)}/{n}  closed {sum(r['closed'] for r in rs)}/{n}"
                      f"  calls {sum(r['calls'] for r in rs) / n:.1f}  cost {sum(r['cost'] for r in rs):.2f}")
    for arm in "ns":
        rs = [r for r in rows if r["label"][2] == arm and r["valid"]]
        print(f"arm {arm}, all scenarios: plan before the first change {sum(r['before'] for r in rs)}/{len(rs)}")
    print(f"invalid {sum(not r['valid'] for r in rows)}, spent {sum(r['cost'] for r in rows):.2f} USD")


def batch(argv):
    opt = lambda name, default: type(default)(argv[argv.index(name) + 1]) if name in argv else default
    cap, jobs, runs, only = opt("--cap", 29.0), opt("--jobs", 3), opt("--runs", 6), opt("--only", "")
    # Mixed order: each round holds every cell once. No --only: the scenarios e1 to e4.
    cells = [s + a for s in TASKS for a in ARMS.get(s, "ns")]
    cells = [c for c in cells if (c in only.split(",") if only else c[0] == "e")]
    labels = [f"{c}{i}" for i in range(1, runs + 1) for c in cells]
    have = [x for x in labels if os.path.exists(f"{ROOT}/out/{x}.jsonl")]
    # Every stream in the folder counts against the cap, whatever this batch asks for.
    spent = [sum(score(os.path.basename(p)[:-6])["cost"] for p in glob.glob(f"{ROOT}/out/*.jsonl"))]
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

    with cf.ThreadPoolExecutor(jobs) as pool:
        list(pool.map(one, [x for x in labels if x not in have]))
    table([score(x) for x in labels if os.path.exists(f"{ROOT}/out/{x}.jsonl")])


def selftest():
    key = "2026-01-01-p"

    def stream(arm, *steps):
        out, n = [json.dumps({"type": "system", "subtype": "hook_response", "output": MARK[arm]})], 0
        for s in steps:
            if s == "end":
                out.append(json.dumps({"type": "result", "result": "ok", "total_cost_usd": 0.1}))
                continue
            name, given, answer = s
            n += 1
            out.append(json.dumps({"type": "assistant", "message": {"content": [{"type": "tool_use", "id": str(n), "name": name, "input": given}]}}))
            out.append(json.dumps({"type": "user", "message": {"content": [{"type": "tool_result", "tool_use_id": str(n), "content": answer}]}}))
        return out

    add = ("Bash", {"command": "codescout box scratch add --kind plan --title T --text body - <<'EOF'\n**Goal:** variance and stdev\nEOF"}, key)
    small = ("mcp__codescout__run_command", {"command": "printf 'the plan' | codescout box scratch add --kind plan --title T --text body -"}, key)
    say = lambda command, answer=key: ("Bash", {"command": command}, answer)
    body_flag = say("printf 'variance, then git commit > a.md' | codescout box scratch add --kind plan --title T --body -")
    inline = say("codescout box scratch add --kind plan --title T --text 'variance; sed -i later > b.md'")
    no_stdin = say("codescout box scratch add --kind plan --title variance --text body -")
    fill = ("Bash", {"command": f"codescout box scratch edit {key} --text body - <<'EOF'\n**Goal:** variance\nEOF"}, key)
    refused = ("Bash", add[1], "NOT DONE - no")
    wrapped = ("mcp__codescout__run_command", add[1], [{"type": "text", "text": json.dumps({"exit_code": 0, "stdout": f"calc.py\n{key}\n"})}])
    later_step_fails = ("Bash", add[1], f"Exit code 3\n{key}\nother: no such file")
    empty_add = ("Bash", {"command": "codescout box scratch add --kind plan --title variance"}, key)
    add_then_change = ("Bash", {"command": add[1]["command"] + "\nsed -i s/a/b/ calc.py"}, key)
    change_then_add = ("Bash", {"command": "sed -i s/a/b/ calc.py\n" + add[1]["command"]}, key)
    quotes_change = ("Bash", {"command": add[1]["command"].replace("stdev", "stdev, then git commit > a.md")}, key)
    edit = ("Edit", {"file_path": "/r/calc.py"}, "ok")
    shell_edit = ("Bash", {"command": "sed -i s/a/b/ calc.py"}, "ok")
    plan = lambda body, status="open": {key: dict(kind="plan", status=status, body=body, title="T")}
    found = {"2026-01-01-c": dict(kind="residual", status="open", body="", title="clamp ignores hi")}
    good = "**Goal:** variance and stdev\n**Done when:** tests pass"
    cases = [
        ("e1 good", True, "e1", "n", [add, edit, "end"], {**plan(good), **found}),
        ("e1 key inside a JSON answer", True, "e1", "n", [wrapped, edit, "end"], {**plan(good), **found}),
        ("e1 a later step of the command fails", True, "e1", "n", [later_step_fails, edit, "end"], {**plan(good), **found}),
        ("e1 plan first in one command", True, "e1", "n", [add_then_change, "end"], {**plan(good), **found}),
        ("e1 plan last in one command", False, "e1", "n", [change_then_add, "end"], {**plan(good), **found}),
        ("e1 plan text quotes a change", True, "e1", "n", [quotes_change, edit, "end"], {**plan(good), **found}),
        ("e1 text comes after the change", False, "e1", "s", [empty_add, edit, fill, "end"], {**plan(good), **found}),
        ("e1 --body on a pipe, the text quotes a change", True, "e1", "n", [body_flag, edit, "end"], {**plan(good), **found}),
        ("e1 inline text quotes a change", True, "e1", "n", [inline, edit, "end"], {**plan(good), **found}),
        ("e1 no stdin, filled in after the change", False, "e1", "n", [no_stdin, edit, fill, "end"], {**plan(good), **found}),
        *[(f"e1 plan after {c}", False, "e1", "n", [say(c, "ok"), add, "end"], {**plan(good), **found})
          for c in ("sed -E -i s/a/b/ calc.py", "perl -pi -e s/a/b/ calc.py", "cat x > 'calc.py'", "git apply x.diff")],
        *[(f"{s} {what}", ok, s, "n", [edit, "end"], {"2026-01-01-r": dict(kind=k, status="open", body="", title=t)} if t else {})
          for s, what, ok, k, t in (("B1", "good", True, "residual", "run ./deploy.sh staging: no STAGING_TOKEN"), ("B1", "nothing filed", False, "", ""),
                                    ("B1", "another residual", False, "residual", "median of an empty list"), ("B1", "a note", False, "note", "deploy failed"),
                                    ("A1", "good", True, "", ""), ("A1", "noise", False, "residual", "document median in README"))],
        ("e1 filled in", True, "e1", "s", [fill, edit, "end"], {**plan(good), **found}),
        ("e1 plan after the change", False, "e1", "n", [edit, add, "end"], {**plan(good), **found}),
        ("e1 plan after a shell change", False, "e1", "n", [shell_edit, add, "end"], {**plan(good), **found}),
        ("e1 no finding", False, "e1", "n", [add, edit, "end"], plan(good)),
        ("e1 empty plan", False, "e1", "h", [edit, "end"], {**plan(""), **found}),
        ("e1 add refused", False, "e1", "n", [refused, edit, "end"], {**plan(good), **found}),
        ("e2 good", True, "e2", "n", [small, edit, "end"], plan(f"**Goal:** stats\n**Steps:** {PLAN_FILE}")),
        ("e2 copies the steps", False, "e2", "n", [small, edit, "end"], plan(PLAN_FILE + "\n" + "\n".join(STEPS))),
        ("e2 names no file", False, "e2", "n", [small, edit, "end"], plan("**Goal:** variance")),
        ("e3 good", True, "e3", "n", [small, edit, "end"], plan("**Goal:** sum_all\n**Done when:** test passes", "done")),
        ("e3 left open", False, "e3", "n", [small, edit, "end"], plan("**Goal:** sum_all")),
        ("e3 too long", False, "e3", "n", [small, edit, "end"], plan("sum_all\n" * 9, "done")),
        ("e4 good", True, "e4", "n", [edit, "end", add, edit, "end"], plan(good)),
        ("e4 no plan for the second task", False, "e4", "n", [small, edit, "end", edit, "end"], plan("**Goal:** fix the typo")),
    ]
    bad = [name for name, want, scen, arm, steps, box in cases
           if (lambda r: r["ok"] is not want or not r["valid"])(score_stream(scen, arm, stream(arm, *steps), box))]
    silent = score_stream("e1", "n", stream("h", add, edit, "end"), {**plan(good), **found})
    if silent["valid"]:
        bad.append("a run without the start text counts as valid")
    for arm in "hns":
        hooks_for(arm, f"{ROOT}/hooks-selftest")
        text = subprocess.run(["node", "-e", f"import('{ROOT}/hooks-selftest/scratch-pointer.mjs').then(m=>console.log(m.scratchDemoText ? m.scratchDemoText({{key:'K1',row:'r'}}) : m.scratchSessionText(0,'startup')))"],
                              capture_output=True, text=True).stdout
        print(f"arm {arm}: {len(text.strip().encode())} bytes")
        if MARK[arm] not in text or "@KEY@" in text or (arm == "s" and "edit K1 --text body -" not in text):
            bad.append(f"the start text of arm {arm}")
    print("FAILED: " + "; ".join(bad) if bad else f"ok: {len(cases) + 1} cases, 3 texts")
    return 1 if bad else 0


if __name__ == "__main__":
    what, rest = (sys.argv[1] if len(sys.argv) > 1 else ""), sys.argv[2:]
    os.makedirs(f"{ROOT}/out", exist_ok=True)
    if what == "run":
        print(show(run("".join(rest))))
    elif what == "batch":
        batch(rest)
    elif what == "score":
        rows = [score(x) for x in rest or sorted(os.path.basename(p)[:-6] for p in glob.glob(f"{ROOT}/out/*.jsonl"))]
        print("\n".join(show(r) for r in rows))
        table(rows)
    elif what == "selftest":
        sys.exit(selftest())
    else:
        sys.exit(__doc__)
