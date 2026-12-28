"""Exercise the statusline command with Antigravity's stdin JSON."""

import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest


STATUSLINE = Path(__file__).resolve().parents[1] / "statusline.py"
ANSI = re.compile(r"\x1b\[[0-9;]*m")


class StatuslineTests(unittest.TestCase):
    def setUp(self):
        sandbox = tempfile.TemporaryDirectory()
        self.addCleanup(sandbox.cleanup)
        self.root = Path(sandbox.name)
        self.temp = self.root / "temp"
        self.temp.mkdir()
        self.env = dict(
            os.environ,
            HOME=str(self.root),
            USERPROFILE=str(self.root),
            TMPDIR=str(self.temp),
            TEMP=str(self.temp),
            TMP=str(self.temp),
            GIT_CONFIG_GLOBAL=os.devnull,
            GIT_CONFIG_NOSYSTEM="1",
            PYTHONIOENCODING="utf-8",
        )

    def git(self, cwd, *args):
        return subprocess.check_output(
            ["git", "-C", str(cwd), *args], env=self.env, text=True, encoding="utf-8"
        ).strip()

    def render(self, payload):
        return self.render_input(json.dumps(payload))

    def render_input(self, raw):
        result = subprocess.check_output(
            [sys.executable, str(STATUSLINE)],
            input=raw,
            env=self.env,
            text=True,
            encoding="utf-8",
        )
        return ANSI.sub("", result)

    def test_linked_worktree_uses_active_directory_and_leaves_index_intact(self):
        checkout = self.root / "main checkout"
        checkout.mkdir()
        self.git(checkout, "init", "-q", "-b", "main")
        (checkout / "tracked").write_text("contents\n", encoding="utf-8")
        self.git(checkout, "add", "tracked")
        self.git(checkout, "-c", "user.email=t@t", "-c", "user.name=Test", "commit", "-qm", "init")
        worktree = self.root / "feature worktree"
        self.git(checkout, "worktree", "add", "-qb", "feature-branch", str(worktree))

        # Stale stat information gives a normal git status a reason to rewrite the index.
        os.utime(worktree / "tracked", (978307200, 978307200))
        git_dir = Path(self.git(worktree, "rev-parse", "--absolute-git-dir"))
        index = git_dir / "index"
        before = (index.stat().st_ino, index.stat().st_mtime_ns, index.read_bytes())
        rendered = self.render({
            "cwd": str(checkout),
            "workspace": {"current_dir": str(worktree), "project_dir": str(checkout)},
            "session_id": "test-conversation",
            "terminal_width": 74,
        })
        self.assertIn(" feature worktree ⎇ feature-branch\n", rendered)
        self.assertNotIn("main checkout", rendered)
        self.assertEqual((index.stat().st_ino, index.stat().st_mtime_ns, index.read_bytes()), before)
        self.assertEqual(list(self.temp.iterdir()), [], "statusline wrote a payload snapshot")

    def test_model_and_context_with_a_non_git_project(self):
        cwd = self.root / "non-git"
        cwd.mkdir()
        rendered = self.render({
            "workspace": {"current_dir": "", "project_dir": str(cwd)},
            "model": {"display_name": "Gemini", "effort": "high"},
            "context_window": {"used_percentage": 25, "context_window_size": 100000},
        })
        self.assertIn("Gemini · high", rendered)
        self.assertIn("25%", rendered)
        self.assertIn("25k/100k", rendered)
        self.assertIn(" non-git\n", rendered)
        self.assertNotIn("⎇", rendered)

    def test_the_recon_badge_needs_a_scout_in_this_session(self):
        cwd = self.root / "p"
        session = cwd / ".buddy" / "sid"
        session.mkdir(parents=True)
        payload = {"workspace": {"project_dir": str(cwd)}, "session_id": "sid"}
        (session / "recon-loaded").touch()
        self.assertNotIn("[recon", self.render(payload))
        (session / "recon-active").touch()
        self.assertIn("[recon•]", self.render(payload))
        os.utime(session / "recon-active", (0, 0))
        self.assertIn("[recon]", self.render(payload))

    def test_invalid_input_falls_back_to_the_default_display(self):
        self.assertIn("Antigravity", self.render_input("{"))


if __name__ == "__main__":
    unittest.main()
