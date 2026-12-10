"""Tests of the bench kit that need no model: truth builders on a tiny synthetic repository, normalizers, sensors."""
import json, os, sys, tempfile, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
RS = """use x;

pub(crate) fn alpha(a: i32) -> i32 {
    a
}

fn beta() {
    // body
}

impl Agent {
    fn inner(&self) {}
}

#[cfg(test)]
mod tests {
fn hidden() {}
}
"""


class Tasks(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        os.makedirs(os.path.join(self.d, "src"))
        open(os.path.join(self.d, "src", "a.rs"), "w").write(RS)
        os.environ["BENCH_REPO"] = self.d
        import importlib
        import benchlib.tasks as T
        self.T = importlib.reload(T)

    def test_top_fns_stop_at_the_test_module(self):
        names = [n for n, _, _ in self.T.top_fns("src/a.rs")]
        self.assertEqual(names, ["alpha", "beta"])

    def test_span(self):
        f = {n: (a, b) for n, a, b in self.T.top_fns("src/a.rs")}
        self.assertEqual(f["alpha"], (3, 5))

    def test_site_normalizer_strips_prefix_and_container(self):
        got = self.T.norm_site("```\nf a.rs:3 Agent::new\nf src/b.rs:4 CodeScoutServer/run\n```")
        self.assertEqual(got, {"f src/a.rs:3 new", "f src/b.rs:4 run"})

    def test_lines_set_ignores_fences_and_blank_lines(self):
        self.assertEqual(self.T.lines_set("```\n\n a   b \n```"), {"a b"})


class Sensors(unittest.TestCase):
    def test_counts_distinct_requests_and_tool_wait(self):
        import benchlib.sensors as S
        ev = [
            {"type": "assistant", "timestamp": "2026-01-01T00:00:00Z", "message": {"id": "m1", "model": "x", "usage": {"input_tokens": 1, "cache_read_input_tokens": 10, "output_tokens": 3},
                                                                          "content": [{"type": "tool_use", "id": "t1", "name": "REPL", "input": {"code": "await tools.mcp__a__b({}); tools.Read({})"}}]}},
            {"type": "assistant", "timestamp": "2026-01-01T00:00:00Z", "message": {"id": "m1", "usage": {"input_tokens": 1, "cache_read_input_tokens": 10, "output_tokens": 3}, "content": []}},
            {"type": "user", "timestamp": "2026-01-01T00:00:02Z", "message": {"content": [{"type": "tool_result", "tool_use_id": "t1", "content": "abcd", "is_error": True}]}},
            {"type": "assistant", "timestamp": "2026-01-01T00:00:05Z", "message": {"id": "m2", "usage": {"input_tokens": 2, "cache_read_input_tokens": 20, "output_tokens": 1}, "content": [{"type": "text", "text": "done"}]}},
        ]
        with tempfile.NamedTemporaryFile("w", suffix=".jsonl", delete=False) as f:
            f.write("\n".join(json.dumps(e) for e in ev))
        r = S.read_run(f.name)
        self.assertEqual((r["requests"], r["in"], r["out"], r["nested_calls"], r["errors"], r["tool_wait_s"], r["wall_s"], r["answer"]), (2, 11 + 22, 4, 2, 1, 2.0, 5.0, "done"))


if __name__ == "__main__":
    unittest.main()
