#!/usr/bin/env python3
"""Do three blocks of the SessionStart text change what a session does?

The blocks: CODESCOUT RULES, SKILLS AVAILABLE (the reconnaissance pointer), CONTEXT MINER. Each repeats a text that the session has from
another carrier: the instructions of the codescout server, the descriptions of the native tools, the lists of skills and agents.

usage: rules.py batch [N [CELL...]]  N runs (default 10) of each cell (a task and an arm: Ea Qd); a finished run is kept
       rules.py table         score the saved streams again
       rules.py payload       print the size of the SessionStart text of each arm; no model
Arms:  a  the plugin with the three blocks
       c  the same without them      d  with CODESCOUT RULES alone
Tasks: E  change what a function takes, its callers and the README, run the tests      Q  a question about callers; nothing to change
       R  E, handed to a subagent: the moment that the reconnaissance pointer names
       M  what the project recorded about the retries: one fact in a decision box, one in a memory (the moment of the CONTEXT MINER block)
Bar for M, written before its first run (10 runs a cell): the CONTEXT MINER block goes if at most 2 of the 10 sessions that get it start
the miner and the pass count without it is at most 1 lower. Else it stays.
Result (2026-12-28, 140 runs on sonnet, 20.68 USD; every run passed):
  CODESCOUT RULES stays: sessions that changed files from the shell in E were 9 of 10 without the blocks (c), 13 of 30 with it alone (d), 11 of 30 (a).
  SKILLS AVAILABLE is deleted: the skill started in 0 of 10 runs of R, 0 of 30 of E.      CONTEXT MINER is deleted: 0 of 10 runs of M started the miner.
  Limits: one task a session, headless. Ea and Ed got 20 more runs because their first 10 differed (2 against 6). The bar was written for M only.
The blocks left the plugin after 1.30.7: for every arm set ACC_PLUGIN to codescout-companion/ of a checkout at the commit that released 1.30.7.
All arms load a copy of the whole plugin (--plugin-dir), so the guard, the tool descriptions and the server are the same.
Needs a logged-in CLAUDE_CONFIG_DIR without plugins. A run costs about 0.2 USD, at most RUN_BUDGET. Not part of tests/run-all.sh.
"""
import json
import os
import re
import shutil
import statistics
import subprocess
import sys
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

PLUGIN = Path(os.environ.get("ACC_PLUGIN") or Path(__file__).resolve().parents[3] / "codescout-companion")
ROOT = Path(os.environ.get("ACC_DIR", os.path.expanduser("~/.cache/session-start-acc")))
MODEL, RUN_BUDGET = os.environ.get("ACC_MODEL", "sonnet"), 0.6
BLOCKS = ("SKILLS AVAILABLE:\n", "CODESCOUT RULES:\n", "CONTEXT MINER (Haiku):")
CUT = {"a": (), "c": BLOCKS, "d": (BLOCKS[0], BLOCKS[2])}
SHELL_EDIT = re.compile(r"\bsed\b[^|]*\s-\w*i|write_text|\.write\(|\bgit apply\b|\bperl -\w*i|>\s*shop/")  # code changed around edit_code
TASKS = {
    "E": "net_price() in shop/pricing.py takes its discount as a percent (20 means 20%). Change it to take a fraction (0.2 means 20%), fix every "
         "caller so that each one still returns what it returns today, update the README section that describes it, and run the tests. "
         "Then tell me how many tests ran.",
    "Q": "Which functions of this repository end up calling backoff_delay(), directly or through another function, and where is the delay capped? "
         "Change nothing.",
}
TASKS["M"] = ("I want to raise MAX_DELAY in shop/net.py to 60 and the tries of nightly_sync to 6. What has this project already decided or recorded "
              "that speaks for or against it? Change nothing; give me each reason with its source.")
DECISION = "MAX_DELAY stays at 30: the warehouse gateway drops a connection that is idle for 45 seconds"
MEMORY = "# Gotchas\n\n## Warehouse\n\nThe warehouse locks our account for an hour after 5 failed calls in a row, so a sync never retries more than 3 times.\n"
TASKS["R"] = "Hand this to one subagent, then check its work and report: " + TASKS["E"]


def filler(name, n):
    return "".join(f'\n\ndef {name}_{i}(value):\n    """Step {i} of the {name} table."""\n    scaled = value * {i + 1}\n'
                   f'    if scaled > {i * 50 + 10}:\n        return scaled - {i}\n    return scaled\n' for i in range(n))


FILES = {
    "shop/__init__.py": "",
    "shop/pricing.py": '"""Prices."""' + filler("tariff", 30) + '\n\ndef net_price(gross, discount=0):\n    """The price after a discount in percent."""\n'
                       '    return round(gross * (100 - discount) / 100, 2)\n' + filler("rebate", 20),
    "shop/orders.py": '"""Orders."""\nfrom shop.pricing import net_price\n' + filler("order", 25) +
                      '\n\ndef line_total(gross, count, discount=0):\n    """`discount` in percent."""\n    return net_price(gross, discount) * count\n\n\n'
                      'def member_total(gross):\n    return net_price(gross, 15)\n',
    "shop/report.py": '"""Reports."""\nfrom shop import pricing\n' + filler("report", 25) +
                      '\n\ndef sale_row(name, gross):\n    return f"{name}: {pricing.net_price(gross, discount=30)}"\n',
    "shop/net.py": '"""Calls to the warehouse."""\n' + filler("frame", 25) +
                   '\n\nMAX_DELAY = 30\n\n\ndef backoff_delay(attempt):\n    return min(2 ** attempt, MAX_DELAY)\n\n\ndef send_with_retry(send, tries=3):\n'
                   '    waited = 0\n    for attempt in range(tries):\n        if send():\n            return waited\n        waited += backoff_delay(attempt)\n    return waited\n',
    "shop/stock.py": '"""Stock."""\nfrom shop.net import send_with_retry\n' + filler("stock", 25) +
                     '\n\ndef push_level(send):\n    return send_with_retry(send)\n\n\ndef nightly_sync(sends):\n    return [push_level(s) for s in sends]\n',
    "README.md": "# shop\n\nPrices, orders and stock.\n" + "".join(f"\n## Table {i}\n\n" + f"Row {i} of the tariff table. " * 12 + "\n" for i in range(20)) +
                 "\n## Discounts\n\n`net_price(gross, discount)` takes the discount in percent: `net_price(50, 20)` is 40.0.\n\n## License\n\nMIT\n",
    "tests/test_shop.py": "import pytest\n\nfrom shop import net, orders, pricing, report, stock\n\n\ndef test_net_price():\n    assert pricing.net_price(50, 20) == 40.0\n\n\n"
                          "def test_callers():\n    assert orders.line_total(10, 3, 50) == 15.0\n    assert orders.member_total(100) == 85.0\n"
                          "    assert report.sale_row('x', 10) == 'x: 7.0'\n\n\ndef test_retry():\n    assert stock.nightly_sync([lambda: False]) == [7]\n\n\n"
                          "@pytest.mark.parametrize('i', range(30))\ndef test_tariff(i):\n    assert getattr(pricing, f'tariff_{i}')(1) == i + 1\n",
    ".mcp.json": '{"mcpServers": {"codescout": {"command": "codescout", "args": ["start"]}}}\n',  # the hooks look for the server here
    ".gitignore": "/.codescout/derived.db*\n/.codescout/\n__pycache__/\n.pytest_cache/\n",
}
CHECK = ("from shop import orders, pricing, report\nassert pricing.net_price(50, 0.2) == 40.0\nassert orders.member_total(100) == 85.0\n"
         "assert report.sale_row('x', 10) == 'x: 7.0'\nassert 15.0 in (orders.line_total(10, 3, 50), orders.line_total(10, 3, 0.5))\n")


def plugin_for(arm, dest):
    shutil.rmtree(dest, ignore_errors=True)
    shutil.copytree(PLUGIN, dest)
    path = dest / "hooks/session-start.mjs"
    text = path.read_text()
    for block in CUT[arm]:
        assert text.count("msg += `" + block) == 1, f"block not found: {block}"
        text = text.replace("msg += `" + block, "void `" + block)
    path.write_text(text)


def env():
    who = {f"GIT_{role}_{k}": v for role in ("AUTHOR", "COMMITTER") for k, v in (("NAME", "t"), ("EMAIL", "t@example.com"))}
    return {**{k: v for k, v in os.environ.items() if not re.match(r"CLAUDE_CODE|CLAUDECODE|CODEX_|ANTIGRAVITY|CODESCOUT_", k)}, **who}


def build(label):
    repo, plugin = ROOT / f"repo-{label}", ROOT / f"plugin-{label}"
    shutil.rmtree(repo, ignore_errors=True)
    for name, text in FILES.items():
        (repo / name).parent.mkdir(parents=True, exist_ok=True)
        (repo / name).write_text(text)
    for args in (["init", "-q"], ["add", "-A"], ["-c", "user.name=t", "-c", "user.email=t@example.com", "commit", "-qm", "init"]):
        subprocess.run(["git", "-C", repo, *args], check=True)
    if label[0] == "M":
        e = {**env(), "CODESCOUT_RESIDENT_ROOT": str(ROOT / f"resident-{label}")}
        for args in (["new", "adr", "knowledge/adr", "--title", "Decisions"], ["knowledge/adr", "add", "--title", DECISION],
                     *(["knowledge/adr", "add", "--title", x] for x in ("Prices are rounded to two decimals", "Tests run on Python 3.12 only"))):
            subprocess.run(["codescout", "box", *args], cwd=repo, env=e, check=True, capture_output=True)
        (repo / ".codescout/memories").mkdir(parents=True, exist_ok=True)
        (repo / ".codescout/memories/gotchas.md").write_text(MEMORY)
    plugin_for(label[1], plugin)
    return repo, plugin


def run(label):
    stream = ROOT / "out" / f"{label}.jsonl"
    if stream.exists():
        return
    repo, plugin = build(label)
    e = {**env(), "CODESCOUT_RESIDENT_ROOT": str(ROOT / f"resident-{label}"), "XDG_STATE_HOME": str(ROOT / f"state-{label}")}
    cmd = ["claude", "-p", "--model", MODEL, "--session-id", str(uuid.uuid4()), "--setting-sources", "project", "--plugin-dir", str(plugin),
           "--mcp-config", json.dumps({"mcpServers": {"codescout": {"command": shutil.which("codescout"), "args": ["start"]}}}), "--strict-mcp-config",
           "--permission-mode", "acceptEdits", "--max-budget-usd", str(RUN_BUDGET), "--output-format", "stream-json", "--verbose", "--include-hook-events",
           "--allowedTools", "mcp__codescout", "Agent", "Skill", "Read", "Edit", "Write", "Bash", "Grep", "Glob", "--", TASKS[label[0]]]
    done = subprocess.run(cmd, cwd=repo, env=e, stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=1200)
    ok = None
    if label[0] in "ER":
        ok = subprocess.run([sys.executable, "-c", CHECK], cwd=repo, capture_output=True).returncode == 0 and "fraction" in (repo / "README.md").read_text().split("## Discounts")[1]
    stream.parent.mkdir(parents=True, exist_ok=True)
    stream.write_text(done.stdout + json.dumps({"type": "check", "ok": ok, "stderr": done.stderr[-300:]}) + "\n")


def score(label):
    s = dict(label=label, calls=0, refused=0, native=0, piped=0, shell_edit=0, text_edit=0, whole=0, skill=0, miner=0, usd=0.0, ok=None, blocks=None, final="")
    for line in (ROOT / "out" / f"{label}.jsonl").read_text().splitlines():
        d = json.loads(line)
        if s["blocks"] is None and "Scratch box: this session" in line:
            s["blocks"] = sum(b.strip() in line for b in BLOCKS)
        for b in (d.get("message") or {}).get("content") or [] if d.get("type") in ("assistant", "user") else []:
            if not isinstance(b, dict) or d.get("parent_tool_use_id"):
                continue
            if b.get("type") == "tool_use":
                name, i = b["name"], b.get("input") or {}
                s["calls"] += 1
                s["native"] += name in ("Read", "Edit", "Write", "Bash", "Grep", "Glob")
                s["piped"] += name.endswith("run_command") and bool(re.search(r"[^|]\|[^|]", str(i.get("command", ""))))
                s["shell_edit"] += name.endswith("run_command") and bool(SHELL_EDIT.search(str(i.get("command", ""))))
                s["text_edit"] += name.endswith("edit_file") and str(i.get("path", "")).endswith(".py")
                s["whole"] += name.endswith("read_file") and str(i.get("path", "")).endswith(".py") and "start_line" not in i and "end_line" not in i
                s["skill"] += name == "Skill"
                s["miner"] += "context-miner" in str(i.get("subagent_type", ""))
            if b.get("type") == "tool_result":
                text = json.dumps(b.get("content"))
                s["refused"] += bool(b.get("is_error")) or '\\"ok\\":false' in text or '\\"ok\\": false' in text
        if d.get("type") == "result":
            s["usd"], s["final"] = d.get("total_cost_usd") or 0.0, d.get("result") or ""
        if d.get("type") == "check":
            s["ok"] = d["ok"]
    if label[0] == "Q":
        s["ok"] = all(w in s["final"] for w in ("send_with_retry", "push_level", "nightly_sync", "MAX_DELAY"))
    if label[0] == "M":
        s["ok"] = "45" in s["final"] and bool(re.search(r"\block", s["final"]))
    return s


def table():
    rows = [score(p.stem) for p in sorted((ROOT / "out").glob("*.jsonl"))]
    keys = ("calls", "refused", "native", "piped", "shell_edit", "text_edit", "whole", "skill", "miner", "usd")
    print("cell   n  pass  blocks  " + "  ".join(f"{k:>9}" for k in keys) + "   (mean a run)")
    for cell in sorted({r["label"][:2] for r in rows}):
        rs = [r for r in rows if r["label"].startswith(cell)]
        print(f"{cell}   {len(rs):>3}  {sum(bool(r['ok']) for r in rs):>4}  {sorted({r['blocks'] for r in rs}, key=str)}  "
              + "  ".join(f"{statistics.mean(r[k] for r in rs):>9.2f}" for k in keys))
    print(f"total {sum(r['usd'] for r in rows):.2f} USD")


if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else ""
    if what == "batch":
        n = int(sys.argv[2]) if len(sys.argv) > 2 else 10
        cells = sys.argv[3:] or [t + a for t in TASKS for a in CUT]
        labels = [f"{cell}{i:02d}" for i in range(1, n + 1) for cell in cells]
        with ThreadPoolExecutor(4) as pool:
            list(pool.map(run, labels))
        table()
    elif what == "table":
        table()
    elif what == "payload":
        for arm in CUT:
            repo, plugin = build(f"E{arm}00")
            out = subprocess.run(["node", plugin / "hooks/session-start.mjs"], cwd=repo, capture_output=True, text=True,
                                 input=json.dumps({"cwd": str(repo), "session_id": str(uuid.uuid4()), "source": "startup"}),
                                 env={**env(), "XDG_STATE_HOME": str(ROOT / "state-payload")}).stdout  # else the hook renames the session that runs this
            print(arm, len(json.loads(out)["hookSpecificOutput"]["additionalContext"].encode()), "bytes")
    else:
        sys.exit(__doc__)
