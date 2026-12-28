"""Tests of harnesses/codex/statusline.py: the rows it draws and the MCP contract Codex reads them by."""
import copy
import importlib.util
import json
import os
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from pathlib import Path
from unittest import mock

SCRIPT = Path(__file__).resolve().parent.parent / "statusline.py"
spec = importlib.util.spec_from_file_location("codex_statusline", SCRIPT)
sl = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sl)

THREAD = "01a2af12-69e8-7d20-936e-bf17d1c29007"
CREATED = int(THREAD.replace("-", "")[:12], 16) / 1000
NOW = CREATED + 2 * 3600 + 14 * 60


def snapshot(cwd="/nowhere/claude-plugins"):
    """The shape Codex 0.179.0 sends (measured 2026-12-25), with usage filled in."""
    return {
        "account": {"rate_limits": [{
            "limit_id": "codex", "limit_name": "codex",
            "primary_limit": {"used_percent": 5.0, "window_minutes": 10080, "resets_at": int(NOW) + 28 * 3600},
            "secondary_limit": None,
        }]},
        "app": {"cli_version": "0.179.0", "ui_extensions_version": 1, "display_mode": "standard"},
        "config": {"statusline_items": []},
        "thread": {
            "id": THREAD, "name": None, "agent": {"state": "ready"},
            "model": {"display_name": "GPT-6.3-Astra", "reasoning_level": "medium", "provider": "openai"},
            "workspace": {"cwd": cwd},
            "usage": {"context": {"context_window_size": 200000, "used_tokens": 68000, "used_percentage": 34}},
        },
    }


def flat(node):
    if node is None:
        return ""
    if isinstance(node, str):
        return node
    sep = "\n" if node["type"] == "col" else " " * node.get("props", {}).get("gap", 0)
    return sep.join(flat(c) for c in node.get("children", []))


def nodes(node, depth=0):
    yield node, depth
    if isinstance(node, dict):
        for child in node.get("children", []):
            yield from nodes(child, depth + 1)


def color_of(tree, text):
    return next(n["props"]["color"] for n, _ in nodes(tree)
                if isinstance(n, dict) and n["type"] == "text" and n["children"] == [text])


class Rows(unittest.TestCase):
    def line(self, state):
        return flat(sl.render(state, NOW)).split("\n")[0]

    def test_first_row_matches_the_mod(self):
        self.assertEqual(
            self.line(snapshot()),
            " GPT-6.3-Astra (medium)  │ claude-plugins │ ctx ▰▰▱▱▱ 34% 68k/200k"
            " │ 7d ▱▱▱▱▱ 5% ↻1d4h │ ⏱ 2h14 │  codex ")

    def test_both_windows_are_named_by_length_and_short_one_is_first(self):
        s = snapshot()
        limit = s["account"]["rate_limits"][0]
        limit["secondary_limit"] = {"used_percent": 12, "window_minutes": 300, "resets_at": int(NOW) + 7800}
        line = self.line(s)
        self.assertIn("5h ▰▱▱▱▱ 12% ↻2h10 │ 7d", line)

    def test_window_past_its_reset_is_dropped(self):
        s = snapshot()
        s["account"]["rate_limits"][0]["primary_limit"]["resets_at"] = int(NOW) - 1
        self.assertNotIn("7d", self.line(s))

    def test_other_limit_shows_its_name_and_percent_only(self):
        s = snapshot()
        s["account"]["rate_limits"].append({
            "limit_id": "codex_spark", "limit_name": "Spark",
            "primary_limit": {"used_percent": 40, "window_minutes": 300, "resets_at": int(NOW) + 60},
            "secondary_limit": None})
        self.assertIn("│ Spark 5h 40% │", self.line(s))

    def test_working_shows_a_dot(self):
        for state, dot in (("working", True), ("thinking", True), ("waiting", False), ("ready", False), ("starting", False)):
            s = snapshot()
            s["thread"]["agent"]["state"] = state
            self.assertEqual("●" in self.line(s), dot, state)

    def test_cost_and_profile_when_present(self):
        s = snapshot()
        s["thread"]["usage"]["cost"] = {"total_cost_usd": 0.4249}
        s["config"]["profile"] = "work"
        self.assertTrue(self.line(s).endswith("│  work  │ $0.42"))

    def test_gauge_colors(self):
        for pct, color in ((59, sl.GREEN), (60, sl.YELLOW), (85, sl.RED), (130, sl.RED)):
            s = snapshot()
            s["thread"]["usage"]["context"] = {"used_percentage": pct}
            self.assertEqual(color_of(sl.render(s, NOW), f"{pct}%"), color)

    def test_context_percent_is_tokens_over_window(self):
        s = snapshot()
        s["thread"]["usage"]["context"] = {"context_window_size": 258400, "used_tokens": 16000, "used_percentage": 1}
        self.assertIn("ctx ▱▱▱▱▱ 6% 16k/258k", self.line(s))

    def test_missing_and_null_fields_still_draw(self):
        for state in ({}, {"account": None, "config": None, "thread": None},
                      {"thread": {"id": "not-a-uuid", "usage": {"context": {}}, "model": {"display_name": None}}}):
            self.assertIn("codex", flat(sl.render(state, NOW)))
        s = snapshot()
        s["thread"]["usage"] = {"context": {}}
        self.assertNotIn("ctx", self.line(s))

    def test_every_bad_field_type_still_draws(self):
        def paths(value, at=()):
            yield at
            if isinstance(value, dict):
                for k, v in value.items():
                    yield from paths(v, at + (k,))
            elif isinstance(value, list):
                for i, v in enumerate(value):
                    yield from paths(v, at + (i,))
        base = snapshot()
        for path in list(paths(base))[1:]:
            for bad in (None, "x", -1, [], {}):
                s = copy.deepcopy(base)
                at = s
                for key in path[:-1]:
                    at = at[key]
                at[path[-1]] = bad
                self.assertIsInstance(sl.render_safe(s, NOW), dict, (path, bad))


class Project(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        sl._cache.clear()
        wait = mock.patch.object(sl, "WAIT_SECS", 30)  # these tests read the files, not the clock
        wait.start()
        self.addCleanup(wait.stop)

    def git(self, *args):
        subprocess.run(["git", "-C", str(self.root), "-c", "user.name=t", "-c", "user.email=t@t", *args],
                       check=True, capture_output=True)

    def rows(self):
        return flat(sl.render(snapshot(str(self.root)), NOW)).split("\n")

    def test_no_repository_and_no_buddy_state_is_one_row(self):
        self.assertEqual(len(self.rows()), 1)

    def test_branch_and_buddy_rows(self):
        self.git("init", "-b", "master")
        (self.root / "a").write_text("x")
        session = self.root / ".buddy" / THREAD
        session.mkdir(parents=True)
        (self.root / ".gitignore").write_text(".buddy\n")
        (session / "state.json").write_text(json.dumps({"version": 1, "active_specialists": ["debugging-yeti"]}))
        (session / "recon-active").touch()
        os.utime(session / "recon-active", (0, 0))
        (session / "loaded_skills.json").write_text(json.dumps({
            "version": 1, "transcript_offset": 0,
            "skills": {"codescout-companion:reconnaissance": {}, "superpowers:brainstorming": {}}}))
        rows = self.rows()
        self.assertEqual(len(rows), 4, rows)
        self.assertRegex(rows[1], r"^buddies: \S")
        self.assertEqual(rows[2], "cs: reconnaissance [recon] ⎇ master ✱2")
        self.assertEqual(rows[3], "skills: brainstorming")

    def test_a_failed_git_call_keeps_the_last_branch(self):
        self.git("init", "-b", "master")
        self.assertIn("⎇ master", self.rows()[1])
        with mock.patch.object(sl.agy, "git_info", return_value=None), mock.patch.object(sl, "CACHE_SECS", 0):
            self.assertIn("⎇ master", self.rows()[1])

    def test_a_slow_git_call_does_not_hold_the_read(self):
        done = threading.Event()

        def slow(cwd, timeout):
            done.wait(20)
            return ("master", 0, 0, 0)
        with mock.patch.object(sl.agy, "git_info", slow), mock.patch.object(sl, "WAIT_SECS", 0.01):
            self.assertEqual(len(self.rows()), 1)
            entry, = sl._cache.values()
            self.assertTrue(entry["busy"])
            done.set()
            for _ in range(200):
                if not entry["busy"]:
                    break
                time.sleep(0.05)
            self.assertIn("⎇ master", self.rows()[1])

    def test_no_pet(self):
        self.assertNotIn("/\\_/\\", "\n".join(self.rows()))


class Contract(unittest.TestCase):
    def talk(self, *requests):
        lines = "".join((r if isinstance(r, str) else json.dumps(r)) + "\n" for r in requests)
        out = subprocess.run([sys.executable, "-u", str(SCRIPT)], input=lines, capture_output=True, text=True, timeout=20)
        self.assertEqual(out.stderr, "")
        return [json.loads(line) for line in out.stdout.splitlines()]

    def test_discovery_and_read(self):
        init, tools, read = self.talk(
            {"jsonrpc": "2.0", "id": 0, "method": "initialize", "params": {}},
            {"jsonrpc": "2.0", "method": "notifications/initialized"},
            {"jsonrpc": "2.0", "id": 1, "method": "tools/list"},
            {"jsonrpc": "2.0", "id": 2, "method": "resources/read",
             "params": {"uri": sl.URI, "_meta": {sl.STATE_KEY: snapshot()}}})
        self.assertIn("resources", init["result"]["capabilities"])
        (tool,) = tools["result"]["tools"]
        self.assertEqual(tool["_meta"]["openai/ui"]["entrypoints"], [{"type": "statusline", "resourceUri": sl.URI}])
        (content,) = read["result"]["contents"]
        self.assertEqual((content["uri"], content["mimeType"]), (sl.URI, "application/json"))
        self.assertIn("GPT-6.3-Astra", flat(json.loads(content["text"])))

    def test_bad_input_does_not_end_the_server(self):
        replies = self.talk("not json", "[]",
                            {"jsonrpc": "2.0", "id": 1, "method": "nope"},
                            {"jsonrpc": "2.0", "id": 2, "method": "resources/read", "params": {"uri": "ui://other"}},
                            {"jsonrpc": "2.0", "id": 3, "method": "resources/read", "params": None},
                            {"jsonrpc": "2.0", "id": 4, "method": "ping"})
        self.assertEqual([r.get("error", {}).get("code") for r in replies], [-32700, -32600, -32601, -32602, -32602, None])

    def test_tree_stays_inside_the_limits_of_codex(self):
        s = snapshot()
        window = {"used_percent": 100, "window_minutes": 300, "resets_at": int(NOW) + 60}
        s["account"]["rate_limits"] = [{"limit_id": f"l{i}", "limit_name": "n" * 5000, "primary_limit": window,
                                        "secondary_limit": window} for i in range(60)]
        tree = sl.render(s, NOW)
        found = list(nodes(tree))
        self.assertLessEqual(len(found), 256)
        self.assertLessEqual(max(d for _, d in found), 16)
        self.assertLessEqual(sum(len(n.encode()) for n, _ in found if isinstance(n, str)), 16 * 1024)
        self.assertLessEqual(len(json.dumps(tree).encode()), 64 * 1024)


if __name__ == "__main__":
    unittest.main()
