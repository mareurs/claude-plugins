"""Regression guard: buddy runs no LLM judge, whatever the old judge switches say.

The plan-drift judge and the codescout tool-usage judge are gone. This runs the
real hook dispatcher (hooks/hook_dispatch.py) with every old judge switch set to
"true" and a blocking verdict file on disk, and proves three things:

  - PostToolUse starts no subprocess at all (the judges were detached workers);
  - PreToolUse never blocks (the judge block was `exit 2`);
  - the statusline draws no verdict bubble from a verdict file.

A judge that comes back through any of those doors fails here.
"""
import json
import os
import subprocess
import sys
import time
from pathlib import Path

PLUGIN_ROOT = Path(__file__).parent.parent
DISPATCH = PLUGIN_ROOT / "hooks" / "hook_dispatch.py"

JUDGE_SWITCHES_ON = {
    "BUDDY_JUDGE_ENABLED": "true",
    "BUDDY_CS_JUDGE_ENABLED": "true",
    "BUDDY_JUDGE_BLOCK": "true",
    "BUDDY_JUDGE_INTERVAL": "1",
    "BUDDY_CS_JUDGE_INTERVAL": "1",
}

# Loaded by the dispatcher's interpreter at startup (PYTHONPATH): records every
# subprocess.Popen and starts nothing, so a returning judge cannot reach an LLM.
_SITECUSTOMIZE = """\
import json, os, subprocess

class _Recorded:
    pid = 0
    returncode = 0
    def wait(self, *a, **k):
        return 0
    def poll(self):
        return 0

def _popen(args, *a, **k):
    with open(os.environ["BUDDY_TEST_POPEN_LOG"], "a") as f:
        f.write(json.dumps(args if isinstance(args, list) else [str(args)]) + "\\n")
    return _Recorded()

subprocess.Popen = _popen
"""


def _run(tmp_path, event_name, event, extra_env=None):
    (tmp_path / ".git").mkdir(exist_ok=True)
    shim = tmp_path / "shim"
    shim.mkdir(exist_ok=True)
    (shim / "sitecustomize.py").write_text(_SITECUSTOMIZE)
    log = tmp_path / "popen.log"
    env = {
        **os.environ,
        **JUDGE_SWITCHES_ON,
        **(extra_env or {}),
        "PYTHONPATH": str(shim),
        "BUDDY_TEST_POPEN_LOG": str(log),
        "HOME": str(tmp_path),
    }
    event = {"cwd": str(tmp_path), "session_id": "no-judge", **event}
    result = subprocess.run(
        [sys.executable, str(DISPATCH), event_name],
        input=json.dumps(event),
        capture_output=True,
        text=True,
        env=env,
    )
    spawned = log.read_text().splitlines() if log.exists() else []
    return result, spawned


def test_post_tool_use_spawns_no_judge_with_every_switch_on(tmp_path):
    for i, event in enumerate((
        {"tool_name": "mcp__codescout__read_file", "tool_input": {"path": "a.py"}, "tool_response": {}},
        {"tool_name": "Edit", "tool_input": {"file_path": "a.py"}},
        {"tool_name": "Bash", "tool_input": {"command": "ls"}},
    )):
        for _ in range(3):  # past every interval the judges used
            result, spawned = _run(tmp_path, "post-tool-use", {"timestamp": int(time.time()), **event})
            assert result.returncode == 0, result.stderr
            assert spawned == [], f"event {i} started a subprocess: {spawned}"


def test_pre_tool_use_never_blocks_with_a_blocking_verdict_on_disk(tmp_path):
    session_dir = tmp_path / ".buddy" / "no-judge"
    session_dir.mkdir(parents=True)
    now = int(time.time())
    verdict = {
        "ts": now,
        "verdict": "cs-misuse",
        "severity": "blocking",
        "evidence": "e",
        "correction": "c",
        "affected_tools": ["read_file"],
        "acknowledged": False,
    }
    for name in ("verdicts.json", "cs_verdicts.json"):
        (session_dir / name).write_text(json.dumps(
            {"session_id": "no-judge", "last_updated": now, "active_verdicts": [verdict]}
        ))
    result, spawned = _run(tmp_path, "pre-tool-use", {"tool_name": "Read"})
    assert result.returncode == 0, result.stderr
    assert result.stderr == ""
    assert spawned == []


def test_statusline_draws_no_bubble_from_a_verdict_file(tmp_path):
    session_dir = tmp_path / ".buddy" / "no-judge"
    session_dir.mkdir(parents=True)
    now = int(time.time())
    for name in ("verdicts.json", "cs_verdicts.json"):
        (session_dir / name).write_text(json.dumps({
            "session_id": "no-judge",
            "last_updated": now,
            "active_verdicts": [{
                "ts": now, "verdict": "plan-drift", "severity": "warning",
                "correction": "BUBBLE-MARKER", "acknowledged": False,
            }],
        }))
    stdin = json.dumps({"session_id": "no-judge", "cwd": str(tmp_path), "workspace": {"project_dir": str(tmp_path)}})
    proc = subprocess.run(
        [sys.executable, str(PLUGIN_ROOT / "scripts" / "statusline.py")],
        input=stdin, capture_output=True, text=True,
        env={**os.environ, "HOME": str(tmp_path), "CLAUDE_CONFIG_DIR": str(tmp_path / "profile")},
        cwd=str(PLUGIN_ROOT),
    )
    assert proc.returncode == 0, proc.stderr
    assert proc.stdout.strip() != "", "statusline rendered nothing: the test proves nothing"
    assert "BUBBLE-MARKER" not in proc.stdout


def test_launcher_event_list_matches_the_dispatcher():
    """hooks/run.mjs exits 0 for an event outside its EVENTS list; that list is the
    dispatcher's DISPATCH keys, so a handler added to one and not the other fails here."""
    import re

    sys.path.insert(0, str(PLUGIN_ROOT))
    from scripts.hook_entry import DISPATCH as HANDLERS

    src = (PLUGIN_ROOT / "hooks" / "run.mjs").read_text()
    m = re.search(r"const EVENTS = \[([^\]]*)\]", src)
    assert m, "run.mjs has no EVENTS list"
    events = re.findall(r"'([^']+)'", m.group(1))
    assert sorted(events) == sorted(HANDLERS)
