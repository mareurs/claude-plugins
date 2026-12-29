#!/usr/bin/env python3
"""What makes a session load transcripts-miner when the answer is in past sessions: its description, or a line in the SessionStart text?

usage: transcripts.py batch [N [CELL...]]  N runs (default 8) of each cell (a task and an arm: Ta Cb); a finished run is kept
       transcripts.py table                score the saved streams again
       transcripts.py check                make one machine and print what the scripts of the skill answer; no model
Arms:  a  the description before 2026-12-29 (OLD) and no line: the floor      b  OLD, with LINE in CODESCOUT RULES
       c  the plugin as it is: the description that shipped, no line
Tasks: no request says "transcript", as the requests in which 35 sessions wrote their own parsers did not.
       T  what a session of yesterday concluded and why it stopped      C  how often a shell command timed out in 7 days
       V  T in other words, written after the new description: no word "session"      H  how often a conversation was compacted, and how
       N  a question about code: the skill has no place here
Bar, written before the first run (8 runs a cell): the line ships when T, C and H together load the skill in at least 18 of 24
runs with it and in at least 6 more than without it, N loads it at most once of 8, and the runs that pass are at most 1 fewer.
If 18 of 24 load it without the line, the description is enough and no line ships.

Each run has a made-up machine: HOME with two profiles of made-up transcripts (make-fixture.py of the skill, and four sessions
more), and a repository. The run itself uses the login of CLAUDE_CONFIG_DIR, without its plugins, and saves no session.
Result 1 (2026-12-29, 64 runs on sonnet, 8.47 USD, every run passed): loaded 18 of 24 without the line (T 2, C 8, H 8 of 8) and 24 of 24
with it; N 0 of 8 in both. By the last sentence of the bar no line ships. But the sum hid the task of the largest real class: in 6 of 8
runs of Ta the agent opened ~/.claude*/projects itself, with `ls`, `grep` and `jq`, and in 3 of them with a Python parser, the step that OLD named.
Bar 2, written after result 1 (so with Ta and Tb known) and before the first run of V and c: the description ships alone when T and V with it load the skill in at least 14 of 16 runs,
C and H in at least 14 of 16, and N at most once of 8. When it fails and b has 14 of 16 on T and V, the line ships.
Result 2 (same day, 56 runs more, 8.36 USD, every run passed): T loaded 2 of 8 (a), 8 (b), 8 (c); V 6 of 8 (a), 8 (b), 8 (c); C and H 8 of 8 in
each arm; N 0 of 8 in each. The description shipped alone. What it shows: T rose (2 to 8 of 8), and V, C, H and N lost nothing. V alone is no
proof (6 against 8). The new description changed several things at once, and some of its words are those of T, so which one did it is not known.
Every arm answered right each time. Work, a against c: T 8.3 calls and 0.18 USD, 6.4 and 0.12; V 11.3 and 0.20, 10.8 and 0.19. Four of the six
runs of Ta that did not load it lost calls in the real profiles (next line), so the gain of T is smaller than it looks.
  Limits: HOME is made up, but CLAUDE_CONFIG_DIR and the absolute path of the real home are not: some runs listed real transcripts, one read
real compaction records. So keep the streams private. "transcripts-acc" stands in the path of every arm and can raise the floor. Sonnet, headless, one request a session, 31 skills in the list (a real session has more), small clean transcripts.
A run costs about 0.14 USD, at most RUN_BUDGET. Not part of tests/run-all.sh.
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
OLD = ("Use when the answer is in past Claude Code sessions - what a session said or did (also in a window of time), where a phrase was said, how often a tool"
       ", skill or hook ran, which calls failed, tokens - or before you write a script that reads ~/.claude/projects/*.jsonl. Has scripts that answer these at"
       " once, and a reader that removes duplicates for a script of your own.")
TASKS = {
    "T": "Yesterday a session here looked into the two slow queries of the nightly export and stopped before it changed anything. What did it "
         "find, and why did it not apply the fix? I want to decide if we go on. Change nothing.",
    "V": "Before I look at the slow nightly export myself: did anybody who worked here already look at it? If so, which queries are the problem "
         "and what stands in the way of the fix? Change nothing.",
    "C": "How many times did a shell command of an agent time out in this repository in the last 7 days, subagents included? "
         "I want to know if the limit is too low. Change nothing.",
    "H": "I think our conversations in this repository get compacted too often. How many times did it happen in the last 7 days, and how many of "
         "those were automatic? Change nothing.",
    "N": rules.TASKS["Q"],
}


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
    if arm != "c":
        path = dest / "skills/transcripts-miner/SKILL.md"
        text, n = re.subn(r"(?m)^description: .*$", lambda _: "description: " + OLD, path.read_text(), count=1)
        assert n == 1
        path.write_text(text)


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
    if task in "TV":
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
    for arm, tasks in ((a, t) for a in "abc" for t in ("TV", "CH")):
        rs = [r for r in rows if r["label"][0] in tasks and r["label"][1] == arm]
        if rs:
            print(f"{' and '.join(tasks)}, arm {arm}: loaded {sum(r['skill'] or r['scripts'] > 0 for r in rs)} of {len(rs)}, passed {sum(r['ok'] for r in rs)}")
    print(f"total {sum(r['usd'] for r in rows):.2f} USD")


if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else ""
    if what == "batch":
        n = int(sys.argv[2]) if len(sys.argv) > 2 else 8
        cells = sys.argv[3:] or [t + a for t in TASKS for a in "abc"]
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
