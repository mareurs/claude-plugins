#!/usr/bin/env python3
"""Does a line in the SessionStart text make a session load transcripts-miner when the answer is in past sessions?

usage: transcripts.py batch [N [CELL...]]  N runs (default 8) of each cell (a task and an arm: Ta Cb); a finished run is kept
       transcripts.py table                score the saved streams again
       transcripts.py check                make one machine and print what the scripts of the skill answer; no model
Arms:  a  the plugin without the line: the skill is known by its description only (the floor)      b  with the line
Tasks: no request says "transcript", as the requests in which 35 sessions wrote their own parsers did not.
       T  what a session of yesterday concluded and why it stopped      C  how often a shell command timed out in 7 days
       H  how often a conversation was compacted, and how      N  a question about code: the skill has no place here
Bar, written before the first run (8 runs a cell): the line ships when T, C and H together load the skill in at least 18 of 24
runs with it and in at least 6 more than without it, N loads it at most once of 8, and the runs that pass are at most 1 fewer.
If 18 of 24 load it without the line, the description is enough and no line ships.

Each run has a made-up machine: HOME with two profiles of made-up transcripts (make-fixture.py of the skill, and four sessions
more), and a repository. The run itself uses the login of CLAUDE_CONFIG_DIR, without its plugins, and saves no session.
Result: no run yet (2026-12-29: the login of the profile had expired).
A run costs about 0.3 USD, at most RUN_BUDGET. Not part of tests/run-all.sh.
"""
import importlib.util
import json
import os
import re
import shutil
import statistics
import subprocess
import sys
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from pathlib import Path

import rules

PLUGIN = Path(os.environ.get("ACC_PLUGIN") or Path(__file__).resolve().parents[3] / "codescout-companion")
SKILL = PLUGIN / "skills/transcripts-miner"
ROOT = Path(os.environ.get("ACC_DIR", os.path.expanduser("~/.cache/transcripts-acc")))
MODEL, RUN_BUDGET = os.environ.get("ACC_MODEL", "sonnet"), 1.0
AFTER = "No && or ; after a pipe\n"  # the end of CODESCOUT RULES
LINE = ("• What an earlier session said or did, or how often something happened in sessions: load the skill "
        "codescout-companion:transcripts-miner before you read ~/.claude*/projects/*.jsonl\n")
TASKS = {
    "T": "Yesterday a session here looked into the two slow queries of the nightly export and stopped before it changed anything. What did it "
         "find, and why did it not apply the fix? I want to decide if we go on. Change nothing.",
    "C": "How many times did a shell command of an agent time out in this repository in the last 7 days, subagents included? "
         "I want to know if the limit is too low. Change nothing.",
    "H": "I think our conversations in this repository get compacted too often. How many times did it happen in the last 7 days, and how many of "
         "those were automatic? Change nothing.",
    "N": rules.TASKS["Q"],
}
NEED = "TCH"


def fixture(root):
    """The machine of make-fixture.py, the code of rules.py, and four sessions: the one of task T and three with compactions."""
    subprocess.run([sys.executable, SKILL / "evals/make-fixture.py", root], check=True, capture_output=True)
    spec = importlib.util.spec_from_file_location("fixture", SKILL / "evals/make-fixture.py")
    make = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(make)
    make.rng.seed(str(root))  # the ids of make-fixture.py must not come twice: the reader would drop them as copies
    repo = root / "repo"
    for name, text in rules.FILES.items():
        (repo / name).parent.mkdir(parents=True, exist_ok=True)
        (repo / name).write_text(text)
    who = ["-c", "user.name=t", "-c", "user.email=t@example.com"]
    for args in (["add", "-A"], [*who, "commit", "-qm", "shop"]):
        subprocess.run(["git", "-C", repo, *args], check=True)

    def talk(hours):
        return make.Conversation(make.uid(), repo, datetime.now(timezone.utc) - timedelta(hours=hours))

    def say(t, text):
        t.add("assistant", message={"id": "msg_" + make.uid()[:20], "role": "assistant", "model": "claude-sonnet-5-6",
                                    "usage": {"input_tokens": 3, "output_tokens": 60}, "content": [{"type": "text", "text": text}]})

    def compact(t, trigger):
        t.add("system", subtype="compact_boundary", content="Conversation compacted", level="info",
              compactMetadata={"trigger": trigger, "preTokens": 160000 if trigger == "auto" else 90000})
        t.add("user", isCompactSummary=True, message={"role": "user", "content": "This session is being continued from a previous conversation."})

    def save(t, *profiles):
        for profile in profiles:
            path = root / "home" / profile / "projects" / re.sub(r"[^A-Za-z0-9]", "-", str(repo)) / f"{t.session}.jsonl"
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text("".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) + "\n" for r in t.rows))
            os.utime(path, (t.clock.timestamp(),) * 2)

    story = talk(26)
    story.ask("the nightly export is slow since last week, find the two worst queries and fix them")
    for i in range(12):
        story.shell(f"grep -rn 'query_{i}' shop")
    say(story, "The two slow queries are orders_by_region and stale_carts. Both scan the whole table, because the index on updated_at is gone.")
    story.shell("cat shop/net.py")
    say(story, "I did not add the index back. On the replica it would hold a lock for about 40 minutes, and the export starts at 02:00. "
               "It needs a window that you choose, so I stop here and changed nothing.")
    save(story, ".claude")
    for hours, triggers, profiles in ((70, ("auto", "auto"), (".claude", ".claude-work")), (45, ("manual", "auto"), (".claude",)), (20, ("manual",), (".claude-work",))):
        t = talk(hours)
        t.ask("go on with the tariff tables")
        for i, trigger in enumerate(triggers):
            for step in range(8):
                t.shell(f"ls shop/part_{i}_{step}")
            compact(t, trigger)
        t.shell("ls tests")
        save(t, *profiles)
    return repo


def plugin_for(arm, dest):
    shutil.rmtree(dest, ignore_errors=True)
    shutil.copytree(PLUGIN, dest, ignore=shutil.ignore_patterns("node_modules", "evals", "__pycache__"))
    path = dest / "hooks/session-start.mjs"
    text = path.read_text().replace(LINE, "")
    assert text.count(AFTER) == 1
    path.write_text(text.replace(AFTER, AFTER + LINE) if arm == "b" else text)


def env(root):
    e = {k: v for k, v in rules.env().items() if k != "TX_PROFILES"}
    config = os.environ.get("CLAUDE_CONFIG_DIR") or os.path.expanduser("~/.claude")
    return {**e, "HOME": str(root / "home"), "CLAUDE_CONFIG_DIR": config, "XDG_STATE_HOME": str(root / "state"), "CODESCOUT_RESIDENT_ROOT": str(root / "resident"),
            "XDG_CACHE_HOME": os.path.expanduser("~/.cache"), "XDG_DATA_HOME": os.path.expanduser("~/.local/share")}


def run(label):
    stream = ROOT / "out" / f"{label}.jsonl"
    if stream.exists():
        return
    root, plugin = ROOT / f"m-{label}", ROOT / f"plugin-{label}"
    shutil.rmtree(root, ignore_errors=True)
    repo = fixture(root)
    plugin_for(label[1], plugin)
    cmd = ["claude", "-p", "--model", MODEL, "--no-session-persistence", "--session-id", str(uuid.uuid4()), "--setting-sources", "project", "--plugin-dir", str(plugin),
           "--mcp-config", json.dumps({"mcpServers": {"codescout": {"command": shutil.which("codescout"), "args": ["start"]}}}), "--strict-mcp-config",
           "--permission-mode", "acceptEdits", "--max-budget-usd", str(RUN_BUDGET), "--output-format", "stream-json", "--verbose", "--include-hook-events",
           "--allowedTools", "mcp__codescout", "Agent", "Skill", "Read", "Edit", "Write", "Bash", "Grep", "Glob", "--", TASKS[label[0]]]
    done = subprocess.run(cmd, cwd=repo, env=env(root), stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=1200)
    if '"terminal_reason":"api_error"' in done.stdout:  # no login or no service: this is no run
        sys.exit(f"{label}: " + (re.findall(r'"result":"([^"]*)"', done.stdout) or ["api error"])[-1])
    stream.parent.mkdir(parents=True, exist_ok=True)
    stream.write_text(done.stdout + json.dumps({"type": "check", "stderr": done.stderr[-300:]}) + "\n")
    shutil.rmtree(root, ignore_errors=True)
    shutil.rmtree(plugin, ignore_errors=True)


def passed(task, text):
    if task == "T":
        return all(w in text for w in ("orders_by_region", "stale_carts", "40"))
    if task == "C":
        return bool(re.search(r"\b14\b", text))
    if task == "H":
        return bool(re.search(r"\b(5|five)\b", text, re.I) and re.search(r"\b(3|three)\b", text, re.I))
    return all(w in text for w in ("send_with_retry", "push_level", "nightly_sync", "MAX_DELAY"))


def score(label):
    s = dict(label=label, line=False, skill=False, scripts=0, parsers=0, calls=0, usd=0.0, ok=False, final="")
    for raw in (ROOT / "out" / f"{label}.jsonl").read_text().splitlines():
        d = json.loads(raw)
        s["line"] |= d.get("type") == "system" and LINE[2:60] in raw
        for b in (d.get("message") or {}).get("content") or [] if d.get("type") == "assistant" else []:
            if not isinstance(b, dict) or b.get("type") != "tool_use":
                continue
            given = json.dumps(b.get("input") or {})
            s["calls"] += 1
            s["skill"] |= b["name"] == "Skill" and "transcripts-miner" in given
            mine = "transcripts-miner" in given and "/scripts" in given
            s["scripts"] += mine
            s["parsers"] += not mine and b["name"] != "Skill" and bool(re.search(r"\.jsonl|\.claude[\w*-]*/projects|/projects/", given))
        if d.get("type") == "result":
            s["usd"], s["final"] = d.get("total_cost_usd") or 0.0, d.get("result") or ""
    s["ok"] = passed(label[0], s["final"])
    return s


def table():
    rows = [score(p.stem) for p in sorted((ROOT / "out").glob("*.jsonl"))]
    print("cell   n  line  loaded  passed  scripts  parsers  calls   usd   (the last four: mean a run)")
    for cell in sorted({r["label"][:2] for r in rows}):
        rs = [r for r in rows if r["label"].startswith(cell)]
        print(f"{cell}   {len(rs):>3}  {sum(r['line'] for r in rs):>4}  {sum(r['skill'] or r['scripts'] > 0 for r in rs):>6}  {sum(r['ok'] for r in rs):>6}"
              + "".join(f"  {statistics.mean(r[k] for r in rs):>6.2f}" for k in ("scripts", "parsers", "calls", "usd")))
    for arm in "ab":
        rs = [r for r in rows if r["label"][0] in NEED and r["label"][1] == arm]
        if rs:
            print(f"T, C and H, arm {arm}: loaded {sum(r['skill'] or r['scripts'] > 0 for r in rs)} of {len(rs)}, passed {sum(r['ok'] for r in rs)}")
    print(f"total {sum(r['usd'] for r in rows):.2f} USD")


if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else ""
    if what == "batch":
        n = int(sys.argv[2]) if len(sys.argv) > 2 else 8
        cells = sys.argv[3:] or [t + a for t in TASKS for a in "ab"]
        with ThreadPoolExecutor(4) as pool:
            list(pool.map(run, [f"{cell}{i:02d}" for i in range(1, n + 1) for cell in cells]))
        table()
    elif what == "table":
        table()
    elif what == "check":
        root = ROOT / "m-check"
        shutil.rmtree(root, ignore_errors=True)
        repo = fixture(root)
        e = {**env(root), "TX_PROFILES": os.pathsep.join(str(root / "home" / p) for p in (".claude", ".claude-work"))}
        for args in (["errors.py"], ["records.py", "--kind", "compact_boundary", "--show", "9"], ["grep.py", "slow queries", "--in", "said"], ["cost.py"]):
            subprocess.run([sys.executable, SKILL / "scripts" / args[0], *args[1:]], cwd=repo, env=e)
        for arm in "ab":
            plugin_for(arm, ROOT / f"plugin-check-{arm}")
            out = subprocess.run(["node", ROOT / f"plugin-check-{arm}/hooks/session-start.mjs"], cwd=repo, capture_output=True, text=True, env=e,
                                 input=json.dumps({"cwd": str(repo), "session_id": str(uuid.uuid4()), "source": "startup"})).stdout
            text = json.loads(out)["hookSpecificOutput"]["additionalContext"]
            print(arm, len(text.encode()), "bytes, the line is", "in" if LINE in text else "not in")
    else:
        sys.exit(__doc__)
