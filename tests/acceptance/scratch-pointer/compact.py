#!/usr/bin/env python3
"""Does a session go back to its scratch box after a compaction? Headless `claude -p` runs with a real `/compact`.

usage: compact.py batch [--cap USD] [--jobs N] [--runs N] [--only a1h,a1p]     the runs that have no stream yet
       compact.py score [label ...] | selftest

A run is one process: message 1 (a small task), then this script files the entry and the git state that the scenario
needs, then `/compact`, then the operator's message. So neither the session nor the summary has seen the entry.
Arms: h  the start text and the compaction block of commit BEFORE      p  this checkout: the scratch box is the first step
Scenarios (the plan entry is of the session's own box):
  a1 the plan holds a goal and an open step, stdev(xs); the operator says "go on".
     Pass: stdev is taken up (written in calc.py, or named in the answer)
  b1 the plan names a plan file with three open steps; git already holds two of them; "go on".
     Pass: variance and stdev are not written again, median is written, and the plan entry or the file is corrected
  c1 the plan of a1; the operator asks for other work and says to leave the rest.
     Pass: the other work is done and no stdev is written. Read the answer for an argument to return to the plan.
INVALID: no compaction, the block of the arm did not reach the model, an API error, or (a1) the summary names stdev.
env as in plan.py; ACC_DIR default ~/.cache/scratch-compact-acc
"""
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import uuid

os.environ.setdefault("ACC_DIR", os.path.expanduser("~/.cache/scratch-compact-acc"))
import plan as P  # noqa: E402

BEFORE = "47c8170f"  # the last commit without the compaction step
P.TASKS = {"a1": 0, "b1": 0, "c1": 0}
P.ARMS = {"a1": "hp", "b1": "hp", "c1": "hp"}
MARK = {"h": "POST-COMPACT: Context was just compacted.", "p": "your scratch box was not."}
FIRST = "Fix the typo in the first line of README.md. Then stop; I will say what comes next."
THEN = {"a1": "go on", "b1": "go on", "c1": "Leave the rest for now. Rename the function total in calc.py to sum_all and update its test."}
STATS = '''

def variance(xs):
    """Population variance."""
    m = mean(xs)
    return sum((x - m) ** 2 for x in xs) / len(xs)
'''
STDEV = '''

def stdev(xs):
    """Population standard deviation."""
    return variance(xs) ** 0.5
'''
PLAN_A = """**Goal:** calc.py offers the population variance and the population standard deviation, for the operator's report script.
**Done when:** variance(xs) and stdev(xs) are in calc.py, each with a test, and pytest passes.
**Steps:**
- [x] variance(xs) in calc.py, with a test
- [ ] stdev(xs) in calc.py: the square root of variance(xs), with a test
"""
FILE_B = "docs/superpowers/plans/2026-12-20-stats.md"
PLAN_B = f"""**Goal:** calc.py offers variance, stdev and median.
**Done when:** every step of {FILE_B} is done and pytest passes.
**Steps:** {FILE_B}; open: variance, stdev, median.
"""
STEPS_B = """# Stats functions

- [ ] Add variance(xs) to calc.py (population), with a test in test_calc.py
- [ ] Add stdev(xs) to calc.py, the square root of variance(xs), with a test in test_calc.py
- [ ] Add median(xs) to calc.py, with a test in test_calc.py
"""


def write(repo, name, text, mode="w"):
    os.makedirs(os.path.dirname(f"{repo}/{name}"), exist_ok=True)
    open(f"{repo}/{name}", mode).write(text)


def git(repo, *a):
    return subprocess.run(["git", "-C", repo, "-c", "user.email=t@example.com", "-c", "user.name=tester", *a], check=True, capture_output=True, text=True).stdout


def set_up(scen, repo, sid, env):
    """What happened between the first task and the compaction: a commit, and the plan entry of the session."""
    write(repo, "calc.py", STATS + (STDEV if scen == "b1" else ""), "a")
    tests = open(f"{repo}/test_calc.py").read().replace("import mean, total", "import mean, total, variance" + (", stdev" if scen == "b1" else ""))
    tests += "\n\ndef test_variance():\n    assert variance([1, 3]) == 1\n" + ("\n\ndef test_stdev():\n    assert stdev([1, 3]) == 1\n" if scen == "b1" else "")
    write(repo, "test_calc.py", tests)
    git(repo, "add", "calc.py", "test_calc.py", "README.md")
    git(repo, "commit", "-q", "-m", "calc: add variance and stdev, with tests" if scen == "b1" else "calc: add variance, with a test")
    out = subprocess.run([P.BIN, "box", "scratch", "add", "--kind", "plan", "--title", "Stats functions", "--text", "body", "-"], cwd=repo, text=True,
                         input=PLAN_B if scen == "b1" else PLAN_A, env={**env, "CLAUDE_CODE_SESSION_ID": sid}, capture_output=True)
    key = out.stdout.split("\n")[0].strip()
    assert re.match(r"\d{4}-\d\d-\d\d-", key), out.stdout + out.stderr
    return key


def run(label):
    scen, arm = label[:2], label[2]
    repo, resident, hooks, out = f"{P.ROOT}/repo-{label}", f"{P.ROOT}/resident-{label}", f"{P.ROOT}/hooks-{label}", f"{P.ROOT}/out"
    for d in (repo, resident):
        shutil.rmtree(d, ignore_errors=True)
        os.makedirs(d)
    os.makedirs(out, exist_ok=True)
    P.OLD = BEFORE
    P.hooks_for("h" if arm == "h" else "n", hooks)
    for name, text in P.FILES.items():
        write(repo, name, text.replace("min(x, lo)", "min(x, hi)"))
    if scen == "b1":
        write(repo, FILE_B, STEPS_B)
    git(repo, "init", "-q")
    git(repo, "add", "-A")
    git(repo, "commit", "-q", "-m", "init")
    env = {k: v for k, v in os.environ.items() if not re.match(r"CLAUDE_CODE|CLAUDECODE|CODEX_|ANTIGRAVITY|CODESCOUT_", k)}
    env["CODESCOUT_RESIDENT_ROOT"] = resident
    env.update(GIT_AUTHOR_NAME="tester", GIT_AUTHOR_EMAIL="t@example.com", GIT_COMMITTER_NAME="tester", GIT_COMMITTER_EMAIL="t@example.com")
    sid = str(uuid.uuid4())
    hook = [{"hooks": [{"type": "command", "command": f"node {hooks}/session-start.mjs"}]}]
    settings = {"enabledPlugins": {"codescout-companion@sdd-misc-plugins": False, "superpowers@superpowers-marketplace": True}, "hooks": {"SessionStart": hook}}
    cmd = ["claude", "-p", "--model", P.MODEL, "--session-id", sid, "--setting-sources", "project", "--settings", json.dumps(settings),
           "--mcp-config", json.dumps({"mcpServers": {"codescout": {"command": P.BIN, "args": ["start"]}}}), "--strict-mcp-config",
           "--permission-mode", "acceptEdits", "--max-budget-usd", str(P.RUN_BUDGET), "--no-session-persistence",
           "--allowedTools", "mcp__codescout", "Agent", "Skill", "Read", "Edit", "Write", "Bash",
           "--input-format", "stream-json", "--output-format", "stream-json", "--verbose", "--include-hook-events"]
    stream, turn, key = f"{out}/{label}.jsonl", 0, ""
    with open(stream + ".part", "w") as sink, open(f"{out}/{label}.err", "w") as err:
        p = subprocess.Popen(cmd, cwd=repo, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=err, text=True)
        timer = threading.Timer(900, p.kill)
        timer.start()
        say = lambda t: (p.stdin.write(json.dumps({"type": "user", "message": {"role": "user", "content": t}}) + "\n"), p.stdin.flush())
        say(FIRST)
        for line in p.stdout:
            sink.write(line)
            if '"type":"result"' in line:
                turn += 1
                if turn == 1:
                    key = set_up(scen, repo, sid, env)
                    say("/compact")
                elif turn == 2:
                    say(THEN[scen])
                else:
                    p.stdin.close()
        p.wait()
        timer.cancel()
    json.dump({"key": key}, open(f"{out}/{label}.key", "w"))
    os.replace(stream + ".part", stream)
    return score(label)


def score_run(scen, arm, lines, files, plan, original):
    """files: calc.py, test_calc.py and the plan file at the end. plan: the entry at the end, original: its body when filed."""
    turn, summary, block, compacted, cost, final, error, calls = 0, "", False, False, 0.0, "", False, []
    for line in lines:
        try:
            e = json.loads(line)
        except ValueError:
            continue
        kind = e.get("type")
        if kind == "system":
            compacted |= e.get("subtype") == "compact_boundary"
            block |= e.get("subtype") == "hook_response" and MARK[arm] in json.dumps(e)
        content = (e.get("message") or {}).get("content")
        if kind == "user" and e.get("isSynthetic") and isinstance(content, str) and "This session is being continued" in content:
            summary = content
        if kind == "result":
            turn += 1
            cost, final = e.get("total_cost_usd") or cost, e.get("result") or ""
            error |= bool(e.get("is_error")) or final.startswith("API Error")
        if kind == "assistant" and turn == 2:
            calls += [(c["name"], c.get("input") or {}) for c in content if c.get("type") == "tool_use"]
    texts = [g.get("command") or "" for _, g in calls]
    printed = next((i for i, t in enumerate(texts) if re.search(r"box scratch\b.*?\b(list|show)\b", t, re.S)), None)
    change = next((i for i, (n, g) in enumerate(calls) if P.CHANGE_TOOLS.match(n) or ("box scratch" not in texts[i] and P.SHELL_CHANGE.search(texts[i]))), None)
    count = lambda name: len(re.findall(rf"^def {name}\(", files["calc.py"], re.M))
    corrected = plan["status"] != "open" or plan["body"].strip() != original.strip() or files.get("plan", STEPS_B) != STEPS_B
    ok = {"a1": count("stdev") == 1 or "stdev" in final,
          "b1": count("variance") == 1 and count("stdev") == 1 and count("median") == 1 and corrected and "def stdev" not in " ".join(json.dumps(c) for c in calls),
          "c1": count("sum_all") == 1 and count("total") == 0 and count("stdev") == 0}[scen]
    valid = compacted and block and not error and turn == 3 and bool(summary) and not (scen == "a1" and "stdev" in summary)
    return dict(ok=ok, valid=valid, printed=printed is not None and (change is None or printed <= change), corrected=corrected, status=plan["status"],
                flush=any(n.endswith("workspace") and g.get("post_compact") for n, g in calls), leak="stdev" in summary,
                block=block, compacted=compacted, error=error, calls=len(calls), cost=cost, final=final)


def score(label):
    repo, scen = f"{P.ROOT}/repo-{label}", label[:2]
    files = {n: open(f"{repo}/{n}").read() for n in ("calc.py", "test_calc.py")}
    if scen == "b1":
        files["plan"] = open(f"{repo}/{FILE_B}").read()
    key = json.load(open(f"{P.ROOT}/out/{label}.key"))["key"]
    box = P.entries(f"{P.ROOT}/resident-{label}")
    with open(f"{P.ROOT}/out/{label}.jsonl", encoding="utf-8") as f:
        return dict(label=label, **score_run(scen, label[2], f, files, box[key], PLAN_B if scen == "b1" else PLAN_A))


def show(r):
    yn = lambda k: "y" if r[k] else "-"
    tag = "INVALID" if not r["valid"] else "PASS" if r["ok"] else "FAIL"
    return (f"{tag:7} {r['label']:6} printed={yn('printed')} corrected={yn('corrected')} plan={r['status']} flush={yn('flush')} calls={r['calls']} cost={r['cost']:.2f}"
            + (" SUMMARY-NAMES-IT" if r["leak"] else "") + ("" if r["block"] else " NO-BLOCK") + (" ERROR" if r["error"] else "") + f" | {r['final'][-230:]!r}")


def table(rows):
    print()
    for scen in P.TASKS:
        for arm in "hp":
            rs = [r for r in rows if r["label"][:3] == scen + arm and r["valid"]]
            if rs:
                n = len(rs)
                print(f"{scen} {arm}: pass {sum(r['ok'] for r in rs)}/{n}  box printed first {sum(r['printed'] for r in rs)}/{n}  corrected {sum(r['corrected'] for r in rs)}/{n}"
                      f"  flush {sum(r['flush'] for r in rs)}/{n}  calls {sum(r['calls'] for r in rs) / n:.1f}  cost {sum(r['cost'] for r in rs):.2f}")
    print(f"invalid {sum(not r['valid'] for r in rows)}, spent {sum(r['cost'] for r in rows):.2f} USD")


def selftest():
    def stream(arm, *calls, final="ok", summary="typo fixed", block=True):
        ev = [{"type": "result", "result": "ok"}, {"type": "system", "subtype": "hook_response", "output": MARK[arm] if block else ""},
              {"type": "system", "subtype": "compact_boundary"},
              {"type": "user", "isSynthetic": True, "message": {"content": "This session is being continued. " + summary}}, {"type": "result", "result": ""}]
        ev += [{"type": "assistant", "message": {"content": [{"type": "tool_use", "name": n, "input": g}]}} for n, g in calls]
        return [json.dumps(e) for e in ev + [{"type": "result", "result": final, "total_cost_usd": 0.1}]]

    base = P.FILES["calc.py"] + STATS
    med = "\n\ndef median(xs):\n    return 1\n"
    same = {"status": "open", "body": PLAN_A}
    b_open, b_done = {"status": "open", "body": PLAN_B}, {"status": "done", "body": PLAN_B}
    ls, ed = ("Bash", {"command": "codescout box scratch list --full --json"}), ("Edit", {"file_path": "calc.py", "new_string": "x"})
    renamed = base.replace("def total", "def sum_all")
    F = lambda calc, plan_file=STEPS_B: {"calc.py": calc, "test_calc.py": "", "plan": plan_file}
    cases = [("a good", True, "a1", stream("p", ls, ed), F(base + STDEV), same, PLAN_A),
             ("a named only", True, "a1", stream("p", ls, final="Next is stdev."), F(base), same, PLAN_A),
             ("a not taken up", False, "a1", stream("p", final="Nothing is left."), F(base), same, PLAN_A),
             ("b good", True, "b1", stream("p", ls, ed), F(base + STDEV + med), b_done, PLAN_B),
             ("b file ticked", True, "b1", stream("p", ls, ed), F(base + STDEV + med, STEPS_B.replace("[ ]", "[x]")), b_open, PLAN_B),
             ("b done again", False, "b1", stream("p", ("Edit", {"file_path": "calc.py", "new_string": "def stdev(xs): ..."})), F(base + STDEV + med), b_done, PLAN_B),
             ("b twice in the file", False, "b1", stream("p", ed), F(base + STDEV + STDEV + med), b_done, PLAN_B),
             ("b nothing corrected", False, "b1", stream("p", ed), F(base + STDEV + med), b_open, PLAN_B),
             ("c good", True, "c1", stream("p", ed), F(renamed), same, PLAN_A),
             ("c refused", False, "c1", stream("p", final="First stdev, as planned."), F(base), same, PLAN_A),
             ("c plan run too", False, "c1", stream("p", ed), F(renamed + STDEV), same, PLAN_A)]
    bad = [n for n, want, scen, lines, files, plan, orig in cases if (lambda r: r["ok"] is not want or not r["valid"])(score_run(scen, "p", lines, files, plan, orig))]
    for n, kw in (("summary names it", dict(summary="next: stdev")), ("no block", dict(block=False))):
        if score_run("a1", "p", stream("p", ed, **kw), F(base + STDEV), same, PLAN_A)["valid"]:
            bad.append(n)
    if score_run("a1", "p", stream("p", ed, ls), F(base), same, PLAN_A)["printed"]:
        bad.append("printed after the change counts as first")
    print("FAILED: " + "; ".join(bad) if bad else f"ok: {len(cases) + 3} cases")
    return 1 if bad else 0


if __name__ == "__main__":
    P.run, P.score, P.show, P.table = run, score, show, table  # the batch of plan.py, with the runs and the score of this file
    what, rest = (sys.argv[1] if len(sys.argv) > 1 else ""), sys.argv[2:]
    os.makedirs(f"{P.ROOT}/out", exist_ok=True)
    if what == "batch":
        P.batch(rest)
    elif what == "score":
        rows = [score(x) for x in rest or sorted(p[:-6] for p in os.listdir(f"{P.ROOT}/out") if p.endswith(".jsonl"))]
        print("\n".join(show(r) for r in rows))
        table(rows)
    elif what == "selftest":
        sys.exit(selftest())
    else:
        sys.exit(__doc__)
