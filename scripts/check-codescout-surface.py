#!/usr/bin/env python3
"""Check that every codescout call our agent-facing texts name exists in the codescout binary, in the form the text gives it.

usage: check-codescout-surface.py [--bin PATH]     exit 0 clean, 1 with findings, 3 when there is no binary (nothing was checked)

Codescout's `scripts/rb.sh` runs this against the binary it has just built and prints the findings; `tests/run-all.sh` runs it here, so
a finding blocks a release of a plugin. The judge is the binary: `tools/list`, `codescout call <tool> --schema`, `codescout --help`.

What it reads: tracked text and code outside tests, evals, docs/ and history sections. In code files, not the comment lines.
What it finds:
  - a tool that is not served, as `mcp__codescout__<name>`, as `name(...)`, or a retired name on its own;
  - a parameter or an action that the tool does not advertise (a silently accepted alias is a finding: a text teaches the advertised name);
  - a subcommand the binary does not have, in a code span or a fenced block;
  - `doc(...)` and `librarian(...)`, which are no MCP tools, where neither the file nor its SKILL.md names `codescout call <tool>`.
What it does not find: a call that is legal and is refused when it runs (tests/test-skill-call-legality.sh and the skills' own suites run
calls), and a false sentence about what codescout does. Do not restate codescout's behaviour in a plugin text: name the call.
"""
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tests" / "lib"))
from cs_isolated import IsolatedCodescout, find_binary  # noqa: E402

# Every tool name codescout has served. A served name that is missing here is a finding, so each name is in the list before the day it
# goes, and a name of this list that is no longer served is a retired one.
KNOWN = set("""
read_file tree grep create_file edit_file run_command symbols references symbol_at edit_code memory search_by_description workspace get_guide
doc librarian artifact artifact_event artifact_augment artifact_refresh read_markdown edit_markdown approve_write index onboarding call_graph
semantic_search replace_symbol insert_code remove_symbol edit_lines create_or_update_file
find_symbol list_symbols activate_project find_references search_pattern list_dir goto_definition hover
""".split())
SHELL_TOOLS = ("doc", "librarian")  # served by `codescout call`, not by MCP
NOUNS = {"binary", "repo", "repository", "project", "server", "serves", "tool", "tools", "version"}  # "codescout binary" is prose
# (file, retired name): why the file must still hold it. An entry that matches nothing is a finding.
OLDER = "reads the calls of a server that is older than the plugin"
EXEMPT = {
    **{("codescout-companion/" + f, name): OLDER for f, names in {
        "contracts/operation-observation-v1.schema.json": ("semantic_search", "call_graph"),
        "hooks/observation-contract.mjs": ("semantic_search", "call_graph"),
        "hooks/codex-hooks.json": ("semantic_search",),
        "hooks/core/post-tool.mjs": ("semantic_search", "activate_project"),
        "hooks/register.ts": ("semantic_search",),
    }.items() for name in names},
    **{("buddy/scripts/hook_helpers.py", name): OLDER for name in ("read_markdown", "edit_markdown")},
    **{("harnesses/opencode/plugins/session-bridge.js", name): OLDER for name in ("read_markdown", "semantic_search")},
    **{("codescout-display/" + f, name): "draws the calls of a server that is older than the plugin"
       for f in ("README.md", "hooks/cards.ts") for name in ("semantic_search", "call_graph")},
    ("harnesses/opencode/README.md", "read_markdown"): "a dated record of a live run",
}

SKIP = re.compile(r"^docs/|/docs/|(^|/)(tests?|evals?|fixtures|baselines|spikes|node_modules)/|\.test\.|CHANGELOG|^\.codescout/memories/research/"
                  r"|^scripts/check-codescout-surface\.py$")
HISTORY = re.compile(r"changelog|history|release notes|version log", re.I)
CALL = re.compile(r"(?<![\w./-])(?<!function )(?<!def )([a-z_]+)\(((?:[^()\"']|\"(?:\\.|[^\"\\\n])*\"|'[^'\n]*'|\([^()\n]*\))*)")
KEYWORD = re.compile(r"(?:^|[,\s{])([a-z_]+)\s*=(?![=>])")


class Surface:
    def __init__(self, tools, served, subcommands):
        self.tools = tools  # name -> {"params": set, "actions": set}, the MCP tools and the shell tools
        self.served = set(served)  # the MCP tools
        self.subcommands = set(subcommands)

    @staticmethod
    def of_schema(schema):
        props = schema.get("properties", {})
        return {"params": set(props), "actions": set(props.get("action", {}).get("enum", []))}

    @classmethod
    def read(cls, binary):
        run = lambda *a: subprocess.run([binary, *a], capture_output=True, text=True, check=True, timeout=60).stdout
        with tempfile.TemporaryDirectory() as tmp:
            repo = Path(tmp) / "repo"
            repo.mkdir()
            (repo / "main.py").write_text("def main():\n    pass\n")  # references and symbol_at are served only where a language has an LSP
            with IsolatedCodescout(repo, Path(tmp), binary) as cs:
                listed = cs._rpc("tools/list", {})["result"]["tools"]
        served = {t["name"]: cls.of_schema(t["inputSchema"]) for t in listed}
        shell = {t: cls.of_schema(json.loads(run("call", t, "--schema"))) for t in SHELL_TOOLS}
        return cls({**shell, **served}, served, re.findall(r"^  ([a-z][a-z-]+)  ", run("--help"), re.M))


def lines_of(path, text):
    """(number, line, is this line in a fenced block) of what an agent may read."""
    markdown = path.endswith(".md")
    fenced, history = False, 0
    for n, line in enumerate(text.splitlines(), 1):
        if markdown:
            if line.lstrip().startswith("```"):
                fenced = not fenced
                continue
            head = re.match(r"(#+) (.*)", line) if not fenced else None
            if head and (not history or len(head[1]) <= history):
                history = len(head[1]) if HISTORY.search(head[2]) else 0
            if history:
                continue
        elif re.match(r"\s*(//|/?\*|#)", line):
            continue
        yield n, line, fenced


def check(path, text, surface, route_text=""):
    """[(line, what is wrong)] of one file. route_text: the SKILL.md of the skill the file belongs to."""
    out = []
    routed = {t for t in SHELL_TOOLS if re.search(rf"codescout call (?:{t}\b|<tool>)", text + route_text)}
    retired = KNOWN - surface.served
    words = "|".join(sorted(t for t in retired if "_" in t))  # no English word has this form

    def judge(n, tool, keys, action, form):
        spec = surface.tools[tool]
        for k in keys:
            if k not in spec["params"]:
                out.append((n, f"{form}: `{tool}` advertises no parameter `{k}`"))
        if action and spec["actions"] and action not in spec["actions"]:
            out.append((n, f"{form}: `{tool}` has no action `{action}`"))

    script = re.search(r"\.(mjs|js|tsx?)$", path)  # a plain backtick there opens a template literal, an escaped one is in the text
    kept = list(lines_of(path, text))
    # The calls are read over the whole text, since a call may span lines. A line that no agent reads is an empty line there.
    whole = [""] * (len(text.splitlines()) + 1)
    for n, line, _ in kept:
        line = line.replace('\\\\"', '"').replace('\\"', '"')
        line = line if path.endswith(".md") else line.replace("\\n", "  ")
        whole[n] = re.sub(r"(?:mcp__codescout__|\bcodescout_)(?=[a-z_]+\()", "", line)
    whole = "\n".join(whole)
    line_of = lambda m: whole.count("\n", 0, m.start())

    for m in CALL.finditer(whole):
        n, tool, args = line_of(m), m[1], m[2]
        if whole[m.end():m.end() + 1] != ")":
            args = args.split("\n")[0]  # not closed: only its own line can belong to it
        bare = re.sub(r'"(?:\\.|[^"\\])*"|\'[^\']*\'|\{.*\}|\[.*\]', '""', args)
        keys = KEYWORD.findall(bare)
        action = re.search(r"\baction\s*=\s*[\"']([a-z_]+)", args)
        action = action and action[1]
        first = re.match(r"\s*([a-z_]*)\s*(,|$)?", args)  # doc(move), doc(update, patch=...)
        if tool in SHELL_TOOLS and (keys or first[1] in surface.tools[tool]["actions"]):
            if tool not in routed and tool not in surface.served:
                out.append((n, f"{tool}(…): no MCP tool, and the text does not say `codescout call {tool}`"))
            judge(n, tool, keys, action, f"{tool}(…)")
        elif tool in surface.served:
            spec = surface.tools[tool]
            if first[1] and first[2] is not None and spec["actions"] and first[1] not in spec["params"]:
                action = action or first[1]
            judge(n, tool, keys, action, f"{tool}(…)")
        elif tool in retired and "_" not in tool and keys:  # with an underscore the bare name is a finding already
            out.append((n, f"{tool}(…): codescout does not serve this tool"))
    for m in re.finditer(r"codescout call ([a-z_]+) '(\{[^']*\})'", whole):
        try:
            args = json.loads(m[2])
        except ValueError:
            continue  # an illustration with a gap
        if m[1] in surface.tools:
            judge(line_of(m), m[1], args, args.get("action"), f"codescout call {m[1]}")

    for n, line, fenced in kept:
        for m in re.finditer(r"mcp__codescout__(?:\(([a-z_|]+)\)|([a-z][a-z_]*))", line):
            for name in (m[1] or m[2]).split("|"):
                if name.strip("_") and name not in surface.served and name not in KNOWN:
                    out.append((n, f"mcp__codescout__{name}: no such tool"))
                elif name in retired:
                    out.append((n, f"mcp__codescout__{name}: codescout does not serve this tool"))
        for m in re.finditer(rf"(?<![\w])({words})(?![\w])", line) if words else ():
            if not re.search(r"mcp__codescout__(\([a-z_|]*)?$", line[:m.start()]):
                out.append((n, f"{m[1]}: codescout does not serve this tool"))
        spans = [line] if fenced else re.findall(r"\\`([^`]+?)\\`" if script else r"`([^`]+?)`", line)
        for span in spans:
            span = span.replace('\\"', '"')
            for m in re.finditer(r"(?:^|[;|(\"']|&&|<binary>)\s*(?:codescout |(?<=<binary>) ?)([a-z][a-z-]*)(?=[\s\\\"')]|$)", span):
                if m[1] not in surface.subcommands | NOUNS:
                    out.append((n, f"codescout {m[1]}: no such subcommand"))
            for m in re.finditer(r"codescout call ([a-z_]+)(?=\s|$)", span):
                if m[1] not in surface.tools and m[1] != "help":
                    out.append((n, f"codescout call {m[1]}: no such tool"))
    return sorted(set(out))


def skill_of(path):
    parts = Path(path).parts
    if "skills" in parts and parts.index("skills") + 1 < len(parts) - 1:
        skill = ROOT.joinpath(*parts[:parts.index("skills") + 2], "SKILL.md")
        if skill.is_file():
            return skill.read_text()
    return ""


def main(argv):
    binary = argv[argv.index("--bin") + 1] if "--bin" in argv else find_binary()
    if not binary:
        print("NOT CHECKED: no codescout binary (set CODESCOUT_BIN or give --bin)")
        return 3
    surface = Surface.read(binary)
    files = subprocess.run(["git", "-C", str(ROOT), "ls-files"], capture_output=True, text=True, check=True).stdout.splitlines()
    files = [f for f in files if re.search(r"\.(md|mjs|js|tsx?|py|sh|json)$", f) and not SKIP.search(f) and (ROOT / f).is_file()]
    findings, used = [], set()
    for name in sorted(surface.served - KNOWN):
        findings.append(f"scripts/check-codescout-surface.py: codescout serves `{name}`; add it to KNOWN")
    for f in files:
        for n, what in check(f, (ROOT / f).read_text(errors="replace"), surface, skill_of(f)):
            hit = next((e for e in EXEMPT if e[0] == f and re.search(rf"(?:^|__){e[1]}:", what)), None)
            if hit:
                used.add(hit)
            else:
                findings.append(f"{f}:{n}: {what}")
    findings += [f"{f}: the exemption for `{name}` matches nothing; remove it" for f, name in sorted(set(EXEMPT) - used)]
    print("\n".join(findings))
    print(f"{len(findings)} findings in {len(files)} files, judged by {binary}")
    return 1 if findings else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
