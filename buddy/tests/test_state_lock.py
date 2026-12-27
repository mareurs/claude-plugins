"""Hooks of one session run at the same time (parallel tool calls, background hooks): no update may be lost."""
import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

BUDDY = Path(__file__).resolve().parents[1]
ONE_UPDATE = """
import sys
from pathlib import Path
from scripts import hook_helpers, state, summon_bootstrap
n, root = int(sys.argv[1]), Path(sys.argv[2])
if n == 0:
    summon_bootstrap.track_summon("debugging-yeti", root, "s")
else:
    hook_helpers.handle_post_tool_use({"tool_name": "Read", "timestamp": n}, path=root / ".buddy" / "s" / "state.json")
"""


def test_updates_that_overlap_are_all_kept(tmp_path):
    def run(n):
        subprocess.run([sys.executable, "-c", ONE_UPDATE, str(n), str(tmp_path)], cwd=BUDDY, check=True)

    with ThreadPoolExecutor(25) as pool:
        list(pool.map(run, range(25)))
    state = json.loads((tmp_path / ".buddy" / "s" / "state.json").read_text())
    assert state["signals"]["tool_call_count"] == 24
    assert state["active_specialists"] == ["debugging-yeti"]


def test_a_lock_that_cannot_be_taken_stops_nothing(tmp_path, monkeypatch):
    from scripts import migrate_global, state

    def refuse(*args, **kwargs):
        raise OSError("no locks on this file system")

    monkeypatch.setattr(migrate_global, "_advisory_lock", refuse)
    ran = []
    with state.session_lock(tmp_path / "state.json"):
        ran.append(os.getpid())
    assert ran
