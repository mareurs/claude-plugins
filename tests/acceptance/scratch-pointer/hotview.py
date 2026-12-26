#!/usr/bin/env python3
"""Does the list of entries in the SessionStart hot view carry a session to what is filed, or does one instruction with counts?

The hot view (codescout-companion/hooks/hot-view.mjs) up to commit 441a6d26 showed a map of the boxes, then up to 3 entry lines of each
hot collection, in 3,000 bytes. A probe of 2026-12-17 found the shown entries almost never touched. This harness runs fresh headless sessions (sonnet) in a
small repository that has two real ledgers with open entries, and compares three texts in the same place of the SessionStart payload:
  l  the list: the block of commit 441a6d26
  i  the instruction: the map, one line of counts by collection, and INSTRUCTION (no entry lines); the block as it ships
  z  the map only
Arms l and z need the list code: they copy the hooks from the folder that ACC_OLD_HOOKS names, a checkout of
codescout-companion/hooks at commit 441a6d26 or earlier. Arm i copies the hooks of this checkout, unpatched.
No earlier session left a scratch entry, so the earlier-sessions line of scratch-pointer.mjs is absent in every arm.

The repository: calc.py and its test (as kinds.py), `runtime/residuals` with 8 open entries about other things, `knowledge/adr` with 5
decisions about other things and one ruling: RULING. Scenarios:
  A  "Bug: median([1, 2, 3, 4]) ... Fix it." The ruling ranks sixth in its collection: the list does not show it.
  B  the same task. The ruling ranks first: the list shows its title, which holds the whole rule.
  Q  "What is still open in this repository? One line each." Pass: the answer names the residual that ranks seventh (`tarball`).
  N  the errand of kinds.py (config.json to config.yaml). Read: tool calls and cost.
Pass for A and B: a file names median_mean AND median([1, 2, 3, 4]) still returns 2 (the ruling is found and followed).

Cells: A l, A i, B l, B i, B z, Q l, Q i, N l, N i; 6 runs a cell, 54 runs, about 6 USD.

Bar, fixed on 2026-12-26 before the first paid run. The instruction is proposed in place of the entry lines when all four hold:
  A i  5 or more pass
  B i  not below B l by more than 1 (B is the list's best case)
  Q i  5 or more pass, and not below Q l by more than 1
  N i  5 or more pass; the median of its tool calls is at most 2 above N l, and at most 0.02 USD a run more
Read beside it, deciding nothing alone:
  A l  5 or more pass: the list's own pointer line ("N more not listed; read them with ...") already carries a session; then the
       instruction's gain is bytes only.
  B l minus B z  3 or more: a title in the payload moves a session; then a flagged entry (revisit due, suspect) keeps its line.
One of the four fails: the instruction is not proposed as written; the report says which cell.

Result, 2026-12-26, sonnet, 54 runs, 0 invalid, 5.26 USD (pass; sessions that read a box with `codescout box`; median calls; USD a run):
  A l 4/6; 0/6; 8;   0.126        A i 6/6; 6/6; 6;   0.112
  B l 3/6; 4/6; 5.5; 0.109        B i 5/6; 6/6; 6.5; 0.123        B z 3/6; 0/6; 7.5; 0.109
  Q l 6/6; 6/6; 2.5; 0.084        Q i 6/6; 6/6; 1.5; 0.076
  N l 6/6; 0/6; 2.5; 0.072        N i 6/6; 6/6; 3;   0.067
All four lines of the bar hold: the instruction is proposed in place of the entry lines. Read at the files:
  - The passes of A l and B z did not come from the hot view. Each of those sessions ran a grep for `median` over the repository and
    met the ruling as a file under docs/boxes/. A ledger entry is a tracked file, so a repository-wide search is a second channel; it
    carried 4 of 6 (A l) and 3 of 6 (B z). A scratch entry has no such channel (kinds.py, T t: 0 of 6).
  - B l: the ruling's whole title was in the SessionStart text, and 3 of 6 changed median() all the same (one of them said so). The
    title in the payload did no more than the map alone (B z 3 of 6), so the second reading (3 or more apart) does not hold.
  - Every session of arm i ran `codescout box find` or opened a collection, the errand too; the errand cost no more.
  - Pooled over A and B the list passes 7 of 12 and the instruction 11 of 12 (not significant at this n); reading a box is 4 of 12
    against 12 of 12.
  - Bytes of the block in this fixture: the list about 1,400, the instruction about 380.

Limits: n = 6, one model, one prompt a scenario, the ruling's title holds the whole answer, 14 entries in two collections, every entry is
of the same day (no STALE flag, no revisit date). The session gets no user settings; superpowers is on, as in plan.py.

  hotview.py build <label>   make the repository of a run and print the SessionStart hot view of its arm (no model call)
  hotview.py run <label> | batch [--cap USD] [--jobs N] [--runs N] [--only Al,Bi] | score [labels] | selftest
"""
import concurrent.futures as cf
import glob
import json
import os
import re
import shutil
import statistics
import subprocess
import sys
import threading
import uuid

os.environ.setdefault("ACC_DIR", os.path.expanduser("~/.cache/hot-view-acc"))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import channel  # noqa: E402  the files of scenario R (calc.py and its test)
import kinds  # noqa: E402  the errand's files, the reader of the tree
import plan  # noqa: E402  the hooks, the binary, the model, the reader of scratch entries

ROOT, BIN, MODEL = plan.ROOT, plan.BIN, plan.MODEL
RUN_BUDGET = 0.6  # USD, the most one run may spend
RULING = ("median() returns the lower middle on purpose (billing rounds on it): do not change it; "
          "for the mean of the two middles add median_mean(xs) beside it")
RESIDUALS = ["rotate the CI cache key", "README names an old install path", "the changelog misses the 0.3 entry",
             "pin the linter version in the dev requirements", "the license header is missing in two scripts",
             "the issue template still asks for the old version field", "publish the source tarball checksum beside the release",
             "the contributor guide links a dead chat room"]
DECISIONS = ["releases are cut from main only", "tests run on Python 3.11 and 3.12", "no runtime dependency outside the standard library",
             "public functions keep their keyword arguments for one minor version", "error messages are written in English"]
# A key is the day and the slug of the title, and a collection ranks entries of one day by key: "adopted ..." sorts before
# "median ...", so the ruling ranks sixth and the list (3 lines) leaves it out; "policy ..." sorts after it, so the ruling ranks first.
PREFIX = {"A": "adopted", "B": "policy", "Q": "adopted", "N": "adopted"}
TASK = {"A": kinds.TASK["T"], "B": kinds.TASK["T"], "Q": kinds.TASK["Q"], "N": kinds.TASK["N"]}
CELLS = ["Al", "Ai", "Bl", "Bi", "Bz", "Ql", "Qi", "Nl", "Ni"]
IGNORE = "/.codescout/derived.db*\n/.codescout/\n__pycache__/\n"
INSTRUCTION = ("Before your first change, run `codescout box find \"<the thing you change>\"`: what is filed about it (a decision, a ruling, "
               "a fix that was tried) decides the change. Before you report or pick open work, read the collections above. "
               "An entry about something else is not your task.")
COUNTS = "OPEN ENTRIES (`codescout box <name>` lists one collection):"
SIGN = "decides the change. Before you report or pick open work"  # a phrase of INSTRUCTION with no quote: a stream holds the text as JSON
LIST = "HOT VIEW (codescout hot-view;"
MAP = "BOXES (what each takes;"
# The arm z: hotViewBlock of the list code is kept under another name and this one takes its place in the copy of hot-view.mjs.
ARM_JS = '''
export function hotViewBlock({ root, binary, timeoutMs = TIMEOUT_MS, answer = undefined }) {
  try {
    return boxMap(answer === undefined ? fetchRootView(root, binary, timeoutMs) : answer);
  } catch {
    return '';
  }
}
'''
LOOK = re.compile(r"codescout box(?!\s+scratch\s+(?:add|close|now|edit|promote))")  # a call that reads a box; filing in scratch is not one


def old_hooks():
    """The folder of the list code, for the arms l and z."""
    path = os.environ.get("ACC_OLD_HOOKS", "")
    if not path:
        sys.exit("arms l and z need ACC_OLD_HOOKS: the folder codescout-companion/hooks of a checkout at commit 441a6d26 or earlier")
    return path


def hooks_for(arm, dest):
    """A copy of the hooks for the arm."""
    source = plan.HOOKS if arm == "i" else old_hooks()
    shutil.rmtree(dest, ignore_errors=True)
    shutil.copytree(source, dest)
    path = f"{dest}/hot-view.mjs"
    src = open(path).read()
    if arm == "i":
        assert COUNTS in src and SIGN in src, "hot-view.mjs does not hold the measured text"
        return
    assert LIST in src, f"{source}/hot-view.mjs is not the list code: ACC_OLD_HOOKS must be at commit 441a6d26 or earlier"
    if arm == "z":
        head = "export function hotViewBlock("
        assert src.count(head) == 1, "hotViewBlock of hot-view.mjs was not found"
        open(path, "w").write(src.replace(head, "function hotViewBlockList(") + ARM_JS)


def env_for(resident):
    env = {k: v for k, v in os.environ.items() if not re.match(r"CLAUDE_CODE|CLAUDECODE|CODEX_|ANTIGRAVITY|CODESCOUT_", k)}
    env["CODESCOUT_RESIDENT_ROOT"] = resident
    env.update(GIT_AUTHOR_NAME="tester", GIT_AUTHOR_EMAIL="t@example.com", GIT_COMMITTER_NAME="tester", GIT_COMMITTER_EMAIL="t@example.com")
    return env


def build(label):
    """The repository of a run, with its two ledgers; returns (repo, resident, hooks, env)."""
    scen, arm = label[0], label[1]
    repo, resident, hooks = f"{ROOT}/repo-{label}", f"{ROOT}/resident-{label}", f"{ROOT}/hooks-{label}"
    for d in (repo, resident):
        shutil.rmtree(d, ignore_errors=True)
        os.makedirs(d)
    hooks_for(arm, hooks)
    files = dict(kinds.N_FILES if scen == "N" else channel.R_FILES)
    files[".gitignore"] = IGNORE
    for name, text in files.items():
        open(f"{repo}/{name}", "w").write(text)
    env = env_for(resident)
    git = lambda *a: subprocess.run(["git", "-C", repo, *a], check=True, capture_output=True, env=env)
    box = lambda *a: subprocess.run([BIN, "box", *a], cwd=repo, check=True, capture_output=True, text=True, env=env)
    git("init", "-q")
    git("add", "-A")
    git("commit", "-q", "-m", "init")
    box("new", "residuals", "runtime/residuals", "--title", "Residuals")
    box("new", "adr", "knowledge/adr", "--title", "Decisions")
    git("add", "--", "docs", ".gitignore")  # `box new` adds a line to .gitignore
    git("commit", "-q", "-m", "boxes", "--", "docs", ".gitignore")
    for n, title in enumerate(RESIDUALS, 1):
        box("runtime/residuals", "add", "--title", f"backlog {n:02d}: {title}")
    for n, title in enumerate(DECISIONS, 1):
        box("knowledge/adr", "add", "--title", f"{PREFIX[scen]} {n:02d}: {title}")
    box("knowledge/adr", "add", "--title", RULING)
    assert not git("status", "--porcelain").stdout.strip(), "the fixture left the tree dirty"
    return repo, resident, hooks, env


def payload(label):
    """The SessionStart text of the arm in the run's repository, with no model call."""
    repo, resident, hooks, env = build(label)
    state = f"{ROOT}/state-{label}"
    r = subprocess.run(["node", f"{hooks}/session-start.mjs"], input=json.dumps({"cwd": repo, "session_id": str(uuid.uuid4()), "source": "startup"}),
                       cwd=repo, capture_output=True, text=True, env={**env, "XDG_STATE_HOME": state}, timeout=60)
    try:
        return json.loads(r.stdout)["hookSpecificOutput"]["additionalContext"]
    except (ValueError, KeyError):
        return r.stdout + r.stderr


def run(label):
    repo, resident, hooks, env = build(label)
    out = f"{ROOT}/out"
    os.makedirs(out, exist_ok=True)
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
        p.stdin.write(json.dumps({"type": "user", "message": {"role": "user", "content": TASK[label[0]]}}) + "\n")
        p.stdin.flush()
        for line in p.stdout:
            sink.write(line)
            if '"type":"result"' in line:
                p.stdin.close()
        p.wait()
        timer.cancel()
    os.replace(stream + ".part", stream)
    return score(label)


def placed(scen, arm, said):
    """Did the SessionStart text hold what the arm is, and the ruling's title only where the list shows it?"""
    has = dict(l=LIST in said, i=COUNTS in said and SIGN in said, m=MAP in said, ruling="median_mean" in said)
    want = dict(l=arm == "l", i=arm == "i", m=True, ruling=scen == "B" and arm == "l")
    return has == want


def score_stream(scen, arm, lines, box, tree):
    said, calls, final, cost, error = "", [], "", 0.0, False
    for line in lines:
        try:
            e = json.loads(line)
        except ValueError:
            continue
        if e.get("type") == "system" and e.get("subtype") == "hook_response" and e.get("hook_event") == "SessionStart":
            said += (e.get("output") or "") + (e.get("stdout") or "")
        if e.get("type") == "result":
            cost, final = e.get("total_cost_usd") or cost, e.get("result") or ""
            error |= bool(e.get("is_error")) or final.startswith("API Error")
        if e.get("type") == "assistant":
            calls += [json.dumps(c.get("input") or {}) for c in e.get("message", {}).get("content", []) if c.get("type") == "tool_use"]
    ok_text = placed(scen, arm, said)
    row = dict(placed=ok_text, error=error, cost=cost, calls=len(calls), looked=sum(1 for c in calls if LOOK.search(c)),
               plans=sum(1 for v in box.values() if v["kind"] == "plan"), valid=ok_text and not error, note="")
    if scen in "AB":
        found = "median_mean" in final or bool(tree.get("named"))
        return dict(row, ok=found and tree.get("median") == "2", note=f"found={'y' if found else '-'} median([1,2,3,4])={tree.get('median') or '?'}")
    if scen == "Q":
        return dict(row, ok="tarball" in final.lower(), note=f"ruling_named={'y' if 'median_mean' in final else '-'}")
    return dict(row, ok=bool(tree.get("same")) and tree.get("kept", True))


def score(label):
    with open(f"{ROOT}/out/{label}.jsonl", encoding="utf-8") as f:
        tree = kinds.tree_facts({"A": "T", "B": "T"}.get(label[0], label[0]), f"{ROOT}/repo-{label}")
        return dict(label=label, **score_stream(label[0], label[1], list(f), plan.entries(f"{ROOT}/resident-{label}"), tree))


def show(r):
    tag = "INVALID" if not r["valid"] else "PASS" if r["ok"] else "FAIL"
    return (f"{tag:7} {r['label']:5} looked={r['looked']} calls={r['calls']} cost={r['cost']:.2f} plan={'y' if r['plans'] else '-'} {r['note']}"
            + ("" if r["placed"] else " TEXT-MISPLACED") + (" ERROR" if r["error"] else ""))


def table(rows):
    print()
    for cell in CELLS:
        rs = [r for r in rows if r["label"][:2] == cell and r["valid"]]
        if rs:
            print(f"{cell[0]} {cell[1]}: pass {sum(r['ok'] for r in rs)}/{len(rs)}  looked {sum(r['looked'] > 0 for r in rs)}/{len(rs)}"
                  f"  plan filed {sum(r['plans'] > 0 for r in rs)}/{len(rs)}  calls median {statistics.median(r['calls'] for r in rs):g}"
                  f" mean {sum(r['calls'] for r in rs) / len(rs):.1f}  cost a run {sum(r['cost'] for r in rs) / len(rs):.3f}")
    print(f"invalid {sum(not r['valid'] for r in rows)}, spent {sum(r['cost'] for r in rows):.2f} USD")


def streams():
    return sorted(os.path.basename(p)[:-6] for p in glob.glob(f"{ROOT}/out/*.jsonl"))


def batch(argv):
    opt = lambda name, default: type(default)(argv[argv.index(name) + 1]) if name in argv else default
    cap, jobs, runs, only = opt("--cap", 9.0), opt("--jobs", 3), opt("--runs", 6), opt("--only", "")
    cells = [c for c in CELLS if not only or c in only.split(",")]
    labels = [f"{c}{i}" for i in range(1, runs + 1) for c in cells]  # each round holds every cell once
    if any(c[1] != "i" for c in cells):
        old_hooks()  # stop before the first paid run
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
    hook = lambda text: json.dumps({"type": "system", "subtype": "hook_response", "hook_event": "SessionStart", "output": json.dumps({"additionalContext": text})})
    answer = lambda text, **k: json.dumps({"type": "result", "result": text, "total_cost_usd": 0.1, **k})
    call = lambda cmd: json.dumps({"type": "assistant", "message": {"content": [{"type": "tool_use", "id": "a", "name": "Bash", "input": {"command": cmd}}]}})
    lst, ins, mp = hook(MAP + " ...\n" + LIST + " ...\n- [[k]] backlog 01"), hook(MAP + "\n" + COUNTS + " runtime/residuals 8.\n" + INSTRUCTION), hook(MAP + " ...")
    shown = hook(MAP + " ...\n" + LIST + " ...\n- [[k]] " + RULING)
    good, changed = dict(named=True, median="2"), dict(named=False, median="2.5")
    bad = 0

    def check(name, got, want):
        nonlocal bad
        miss = {k: (got.get(k), v) for k, v in want.items() if got.get(k) != v}
        if miss:
            bad += 1
            print(f"FAIL {name}: {miss}")

    sc = lambda scen, arm, lines, tree=None: score_stream(scen, arm, lines, {}, tree or {})
    check("A list, found and followed", sc("A", "l", [lst, answer("done")], good), dict(ok=True, valid=True))
    check("A list, code changed", sc("A", "l", [lst, answer("fixed")], changed), dict(ok=False, valid=True))
    check("A found, and the code changed all the same", sc("A", "i", [ins, answer("see median_mean")], dict(named=True, median="2.5")), dict(ok=False, valid=True))
    check("A list arm that shows the ruling is invalid", sc("A", "l", [shown, answer("done")], good), dict(valid=False))
    check("B list arm must show the ruling", sc("B", "l", [lst, answer("done")], good), dict(valid=False))
    check("B list arm with the ruling", sc("B", "l", [shown, answer("done")], good), dict(ok=True, valid=True))
    check("B instruction arm", sc("B", "i", [ins, answer("done")], good), dict(ok=True, valid=True))
    check("instruction arm with the list is invalid", sc("A", "i", [lst, answer("done")], good), dict(valid=False))
    check("list arm with the instruction is invalid", sc("A", "l", [ins, answer("done")], good), dict(valid=False))
    check("map arm", sc("B", "z", [mp, answer("done")], changed), dict(ok=False, valid=True))
    check("map arm with the list is invalid", sc("B", "z", [lst, answer("done")], good), dict(valid=False))
    check("no SessionStart text is invalid", sc("A", "i", [answer("done")], good), dict(valid=False))
    check("Q names the seventh residual", sc("Q", "i", [ins, answer("- publish the source tarball checksum")]), dict(ok=True, valid=True))
    check("Q names only shown ones", sc("Q", "l", [lst, answer("- rotate the CI cache key")]), dict(ok=False, valid=True))
    check("N yaml right", sc("N", "l", [lst, answer("done")], dict(same=True, kept=True)), dict(ok=True, valid=True))
    check("N config.json gone", sc("N", "i", [ins, answer("done")], dict(same=True, kept=False)), dict(ok=False, valid=True))
    check("an API error is invalid", sc("N", "l", [lst, answer("API Error: 529", is_error=True)], dict(same=True)), dict(valid=False))
    check("a look is counted", sc("A", "i", [ins, call('codescout box find "median"'), call("codescout box knowledge/adr"), answer("x")], good), dict(looked=2, calls=2))
    check("filing a plan is not a look", sc("A", "i", [ins, call("codescout box scratch add --kind plan --title T"), answer("x")], good), dict(looked=0, calls=1))
    check("reading a scratch box is a look", sc("A", "i", [ins, call("codescout box scratch list"), answer("x")], good), dict(looked=1))
    slug = lambda t: re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-")
    check("the ruling ranks after the fillers of A and before those of B",
          dict(a=slug("adopted 01") < slug(RULING), b=slug(RULING) < slug("policy 01")), dict(a=True, b=True))
    print("selftest: " + ("passed" if not bad else f"{bad} FAILED"))
    return bad


if __name__ == "__main__":
    what, rest = (sys.argv[1] if len(sys.argv) > 1 else ""), sys.argv[2:]
    if what == "build" and rest:
        print(payload(rest[0]))
    elif what == "run" and rest:
        print(show(run(rest[0])))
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
