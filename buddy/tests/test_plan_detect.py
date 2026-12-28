import json
from pathlib import Path

import pytest

from scripts import buddy_paths
from scripts.hook_helpers import detect_plan_touch, _matches_plan_glob


PROJECT_ROOT = Path("/home/user/myproject")


@pytest.fixture(autouse=True)
def claude_profile(tmp_path, monkeypatch):
    monkeypatch.delenv("BUDDY_HOOK_PROFILE_DIR", raising=False)
    monkeypatch.setenv("CLAUDE_CONFIG_DIR", str(tmp_path))
    return tmp_path


def make_event(tool_name, **tool_input):
    return {"tool_name": tool_name, "tool_input": tool_input}


def test_native_edit_plan_path(tmp_path):
    event = make_event(
        "Edit",
        file_path="/home/user/myproject/docs/superpowers/plans/foo.md",
    )
    assert detect_plan_touch(event, PROJECT_ROOT) == "docs/superpowers/plans/foo.md"


def test_native_write_plan_path():
    event = make_event(
        "Write",
        file_path="/home/user/myproject/docs/superpowers/specs/foo.md",
    )
    assert detect_plan_touch(event, PROJECT_ROOT) == "docs/superpowers/specs/foo.md"


def test_native_read_plan_path():
    event = make_event(
        "Read",
        file_path="/home/user/myproject/docs/superpowers/plans/x.md",
    )
    assert detect_plan_touch(event, PROJECT_ROOT) == "docs/superpowers/plans/x.md"


def test_codescout_read_file_plan():
    event = make_event(
        "mcp__codescout__read_file",
        path="docs/superpowers/plans/foo.md",
    )
    assert detect_plan_touch(event, PROJECT_ROOT) == "docs/superpowers/plans/foo.md"


def test_codescout_read_markdown_plan():
    event = make_event(
        "mcp__codescout__read_markdown",
        path="docs/superpowers/specs/foo.md",
    )
    assert detect_plan_touch(event, PROJECT_ROOT) == "docs/superpowers/specs/foo.md"


def test_codescout_edit_file_plan():
    event = make_event(
        "mcp__codescout__edit_file",
        path="docs/superpowers/plans/foo.md",
    )
    assert detect_plan_touch(event, PROJECT_ROOT) == "docs/superpowers/plans/foo.md"


def test_codescout_create_file_plan():
    event = make_event(
        "mcp__codescout__create_file",
        path="docs/superpowers/plans/foo.md",
    )
    assert detect_plan_touch(event, PROJECT_ROOT) == "docs/superpowers/plans/foo.md"


def test_codescout_edit_code_plan():
    event = make_event(
        "mcp__codescout__edit_code",
        path="docs/superpowers/plans/foo.md",
    )
    assert detect_plan_touch(event, PROJECT_ROOT) == "docs/superpowers/plans/foo.md"


def test_codescout_edit_markdown_plan():
    event = make_event(
        "mcp__codescout__edit_markdown",
        path="docs/superpowers/plans/foo.md",
    )
    assert detect_plan_touch(event, PROJECT_ROOT) == "docs/superpowers/plans/foo.md"


def test_path_outside_glob_returns_none():
    event = make_event(
        "Edit",
        file_path="/home/user/myproject/scripts/state.py",
    )
    assert detect_plan_touch(event, PROJECT_ROOT) is None


def test_path_outside_project_returns_none():
    event = make_event("Edit", file_path="/etc/hosts")
    assert detect_plan_touch(event, PROJECT_ROOT) is None


def test_unknown_tool_returns_none():
    event = make_event("SomeUnknownTool", file_path="docs/superpowers/plans/foo.md")
    assert detect_plan_touch(event, PROJECT_ROOT) is None


def test_missing_tool_input_returns_none():
    event = {"tool_name": "Edit"}
    assert detect_plan_touch(event, PROJECT_ROOT) is None


def test_empty_path_returns_none():
    event = make_event("Edit", file_path="")
    assert detect_plan_touch(event, PROJECT_ROOT) is None


def test_profile_override_single_glob(claude_profile, monkeypatch):
    (claude_profile / "buddy-plan-globs").write_text(" custom/*.md \n")
    monkeypatch.setenv("BUDDY_PLAN_GLOBS", "old/*.md")
    custom = make_event("Edit", file_path="custom/foo.md")
    legacy = make_event("Edit", file_path="old/foo.md")
    default = make_event("Edit", file_path="docs/superpowers/plans/foo.md")
    assert detect_plan_touch(custom, PROJECT_ROOT) == "custom/foo.md"
    assert detect_plan_touch(legacy, PROJECT_ROOT) is None
    assert detect_plan_touch(default, PROJECT_ROOT) is None


def test_profile_override_multi_glob(claude_profile):
    (claude_profile / "buddy-plan-globs").write_text("a/*.md : b/*.md\n")
    assert _matches_plan_glob("a/foo.md")
    assert _matches_plan_glob("b/foo.md")


def test_relative_native_path_passes_through():
    event = make_event("Edit", file_path="docs/superpowers/plans/foo.md")
    assert detect_plan_touch(event, PROJECT_ROOT) == "docs/superpowers/plans/foo.md"


@pytest.mark.parametrize("content", [b"", b" : :\n", b"a/*.md\nb/*.md\n", b"\xff"])
def test_invalid_profile_glob_uses_defaults(claude_profile, content):
    (claude_profile / "buddy-plan-globs").write_bytes(content)
    assert _matches_plan_glob("docs/superpowers/plans/foo.md")
    assert not _matches_plan_glob("a/foo.md")


def test_codex_install_uses_its_profile_instead_of_claude(claude_profile, monkeypatch):
    (claude_profile / "buddy-plan-globs").write_text("claude/*.md")
    codex = claude_profile / "codex"
    codex.mkdir()
    (codex / "buddy-plan-globs").write_text("codex/*.md")
    monkeypatch.setenv("CODEX_HOME", str(codex))
    module = codex / "plugins/cache/sdd-misc-plugins/buddy/1.0/scripts/buddy_paths.py"
    monkeypatch.setattr(buddy_paths, "__file__", str(module))
    assert _matches_plan_glob("codex/foo.md")
    assert not _matches_plan_glob("claude/foo.md")


def test_matches_plan_glob_default():
    assert _matches_plan_glob("docs/superpowers/plans/foo.md")
    assert _matches_plan_glob("docs/superpowers/specs/foo.md")
    assert not _matches_plan_glob("scripts/state.py")


PLAN = "docs/superpowers/plans/p.md"
RECORDED_PATCH = json.loads((Path(__file__).resolve().parents[2] / "tests/fixtures/codex-payloads/patch.json").read_text())


@pytest.mark.parametrize("cwd, lines, touched", [
    ("", [f"*** Add File: {PLAN}", "+x"], PLAN),
    ("", ["*** Update File: a.py", "@@", "-a", "+b", f"*** Update File: {PLAN}", "@@", "-a", "+b"], PLAN),
    ("", [f"*** Add File: {PROJECT_ROOT}/{PLAN}", "+x"], PLAN),
    ("docs", ["*** Add File: superpowers/plans/p.md", "+x"], PLAN),
    ("sub", [f"*** Add File: ../{PLAN}", "+x"], PLAN),
    ("sub", [f"*** Add File: {PLAN}", "+x"], None),
    ("", ["*** Update File: draft.md", f"*** Move to: {PLAN}", "@@", "-a", "+b"], PLAN),
    ("", [f"*** Update File: {PLAN}", "*** Move to: old.md", "@@", "-a", "+b"], None),
    ("", [f"*** Delete File: {PLAN}"], None),
    ("", ["*** Update File: a.md", "@@", f" *** Add File: {PLAN}", "-a", "+b"], None),
    ("", ["*** Update File: a.md", "*** Move to: b.md", "@@", f" *** Add File: {PLAN}", "-a", "+b"], None),
    ("", [f"  *** Add File: {PLAN}", "+x"], PLAN),
    ("", ["*** Add File: a.md", f"+*** Add File: {PLAN}"], None),
    ("", [f"*** Add File: /elsewhere/{PLAN}", "+x"], None),
])
def test_codex_patch_plan_path(cwd, lines, touched):
    """The recorded call, with another patch text."""
    patch = "\n".join(["*** Begin Patch", *lines, "*** End Patch"])
    event = {**RECORDED_PATCH, "cwd": str(PROJECT_ROOT / cwd), "tool_input": {"command": patch}}
    assert detect_plan_touch(event, PROJECT_ROOT) == touched


def test_codex_patch_in_a_session_started_through_a_link(tmp_path):
    root = tmp_path / "real"
    root.mkdir()
    (tmp_path / "link").symlink_to(root)
    event = {**RECORDED_PATCH, "cwd": str(tmp_path / "link"), "tool_input": {"command": f"*** Begin Patch\n*** Add File: {PLAN}\n+x\n*** End Patch"}}
    assert detect_plan_touch(event, root.resolve()) == PLAN
