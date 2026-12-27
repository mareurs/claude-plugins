"""Executable snippet tests for buddy/commands/focus.md and buddy/commands/legend.md."""
from __future__ import annotations

import json
import os
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent


def test_focus_save_active_plan_snippet_executes_without_quoting_syntax_error(tmp_path: Path):
    """Regression guard: focus.md Step 2.4 must quote ${CLAUDE_PLUGIN_ROOT} safely inside python3 -c '...'."""
    focus_md = (ROOT / "commands" / "focus.md").read_text(encoding="utf-8")
    blocks = re.findall(r"```bash\n(.*?)```", focus_md, re.DOTALL)
    save_blocks = [b for b in blocks if "save_active_plan" in b]
    assert len(save_blocks) == 1, f"expected 1 save_active_plan bash block, found {len(save_blocks)}"

    rendered = save_blocks[0].replace("${CLAUDE_PLUGIN_ROOT}", str(ROOT))
    session_dir = tmp_path / ".buddy" / "sid-focus"
    session_dir.mkdir(parents=True)
    env = dict(os.environ)
    env["BUDDY_FOCUS_SESSION_DIR"] = str(session_dir)
    env["BUDDY_FOCUS_REL"] = "docs/plans/2026-12-24-auth.md"

    proc = subprocess.run(
        ["bash", "-euo", "pipefail", "-c", rendered],
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0, f"focus.md save block failed (rc={proc.returncode}): {proc.stderr}"
    active_plan_file = session_dir / "active_plan.json"
    assert active_plan_file.is_file(), "active_plan.json was not written"
    saved = json.loads(active_plan_file.read_text(encoding="utf-8"))
    assert saved["path"] == "docs/plans/2026-12-24-auth.md"
    assert saved["source"] == "explicit"


def test_legend_snippet_prefers_caller_session_over_stale_last_writer_pointer(tmp_path: Path):
    """Regression guard: legend.md must resolve via resolve_session_id_for_command, not raw .current_session_id."""
    legend_md = (ROOT / "commands" / "legend.md").read_text(encoding="utf-8")
    m = re.search(r"BUDDY_ROOT=.*<<'PY'\n(.*?)\nPY", legend_md, re.DOTALL)
    assert m, "could not extract BUDDY_ROOT heredoc from legend.md"
    snippet = m.group(1)

    (tmp_path / ".git").mkdir()  # the project root: without it the snippet reads an enclosing project
    # Peer session overwrote .current_session_id, while OPENCODE_SESSION_ID points to our own session
    (tmp_path / ".buddy" / "sid-peer").mkdir(parents=True)
    (tmp_path / ".buddy" / "sid-own").mkdir(parents=True)
    (tmp_path / ".buddy" / ".current_session_id").write_text("sid-peer\n", encoding="utf-8")
    (tmp_path / ".buddy" / "sid-peer" / "state.json").write_text(
        json.dumps({"active_specialists": ["security-ibex"]}),
        encoding="utf-8",
    )
    (tmp_path / ".buddy" / "sid-own" / "state.json").write_text(
        json.dumps({"active_specialists": ["prompt-hamsa"]}),
        encoding="utf-8",
    )

    env = dict(os.environ)
    env["BUDDY_ROOT"] = str(ROOT)
    env["CLAUDE_PROJECT_DIR"] = str(tmp_path)
    env["OPENCODE_SESSION_ID"] = "sid-own"

    proc = subprocess.run(
        [sys.executable, "-c", snippet],
        cwd=str(tmp_path),
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )
    assert proc.returncode == 0, proc.stderr
    assert "(`prompt-hamsa`)" in proc.stdout
    assert "(`security-ibex`)" not in proc.stdout


def test_install_picks_the_mode_from_the_install_record(tmp_path: Path):
    text = (ROOT / "commands" / "install.md").read_text(encoding="utf-8")
    snippet = re.search(r"```bash\n(.*?)```", text, re.S).group(1)
    env = {**os.environ, "CLAUDE_CONFIG_DIR": str(tmp_path), "CLAUDE_PLUGIN_ROOT": str(ROOT)}

    def mode() -> str:
        return subprocess.run(["bash", "-c", snippet], env=env, capture_output=True, text=True, timeout=30).stdout

    assert "MODE=standalone" in mode()  # no install record at all
    (tmp_path / "plugins").mkdir()
    record = tmp_path / "plugins" / "installed_plugins.json"
    record.write_text(json.dumps({"version": 2, "plugins": {"code-status@m": []}}, indent=2))
    assert "MODE=standalone" in mode()
    record.write_text(json.dumps({"version": 2, "plugins": {"statusline@m": []}}, indent=2))
    assert "MODE=composed" in mode()
