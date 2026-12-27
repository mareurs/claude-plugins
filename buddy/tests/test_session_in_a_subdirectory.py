"""A session whose cwd is a subdirectory keeps ONE `.buddy/<sid>/`, at the project root.

The signal handlers always resolved the root; the summon hook, the skill ledger, the statusline
and the command helpers took the bare cwd, so the statusline showed a mood from empty signals.
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
from pathlib import Path

import pytest

from scripts import summon_bootstrap
from scripts.buddy_paths import event_project_dir
from scripts.skill_ledger import loaded_skills, scan_from_event
from scripts.state import load_state, save_state, session_state_path
from scripts.statusline import parse_stdin_session

ROOT = Path(__file__).resolve().parent.parent
SID = "sid-sub"


@pytest.fixture
def repo(tmp_path, monkeypatch):
    monkeypatch.setenv("BUDDY_HOME", str(tmp_path / "home"))
    monkeypatch.delenv("CLAUDE_PROJECT_DIR", raising=False)
    repo = tmp_path / "repo"
    (repo / ".git").mkdir(parents=True)
    (repo / "sub" / "deep").mkdir(parents=True)
    return repo


def _no_nested_state(repo: Path) -> None:
    assert [p for p in repo.rglob(".buddy") if p.parent != repo] == []


def _env(repo: Path, **extra: str) -> dict[str, str]:
    env = {k: v for k, v in os.environ.items()
           if k not in ("CLAUDE_PROJECT_DIR", "CODEX_THREAD_ID", "CODEX_SESSION_ID", "OPENCODE_SESSION_ID")}
    return {**env, "BUDDY_HOME": str(repo.parent / "home"), **extra}


def _started(repo: Path, active: list[str]) -> None:
    """The state the hooks leave at the root."""
    save_state(session_state_path(repo, SID), {**load_state(Path("/nonexistent")), "active_specialists": active})
    (repo / ".buddy" / ".current_session_id").write_text(SID)


def test_statusline_and_ledger_use_the_project_root(repo):
    transcript = repo.parent / "t.jsonl"
    transcript.write_text(json.dumps({"type": "assistant", "message": {"content": [
        {"type": "tool_use", "name": "Skill", "input": {"skill": "x:y"}}]}}) + "\n")
    payload = {"transcript_path": str(transcript), "session_id": SID, "cwd": str(repo / "sub" / "deep"),
               "workspace": {"current_dir": str(repo / "sub" / "deep")}}
    assert event_project_dir(payload) == str(repo)
    scan_from_event(payload)
    sid, root = parse_stdin_session(json.dumps(payload))
    assert (sid, root) == (SID, repo)
    assert loaded_skills(root, sid) == ["x:y"]
    _no_nested_state(repo)


def test_a_summon_lands_in_the_state_the_handlers_write(repo):
    out = summon_bootstrap.bootstrap(
        {"prompt": "/buddy:summon debugging-yeti", "cwd": str(repo / "sub"), "session_id": SID})
    assert load_state(session_state_path(repo, SID))["active_specialists"] == ["debugging-yeti"]
    _no_nested_state(repo)
    # The agent stands in sub/, so the pointer must open from there.
    path = Path(re.search(r"payload-file=(\S+)", out).group(1))
    assert path.is_absolute() and path.is_file()


def test_the_command_helper_finds_the_session_from_a_subdirectory(repo):
    _started(repo, [])
    script = ROOT / "scripts" / "track_specialist.py"
    for env in (_env(repo), _env(repo, CLAUDE_PROJECT_DIR=str(repo / "sub"))):
        for args, code in ((["summon", "a-b"], 0), (["status", "a-b"], 0), (["dismiss"], 0), (["status", "a-b"], 1)):
            r = subprocess.run([sys.executable, str(script), *args], cwd=repo / "sub", env=env, timeout=30)
            assert r.returncode == code, args
    _no_nested_state(repo)


@pytest.mark.parametrize("command", ["remember", "legend", "focus"])
def test_the_command_snippets_find_the_session_from_a_subdirectory(repo, command):
    _started(repo, ["debugging-yeti"])
    text = (ROOT / "commands" / f"{command}.md").read_text(encoding="utf-8")
    snippet = re.search(r"```bash\n(.*?)```", text, re.S).group(1).replace("${CLAUDE_PLUGIN_ROOT}", str(ROOT))
    r = subprocess.run(["bash", "-c", snippet], cwd=repo / "sub", env=_env(repo),
                       capture_output=True, text=True, timeout=30)
    assert r.returncode == 0, r.stderr
    if command == "focus":
        assert r.stdout.split() == [str(repo), SID]
    else:
        assert "debugging-yeti" in r.stdout


def test_project_specialists_and_plans_are_read_at_the_root(repo):
    skill = repo / ".buddy" / "skills" / "own-one"
    skill.mkdir(parents=True)
    (skill / "SKILL.md").write_text("---\nname: Own\n---\n")
    for env in (_env(repo), _env(repo, CLAUDE_PROJECT_DIR=str(repo / "sub"))):
        r = subprocess.run(["bash", str(ROOT / "scripts" / "discover-specialists.sh")], cwd=repo / "sub",
                           env=env, capture_output=True, text=True, timeout=30)
        assert f"project own-one {skill}" in r.stdout, r.stderr


def test_a_cached_plan_is_found_from_a_subdirectory(repo, monkeypatch):
    pytest.importorskip("yaml")
    from scripts import consolidate
    memory = repo / ".buddy" / "memory"
    memory.mkdir(parents=True)
    (memory / ".consolidation-plan.yaml").write_text("")
    monkeypatch.setattr(consolidate, "_plan_within_ttl", lambda *a, **k: False)
    monkeypatch.chdir(repo / "sub")
    assert "project: plan expired" in consolidate.apply_plan_from_cache()
