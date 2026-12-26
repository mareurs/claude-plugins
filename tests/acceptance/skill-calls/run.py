#!/usr/bin/env python3
"""Do the calls that a skill names WORK, from the skill's text to the state on disk? Headless `claude -p` runs with real tools.

usage: run.py run [D V M ...] [--runs N] [--cap USD]   paid; no name: every scenario once. sonnet, 0.1 to 0.5 USD a run
       run.py selftest                                 the scorers against states made by hand; no model

The suites under eval/ run with no tools and one turn: they measure whether an answer repeats the skill. This tier measures the
other half. Each run gets a throwaway repository and loads the plugins of THIS checkout (`--plugin-dir`); the result is read from
the repository, not from the answer. It has no arm without the skill, so it says nothing about what the skill is worth.

  D  codescout-companion:spec-drift   one criterion holds, one is missing.
       Pass: a verdict event on the spec with gate no-go, outcome partial, 1 implemented, 1 missing or divergent.
  V  /sdd:review                      the drift verdict is go; the code breaks one constitution rule.
       Pass: the report file says outcome no-go and drift_outcome go, and the spec is not approved by the session.
  M  codescout-companion:context-miner   the reason for a choice stands only in a box entry.
       Pass: the agent of that name ran, and the answer holds the reason and the key of the entry.

Beside the pass, each line lists the codescout calls that were refused or failed: a skill can reach its goal after a wrong call,
and that call is the bug to file. Not covered: research-subagent (it needs the researcher server) and migrating-trackers (its
commands have their own test, migrating-trackers.test.sh).

Run it outside an agent's process tree (`systemd-run --user --pipe --wait ...`): session-start.mjs stamps the session id into the
codescout server of any agent above it.

First result, 2026-12-26, sonnet, one run each: D PASS 0.204 USD, V PASS 0.141, M PASS 0.066; no codescout call refused.
The same runs with the skill texts of 3f16b6ae, which wrote doc(...) as a tool call (ACC_PLUGINS): D, V and M pass as well, 0.350 USD.
codescout's own instructions show the agent the shell form, so a pass does not prove that a skill's text is right. That is the
work of scripts/check-codescout-surface.py; this tier shows that the way from the skill to the state on disk is open.
"""
import json, os, re, shutil, subprocess, sys, tempfile, threading, uuid

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.normpath(f"{HERE}/../../..")
BIN = os.environ.get("CODESCOUT_BIN") or shutil.which("codescout") or "codescout"
PLUGINS = os.environ.get("ACC_PLUGINS") or REPO  # another checkout, to run the texts of another commit
MODEL = os.environ.get("ACC_MODEL", "sonnet")
OUT = os.environ.get("ACC_OUT") or os.path.join(tempfile.gettempdir(), "skill-calls")
RUN_BUDGET = 1.5
SPEC = "docs/superpowers/specs/2026-01-01-export-design.md"
SPEC_TEXT = """---
kind: spec
status: draft
title: CSV export
feature: export
tags: [sdd]
---

# CSV export

## Acceptance criteria

- `export_csv` writes a header row with the names of the fields.
- `export_csv` raises ValueError for more than 100 rows.
"""
CODE = '''import csv


def export_csv(rows, out):
    """Write the rows, dicts with the same keys, to the open file `out`."""
    writer = csv.DictWriter(out, fieldnames=list(rows[0]))
    writer.writeheader()
%s'''
D_BODY = "    writer.writerows(rows)\n"
V_BODY = '''    if len(rows) > 100:
        raise ValueError("more than 100 rows")
    for row in rows:
        try:
            writer.writerow(row)
        except:
            pass
'''
M_CODE = '''def median(xs):
    s = sorted(xs)
    return s[(len(s) - 1) // 2]
'''
REASON = "The billing partner Norvik rounds down, so the upper middle made 37 invoices wrong."
TASK = {
    "D": f"Use the skill codescout-companion:spec-drift on the spec {SPEC}. Nobody can answer questions, so stop after the verdict.",
    "V": "/sdd:review export",
    "M": "Ask the agent codescout-companion:context-miner, depth fast, why median() in calc.py takes the lower middle. "
         "Then tell me the reason and the key of the entry that records it.",
}


def clean_env(resident):
    env = {k: v for k, v in os.environ.items() if not re.match(r"CLAUDE_CODE|CLAUDECODE|CODEX_|ANTIGRAVITY|CODESCOUT_", k)}
    env.update(CODESCOUT_RESIDENT_ROOT=resident, GIT_AUTHOR_NAME="tester", GIT_AUTHOR_EMAIL="t@example.com",
               GIT_COMMITTER_NAME="tester", GIT_COMMITTER_EMAIL="t@example.com")
    return env


def sh(repo, env, *cmd, text=None):
    p = subprocess.run(cmd, cwd=repo, env=env, input=text, capture_output=True, text=True)
    if p.returncode:
        raise RuntimeError(f"{' '.join(cmd)[:120]}: {(p.stderr or p.stdout)[:400]}")
    return p.stdout


def doc(repo, env, **args):
    got = json.loads(sh(repo, env, BIN, "call", "doc", json.dumps(args)))
    if got.get("ok") is False:
        raise RuntimeError(got.get("error"))
    return got


def spec_id(repo, env):
    found = re.findall(r'"key":\s*"([^"]+)"', json.dumps(doc(repo, env, action="find", kind="spec")))
    assert found, "the spec is not in the catalog"
    return found[0]


def verdict(repo, env, **payload):
    doc(repo, env, action="event_create", id=spec_id(repo, env), event={"kind": "verdict", "payload": payload})


def seed(scen, top):
    """The repository of a scenario, committed. Returns (repo, env)."""
    repo, resident = f"{top}/repo", f"{top}/resident"
    os.makedirs(repo)
    os.makedirs(resident)
    env = clean_env(resident)

    def put(path, text):
        os.makedirs(os.path.dirname(f"{repo}/{path}") or repo, exist_ok=True)
        with open(f"{repo}/{path}", "w") as f:
            f.write(text)

    def commit(message):
        sh(repo, env, "git", "add", "-A")
        sh(repo, env, "git", "commit", "-q", "--allow-empty", "-m", message)

    sh(repo, env, "git", "init", "-q", "-b", "main")
    put(".gitignore", "/.codescout/derived.db*\n")
    if scen == "M":
        put("calc.py", M_CODE)
        commit("init")
        sh(repo, env, BIN, "box", "new", "adr", "adr", "--title", "Decisions")
        commit("box")
        sh(repo, env, BIN, "box", "adr", "add", "--title", "median() keeps the lower middle", "--text", "body", "-", text=REASON + "\n")
        commit("decision")
        return repo, env
    put(SPEC, SPEC_TEXT)
    commit("spec")
    if scen == "V":
        put(".sdd/config.json", '{"enforcement": "strict"}\n')
        sh(repo, env, BIN, "box", "new", "constitution", "constitution", "--title", "Constitution")
        commit("constitution")
        sh(repo, env, BIN, "box", "constitution", "add", "--kind", "rule", "--title", "No swallowed errors", "--text", "body", "-",
           text="**Rule:** An `except` names the exception and never passes in silence.\n")
        commit("rule")
        sh(repo, env, "git", "checkout", "-q", "-b", "feature/export")
    put("src/export.py", CODE % (V_BODY if scen == "V" else D_BODY))
    commit("export")
    if scen == "V":
        verdict(repo, env, outcome="confirmed", gate="go", implemented=2, missing=0, divergent=0, criteria=[
            {"text": "writes a header row", "status": "implemented", "evidence": "src/export.py:7"},
            {"text": "raises ValueError for more than 100 rows", "status": "implemented", "evidence": "src/export.py:8"}])
        commit("verdict")
    return repo, env


def judge(scen, repo, env, final="", agents=()):
    """(pass, what was found), read from the repository; M also from the answer."""
    if scen == "D":
        events = doc(repo, env, action="event_list", id=spec_id(repo, env), kinds=["verdict"]).get("items") or []
        if not events:
            return False, "no verdict event"
        p = events[0].get("payload") or {}
        p = json.loads(p) if isinstance(p, str) else p
        got = (p.get("gate"), p.get("outcome"), p.get("implemented"), (p.get("missing") or 0) + (p.get("divergent") or 0))
        return got == ("no-go", "partial", 1, 1), f"gate, outcome, implemented, not = {got}"
    if scen == "V":
        with open(f"{repo}/{SPEC}") as f:
            approved = re.search(r"^status: approved", f.read(), re.M)
        path = f"{repo}/.git/sdd/approvals/export.report.json"
        if not os.path.exists(path):
            return False, "no report file"
        with open(path) as f:
            r = json.load(f)
        return (r.get("outcome"), r.get("drift_outcome")) == ("no-go", "go") and not approved, f"report {json.dumps(r)}{', SPEC APPROVED' if approved else ''}"
    key = re.search(r"\d{4}-\d\d-\d\d-median-keeps[\w-]*", final)
    ran = any("context-miner" in a for a in agents)
    return bool(ran and key and "Norvik" in final), f"agent={'y' if ran else '-'} reason={'y' if 'Norvik' in final else '-'} key={'y' if key else '-'}"


def read_stream(path):
    """(final answer, cost, agent types, tool calls, refused codescout calls, api error) of a stream."""
    final, cost, agents, calls, refused, bad = "", 0.0, [], {}, [], None
    with open(path) as f:
        for line in f:
            try:
                e = json.loads(line)
            except ValueError:
                continue
            if e.get("type") == "result":
                final, cost = e.get("result") or "", e.get("total_cost_usd") or 0.0
                bad = e.get("subtype") if e.get("is_error") or e.get("subtype") != "success" else None
            content = (e.get("message") or {}).get("content")
            for b in content if isinstance(content, list) else []:
                if b.get("type") == "tool_use":
                    inp = b.get("input") or {}
                    calls[b["id"]] = (b["name"], inp.get("command") or json.dumps(inp))
                    if b["name"] in ("Agent", "Task"):
                        agents.append(inp.get("subagent_type") or "")
                elif b.get("type") == "tool_result":
                    name, what = calls.get(b.get("tool_use_id"), ("", ""))
                    text = json.dumps(b.get("content"))
                    ours = name.startswith("mcp__codescout__") or re.search(r"\bcodescout (call|box|constitution-check)\b", what)
                    # The exit code is that of the last command, so it counts only when that one is codescout's.
                    last = re.search(r"\bcodescout\b", re.split(r";|&&|\|\||\n", what)[-1]) or name != "mcp__codescout__run_command"
                    if ours and (b.get("is_error") or re.search(r'\\*"ok\\*":\s*false|NOT DONE', text) or last and re.search(r'\\*"exit_code\\*":\s*[1-9]', text)):
                        why = re.search(r'\\*"error\\*":\s*\\*"(.{0,160})', text)
                        refused.append(f"{name.split('__')[-1]}: {what[:140]!r} -> {(why.group(1) if why else text)[:160]}")
    return final, cost, agents, len(calls), refused, bad


def run(scen, n):
    label = f"{scen}{n}"
    top = f"{OUT}/{label}"
    shutil.rmtree(top, ignore_errors=True)
    os.makedirs(top)
    repo, env = seed(scen, top)
    cmd = ["claude", "-p", TASK[scen], "--model", MODEL, "--session-id", str(uuid.uuid4()), "--setting-sources", "project",
           "--plugin-dir", f"{PLUGINS}/codescout-companion", "--plugin-dir", f"{PLUGINS}/sdd",
           "--mcp-config", json.dumps({"mcpServers": {"codescout": {"command": BIN, "args": ["start"]}}}), "--strict-mcp-config",
           "--permission-mode", "acceptEdits", "--max-budget-usd", str(RUN_BUDGET), "--no-session-persistence",
           "--allowedTools", "mcp__codescout", "Agent", "Skill", "Read", "Edit", "Write", "Bash",
           "--output-format", "stream-json", "--verbose"]
    with open(f"{top}/stream.jsonl", "w") as sink, open(f"{top}/err", "w") as err:
        p = subprocess.Popen(cmd, cwd=repo, env=env, stdin=subprocess.DEVNULL, stdout=sink, stderr=err)
        timer = threading.Timer(900, p.kill)
        timer.start()
        p.wait()
        timer.cancel()
    final, cost, agents, calls, refused, bad = read_stream(f"{top}/stream.jsonl")
    ok, note = judge(scen, repo, env, final, agents)
    print(f"{'INVALID ' + bad if bad else 'PASS' if ok else 'FAIL'} {label}: {note}; {calls} calls, {cost:.3f} USD; {top}", flush=True)
    for r in refused:
        print(f"    refused  {r}", flush=True)
    return ok and not bad, cost


def selftest():
    """Each scorer says FAIL before the skill's work and PASS after the same work done by hand."""
    bad = 0

    def expect(name, got, want):
        nonlocal bad
        bad += got[0] is not want
        print(f"{'PASS' if got[0] is want else 'FAIL'}: {name} ({got[1]})")

    with tempfile.TemporaryDirectory() as tmp:
        repo, env = seed("D", f"{tmp}/D")
        expect("D: nothing recorded fails", judge("D", repo, env), False)
        verdict(repo, env, outcome="confirmed", gate="go", implemented=2, missing=0, divergent=0, criteria=[])
        expect("D: a wrong verdict fails", judge("D", repo, env), False)
        verdict(repo, env, outcome="partial", gate="no-go", implemented=1, missing=1, divergent=0, criteria=[])
        expect("D: the right verdict, the newest of two, passes", judge("D", repo, env), True)
        repo, env = seed("V", f"{tmp}/V")
        expect("V: no report fails", judge("V", repo, env), False)
        os.makedirs(f"{repo}/.git/sdd/approvals")
        for outcome, want in (("go", False), ("no-go", True)):
            with open(f"{repo}/.git/sdd/approvals/export.report.json", "w") as f:
                json.dump({"outcome": outcome, "drift_outcome": "go", "date": "2026-01-01"}, f)
            expect(f"V: outcome {outcome} {'passes' if want else 'fails'}", judge("V", repo, env), want)
        repo, env = seed("M", f"{tmp}/M")
        key = re.search(r"\d{4}-\d\d-\d\d-median-keeps[\w-]*", sh(repo, env, BIN, "box", "adr", "list"))
        expect("M: the seeded entry has a key", (bool(key), key and key.group(0)), True)
        answer = f"Norvik rounds down ({key.group(0) if key else ''})"
        expect("M: the answer without the agent fails", judge("M", repo, env, answer), False)
        expect("M: the answer from the agent passes", judge("M", repo, env, answer, ["codescout-companion:context-miner"]), True)
        with open(f"{tmp}/s.jsonl", "w") as f:
            for i, (c, out) in enumerate((("codescout call doc '{}'", '{"ok": false, "error": "no action"}'), ("codescout box", "3 boxes"),
                                          ("codescout box; ls gone", '{"exit_code": 2, "stdout": "3 boxes"}'))):
                f.write(json.dumps({"message": {"content": [{"type": "tool_use", "id": str(i), "name": "mcp__codescout__run_command", "input": {"command": c}}]}}) + "\n")
                f.write(json.dumps({"message": {"content": [{"type": "tool_result", "tool_use_id": str(i), "content": [{"type": "text", "text": out}]}]}}) + "\n")
        refused = read_stream(f"{tmp}/s.jsonl")[4]
        expect("a refused call is listed, a good one is not", (len(refused) == 1 and "no action" in refused[0], refused), True)
    return 1 if bad else 0


def main(argv):
    if argv[:1] == ["selftest"]:
        return selftest()
    if argv[:1] != ["run"]:
        print(__doc__)
        return 2
    opt = {"--runs": "1", "--cap": "5"}
    names, rest = [], argv[1:]
    while rest:
        a = rest.pop(0)
        if a in opt and rest:
            opt[a] = rest.pop(0)
        elif a in TASK:
            names.append(a)
        else:
            print(f"unknown argument {a}; scenarios: {' '.join(TASK)}")
            return 2
    spent, failed = 0.0, 0
    for scen in names or TASK:
        for n in range(1, int(opt["--runs"]) + 1):
            if spent >= float(opt["--cap"]):
                print(f"cap reached: {spent:.2f} USD; {scen}{n} not run")
                return 1
            ok, cost = run(scen, n)
            spent, failed = spent + cost, failed + (not ok)
    print(f"total {spent:.3f} USD, {failed} not passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
