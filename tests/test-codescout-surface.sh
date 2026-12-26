#!/usr/bin/env bash
# tests/test-codescout-surface.sh — the codescout calls our texts name exist in codescout, in the form the text gives them.
#
# First the checker itself on written lines (no binary), then the repository against the binary on this machine. A missing binary
# prints SKIP and passes: CI has none, so a skip there means "not checked", never "legal".
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
echo "── codescout-surface ──"
FAIL=0

python3 - "$ROOT" <<'EOF' || FAIL=1
import importlib.util, sys
spec = importlib.util.spec_from_file_location("surface", sys.argv[1] + "/scripts/check-codescout-surface.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
T = lambda params, actions=(): {"params": set(params.split()), "actions": set(actions)}
served = {"symbols": T("path name"), "edit_code": T("path symbol action body", ("replace", "remove")), "create_file": T("path content overwrite"),
          "run_command": T("command cwd"), "read_file": T("path heading")}
s = m.Surface({**served, "doc": T("action id kind patch", ("find", "get", "move", "update")), "librarian": T("action", ("reindex",))}, served, ["box", "call", "index"])
CASES = [  # (name, file, text, words that each finding must hold, one entry a finding)
    ("a served call", "a.md", 'Use `symbols(path="x")`.', []),
    ("a parameter the tool lacks", "a.md", 'Use `symbols(name="X", scope="lib:y")`.', ["no parameter `scope`"]),
    ("a silently accepted alias", "a.md", '`edit_code(path="x", symbol="S", action="replace", code="…")`', ["no parameter `code`"]),
    ("a keyword inside a string value is no parameter", "a.md", 'run_command(command="a=1 scope=2")', []),
    ("escaped quotes in a JS text", "a.mjs", 'const t = "use symbols(path=\\"x\\") / edit_code(path=\\"x\\", code=\\"y\\")";', ["no parameter `code`"]),
    ("an unknown action", "a.md", '`edit_code(path="x", symbol="S", action="swap")`', ["no action `swap`"]),
    ("a retired name in prose", "a.md", "read the rest with read_markdown", ["read_markdown"]),
    ("a retired name with the prefix, once", "a.md", "`mcp__codescout__read_markdown`", ["mcp__codescout__read_markdown"]),
    ("a matcher group", "a.json", '"mcp__codescout__(symbols|edit_lines)"', ["mcp__codescout__edit_lines"]),
    ("a matcher of full names", "a.json", '"mcp__codescout__symbols|mcp__codescout__edit_code"', []),
    ("a name codescout never had", "a.md", "`mcp__codescout__find_all`", ["no such tool"]),
    ("a retired noun with an action", "a.md", '`artifact(action="find")`', ["artifact"]),
    ("the word artifact", "a.md", "an artifact (a markdown file)", []),
    ("doc with no route", "a.md", '`doc(action="find", kind="spec")`', ["does not say `codescout call doc`"]),
    ("doc, positional, no route", "a.md", "by `doc(move)`", ["does not say `codescout call doc`"]),
    ("doc with the route in the file", "a.md", 'Send doc(...) as `codescout call doc \'<json>\'`.\n`doc(action="find", kind="spec")`', []),
    ("doc with a route and a wrong action", "a.md", '`codescout call doc \'<json>\'`\n`doc(action="fnd", kind="spec")`', ["no action `fnd`"]),
    ("the word doc", "a.md", "the doc (a file)", []),
    ("a JSON call with a wrong key", "a.md", "`codescout call doc '{\"action\":\"find\",\"sort\":1}'`", ["no parameter `sort`"]),
    ("a subcommand in a span", "a.md", "run `codescout dashboard`", ["codescout dashboard"]),
    ("a subcommand in a fence, after a pipe of commands", "a.md", "```\ncd x && codescout box list\ncodescout dashbord\n```", ["codescout dashbord"]),
    ("prose after the name codescout", "a.md", "codescout has an index; `x` codescout reads it", []),
    ("a JS template literal is prose", "a.mjs", "const t = `codescout background job ended`;", []),
    ("an escaped span in a JS text", "a.mjs", "const t = `run \\`codescout dashboard\\``;", ["codescout dashboard"]),
    ("a comment in code", "a.mjs", "// read_markdown was folded\n * edit_lines", []),
    ("history", "a.md", "# A\n## Changelog\nread_markdown\n### 1.0\nedit_lines\n## Use\nread_markdown", ["read_markdown"]),
]
bad = 0
for name, path, text, want in CASES:
    got = [what for _, what in m.check(path, text, s)]
    ok = len(got) == len(want) and all(w in g for w, g in zip(want, got))
    bad += not ok
    print(f"  {'PASS' if ok else 'FAIL'}: {name}" + ("" if ok else f" — wanted {want}, got {got}"))
got = m.check("x/skills/y/references/r.md", '`doc(action="find")`', s, "send it with `codescout call doc`")
bad += bool(got)
print(f"  {'FAIL' if got else 'PASS'}: the route in the SKILL.md counts for its references")
sys.exit(bool(bad))
EOF

out="$(python3 "$ROOT/scripts/check-codescout-surface.py" 2>&1)"; rc=$?
case "$rc" in
  0) echo "  PASS: $(printf '%s\n' "$out" | tail -1)" ;;
  3) echo "  SKIP: $out" ;;
  *) printf '%s\n' "$out"
     echo "  FAIL: a text names a codescout call that does not exist. Correct the text; the header of scripts/check-codescout-surface.py says what it reads."
     FAIL=1 ;;
esac
[ "$FAIL" -eq 0 ]
