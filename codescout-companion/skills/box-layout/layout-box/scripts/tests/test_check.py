"""Tests for `check.py` of the `layout-box` template: what it reports for `proposal` entries, and that it writes nothing.

A fake `codescout` module goes into `sys.modules` (through `monkeypatch`, so it never leaks into another test file)
before the verb loads. It has no write method, so a verb that files, closes or edits anything fails with an
`AttributeError`. The entry files are real files in `tmp_path`, with their fields in the YAML frontmatter.
"""
import importlib.util
import sys
import types
from pathlib import Path

import pytest

VERB_PATH = Path(__file__).resolve().parent.parent / "check.py"
BOX = "codescout/layout"
REFUSAL = "NOT DONE — "


class FakeCodescout(types.ModuleType):
    class CodescoutError(Exception):
        pass

    def __init__(self, answer=None, error=None):
        super().__init__("codescout")
        self.answer = answer
        self.error = error
        self.calls = []

        class Box:
            def key(self):
                return BOX

        self.box = Box()

    def run(self, *argv):
        self.calls.append(argv)
        if self.error:
            raise self.error
        return self.answer


@pytest.fixture
def load(monkeypatch):
    def _load(fake):
        monkeypatch.setitem(sys.modules, "codescout", fake)
        spec = importlib.util.spec_from_file_location("layout_check", VERB_PATH)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        return module

    return _load


FIELDS = {
    "decision": "approved",
    "finding": "homeless",
    "outcome": "none",
    "project": "t",
    "source": "a",
    "target": "archive",
}


def entry_text(fields, entry_kind="proposal"):
    """An entry file as `codescout box ... add` writes it: flat frontmatter, then the reason."""
    lines = ["---", "kind: entry", "status: open", "title: 't: x'", "created: 2026-12-10", f"entry_kind: {entry_kind}"]
    lines += [f"{name}: {value}" for name, value in sorted(fields.items())]
    lines += ["log:", "- '2026-12-10 open created codescout:x'", "status_since: 2026-12-10", "---", "", "reason", ""]
    return "\n".join(lines)


def project_with(tmp_path, monkeypatch, files):
    """`files` maps a key to (kind, fields); returns the `list --json` answer for those entries."""
    monkeypatch.setenv("CODESCOUT_PROJECT", str(tmp_path))
    entries = []
    for key, (kind, fields) in files.items():
        rel = f"docs/boxes/codescout/layout/{key}.md"
        (tmp_path / rel).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / rel).write_text(entry_text(fields, kind), encoding="utf-8")
        entries.append({"key": key, "kind": kind, "status": "open", "title": key, "path": rel})
    return {"entries": entries}


def test_complete_proposal_has_no_finding(tmp_path, monkeypatch, capsys, load):
    answer = project_with(tmp_path, monkeypatch, {"p": ("proposal", FIELDS)})
    assert load(FakeCodescout(answer)).main([]) == 0
    assert capsys.readouterr().out.strip() == ""


@pytest.mark.parametrize(
    "target",
    ["mv:hygiene/hygiene", "new:hygiene-box hygiene/hygiene", "summary:one new sentence", "archive", "no-box"],
)
def test_each_target_form_is_accepted(target, tmp_path, monkeypatch, load):
    answer = project_with(tmp_path, monkeypatch, {"p": ("proposal", {**FIELDS, "target": target})})
    assert load(FakeCodescout(answer)).main([]) == 0


def test_existing_collection_target_is_accepted(tmp_path, monkeypatch, capsys, load):
    assert run_with(tmp_path, monkeypatch, load, target="knowledge/patterns", proposed_target="quality/bugs") == 0
    assert capsys.readouterr().out.strip() == ""


@pytest.mark.parametrize("bad", ["a/b/c", "knowledge patterns", "Knowledge/Patterns"])
def test_three_segment_or_spaced_target_is_a_finding(bad, tmp_path, monkeypatch, capsys, load):
    assert run_with(tmp_path, monkeypatch, load, target=bad) == 1
    line = capsys.readouterr().out.strip()
    assert bad in line
    assert "<box>/<collection>" in line
    assert run_with(tmp_path, monkeypatch, load, proposed_target=bad) == 1
    assert "proposed_target" in capsys.readouterr().out


@pytest.mark.parametrize("value", ["'archive'", '"archive"'])
def test_a_quoted_value_is_read_without_its_quotes(value, tmp_path, monkeypatch, load):
    answer = project_with(tmp_path, monkeypatch, {"p": ("proposal", {**FIELDS, "target": value})})
    assert load(FakeCodescout(answer)).main([]) == 0


@pytest.mark.parametrize("field", sorted(FIELDS))
def test_missing_field_is_named(field, tmp_path, monkeypatch, capsys, load):
    fields = {k: v for k, v in FIELDS.items() if k != field}
    answer = project_with(tmp_path, monkeypatch, {"p": ("proposal", fields)})
    assert load(FakeCodescout(answer)).main([]) == 1
    line = capsys.readouterr().out.strip()
    assert line == f"p: missing field {field}"


def test_an_empty_field_is_missing(tmp_path, monkeypatch, capsys, load):
    answer = project_with(tmp_path, monkeypatch, {"p": ("proposal", {**FIELDS, "source": "''"})})
    assert load(FakeCodescout(answer)).main([]) == 1
    assert "p: missing field source" in capsys.readouterr().out


def run_with(tmp_path, monkeypatch, load, **overrides):
    answer = project_with(tmp_path, monkeypatch, {"p": ("proposal", {**FIELDS, **overrides})})
    return load(FakeCodescout(answer)).main([])


def test_block_scalar_target_is_read_by_its_text(tmp_path, monkeypatch, capsys, load):
    # what the binary writes for a value with a newline: `target: |-` and indented lines
    assert run_with(tmp_path, monkeypatch, load, target="|-\n  summary:line one\n  line two") == 0
    assert capsys.readouterr().out.strip() == ""


def test_block_scalar_with_bad_prefix_names_the_real_text(tmp_path, monkeypatch, capsys, load):
    assert run_with(tmp_path, monkeypatch, load, target="|-\n  move it:\n  x") == 1
    line = capsys.readouterr().out.strip()
    assert "move it:" in line
    assert "|-" not in line


def test_block_scalar_header_with_indent_indicator(tmp_path, monkeypatch, capsys, load):
    assert run_with(tmp_path, monkeypatch, load, target="|2-\n    archive\n    second line") == 0
    assert capsys.readouterr().out.strip() == ""


def test_block_scalar_with_trailing_newline_header(tmp_path, monkeypatch, capsys, load):
    assert run_with(tmp_path, monkeypatch, load, target="|\n  no-box\n  more") == 0


def test_an_empty_block_scalar_is_missing(tmp_path, monkeypatch, capsys, load):
    assert run_with(tmp_path, monkeypatch, load, source="|-") == 1
    assert "p: missing field source" in capsys.readouterr().out


def test_single_quoted_value_with_escaped_quote(tmp_path, monkeypatch, capsys, load):
    # what the binary writes for the value `'archive`
    assert run_with(tmp_path, monkeypatch, load, target="'''archive'") == 1
    assert "`'archive`" in capsys.readouterr().out
    assert run_with(tmp_path, monkeypatch, load, source="'#d leading hash'") == 0


def test_bad_target_prefix_is_a_finding(tmp_path, monkeypatch, capsys, load):
    answer = project_with(tmp_path, monkeypatch, {"p": ("proposal", {**FIELDS, "target": "move it somewhere"})})
    assert load(FakeCodescout(answer)).main([]) == 1
    line = capsys.readouterr().out.strip()
    assert line.startswith("p: ")
    assert "move it somewhere" in line


def test_a_missing_target_is_not_also_a_bad_prefix(tmp_path, monkeypatch, capsys, load):
    fields = {k: v for k, v in FIELDS.items() if k != "target"}
    answer = project_with(tmp_path, monkeypatch, {"p": ("proposal", fields)})
    assert load(FakeCodescout(answer)).main([]) == 1
    assert len(capsys.readouterr().out.strip().splitlines()) == 1


def test_every_finding_is_reported(tmp_path, monkeypatch, capsys, load):
    bad = {k: v for k, v in FIELDS.items() if k != "outcome"}
    answer = project_with(
        tmp_path, monkeypatch, {"a": ("proposal", bad), "b": ("proposal", {**FIELDS, "target": "elsewhere"})}
    )
    assert load(FakeCodescout(answer)).main([]) == 1
    lines = capsys.readouterr().out.strip().splitlines()
    assert [line.split(":")[0] for line in lines] == ["a", "b"]


def test_friction_entries_are_ignored(tmp_path, monkeypatch, capsys, load):
    answer = project_with(tmp_path, monkeypatch, {"f": ("friction", {"project": "t"})})
    assert load(FakeCodescout(answer)).main([]) == 0
    assert capsys.readouterr().out.strip() == ""


def test_check_writes_nothing(tmp_path, monkeypatch, load):
    answer = project_with(tmp_path, monkeypatch, {"p": ("proposal", {**FIELDS, "target": "bad"})})
    before = {p: p.read_text(encoding="utf-8") for p in tmp_path.rglob("*.md")}
    fake = FakeCodescout(answer)
    assert load(fake).main([]) == 1
    assert {p: p.read_text(encoding="utf-8") for p in tmp_path.rglob("*.md")} == before
    assert [c[:1] for c in fake.calls] == [("box",)]
    assert fake.calls[0][-2:] == ("list", "--json")


def test_check_takes_no_arguments(capsys, load):
    assert load(FakeCodescout({"entries": []})).main(["x"]) == 2
    assert capsys.readouterr().out.startswith(REFUSAL)


def test_unreadable_list_is_a_refusal(capsys, load):
    fake = FakeCodescout(error=FakeCodescout.CodescoutError("boom"))
    assert load(fake).main([]) == 2
    assert capsys.readouterr().out.startswith(REFUSAL)


def test_an_answer_without_entries_is_a_refusal(capsys, load):
    assert load(FakeCodescout({"shown": False})).main([]) == 2
    assert "no `entries` list" in capsys.readouterr().out


def test_an_unreadable_file_is_a_refusal(tmp_path, monkeypatch, capsys, load):
    monkeypatch.setenv("CODESCOUT_PROJECT", str(tmp_path))
    answer = {"entries": [{"key": "r", "kind": "proposal", "status": "open", "path": "docs/missing.md"}]}
    assert load(FakeCodescout(answer)).main([]) == 2
    assert "cannot read" in capsys.readouterr().out
