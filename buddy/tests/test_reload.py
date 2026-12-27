"""Tests for reload.py — SKILL.md 3-scope discovery + reload block emission."""
import os
from pathlib import Path

import pytest


def test_find_skill_md_project_scope(tmp_path, monkeypatch):
    from scripts.reload import find_skill_md
    project = tmp_path / "proj"
    proj_skill = project / ".claude" / "buddy" / "skills" / "foo-bar" / "SKILL.md"
    proj_skill.parent.mkdir(parents=True)
    proj_skill.write_text("# proj foo-bar")

    result = find_skill_md("foo-bar", plugin_root=tmp_path / "plug",
                           project_root=project)
    assert result == proj_skill


def test_find_skill_md_global_scope_when_no_project(tmp_path, monkeypatch):
    from scripts.reload import find_skill_md
    monkeypatch.setenv("BUDDY_HOME", str(tmp_path / "bh"))
    global_skill = tmp_path / "bh" / "skills" / "foo-bar" / "SKILL.md"
    global_skill.parent.mkdir(parents=True)
    global_skill.write_text("# global foo-bar")

    result = find_skill_md("foo-bar", plugin_root=tmp_path / "plug",
                           project_root=tmp_path / "proj")
    assert result == global_skill


def test_find_skill_md_builtin_scope_when_no_global_or_project(tmp_path):
    from scripts.reload import find_skill_md
    plug = tmp_path / "plug"
    builtin_skill = plug / "skills" / "foo-bar" / "SKILL.md"
    builtin_skill.parent.mkdir(parents=True)
    builtin_skill.write_text("# builtin foo-bar")

    result = find_skill_md("foo-bar", plugin_root=plug,
                           project_root=tmp_path / "proj")
    assert result == builtin_skill


def test_find_skill_md_precedence_project_over_global_over_builtin(tmp_path, monkeypatch):
    from scripts.reload import find_skill_md
    monkeypatch.setenv("BUDDY_HOME", str(tmp_path / "bh"))
    plug = tmp_path / "plug"
    project = tmp_path / "proj"

    for root in [plug / "skills" / "foo" / "SKILL.md",
                 tmp_path / "bh" / "skills" / "foo" / "SKILL.md",
                 project / ".claude" / "buddy" / "skills" / "foo" / "SKILL.md"]:
        root.parent.mkdir(parents=True)
        root.write_text(f"# {root}")

    result = find_skill_md("foo", plugin_root=plug, project_root=project)
    assert "proj" in str(result)


def test_find_skill_md_returns_none_when_missing(tmp_path):
    from scripts.reload import find_skill_md
    result = find_skill_md("nope", plugin_root=tmp_path / "p",
                           project_root=tmp_path / "q")
    assert result is None


def test_render_reload_block_contains_marker_and_skill_contents(tmp_path):
    from scripts.reload import render_reload_block
    plug = tmp_path / "plug"
    yeti = plug / "skills" / "debugging-yeti" / "SKILL.md"
    yeti.parent.mkdir(parents=True)
    yeti.write_text("# Debugging Yeti\nPatient. Methodical.")

    block = render_reload_block(
        specialists=["debugging-yeti"],
        new_sid="new-sid",
        prev_sid="prev-sid",
        source="resume",
        plugin_root=plug,
        project_root=tmp_path / "proj",
    )
    assert "buddy:reloaded" in block
    assert "new-sid" in block
    assert "prev-sid" in block
    assert "resume" in block
    assert "Patient. Methodical." in block
    assert "debugging-yeti" in block
    assert "arrives" in block.lower()  # arrival-line directive


def test_render_reload_block_multiple_specialists_separator(tmp_path):
    from scripts.reload import render_reload_block
    plug = tmp_path / "plug"
    for name in ("debugging-yeti", "prompt-hamsa"):
        f = plug / "skills" / name / "SKILL.md"
        f.parent.mkdir(parents=True)
        f.write_text(f"# {name} content")

    block = render_reload_block(
        specialists=["debugging-yeti", "prompt-hamsa"],
        new_sid="n", prev_sid="p", source="compact",
        plugin_root=plug, project_root=tmp_path / "proj",
    )
    assert "debugging-yeti content" in block
    assert "prompt-hamsa content" in block


def test_render_reload_block_skips_missing_specialist(tmp_path):
    from scripts.reload import render_reload_block
    plug = tmp_path / "plug"
    f = plug / "skills" / "debugging-yeti" / "SKILL.md"
    f.parent.mkdir(parents=True)
    f.write_text("# yeti")

    block = render_reload_block(
        specialists=["debugging-yeti", "ghost-specialist"],
        new_sid="n", prev_sid="p", source="resume",
        plugin_root=plug, project_root=tmp_path / "proj",
    )
    assert "debugging-yeti" in block
    # ghost is silently skipped — no crash
    assert "ghost-specialist" not in block or "(missing)" in block


def test_render_reload_block_empty_specialists_returns_empty(tmp_path):
    from scripts.reload import render_reload_block
    block = render_reload_block(
        specialists=[],
        new_sid="n", prev_sid="p", source="resume",
        plugin_root=tmp_path, project_root=tmp_path,
    )
    assert block == ""



def test_find_skill_md_sister_plugin_scope(tmp_path):
    """Sister-plugin scope: when plugin_root is in cache layout, find SKILL.md
    in sibling plugin's newest cached version."""
    from scripts.reload import find_skill_md
    # Simulate cache layout: <home>/.claude/plugins/cache/<marketplace>/buddy/<ver>
    cache = tmp_path / ".claude" / "plugins" / "cache" / "sdd-misc-plugins"
    buddy_root = cache / "buddy" / "0.7.7"
    buddy_root.mkdir(parents=True)
    # Sibling plugin with the target skill
    sibling_skill = cache / "codescout-companion" / "1.11.0" / "skills" / "reconnaissance" / "SKILL.md"
    sibling_skill.parent.mkdir(parents=True)
    sibling_skill.write_text("# Reconnaissance\nScout the seam.")

    result = find_skill_md(
        "reconnaissance",
        plugin_root=buddy_root,
        project_root=tmp_path / "proj",
    )
    assert result == sibling_skill


def test_find_skill_md_sister_plugin_newest_version_wins(tmp_path):
    """When multiple cached versions of a sibling plugin exist, the newest
    (sort-descending by directory name) is picked."""
    from scripts.reload import find_skill_md
    cache = tmp_path / ".claude" / "plugins" / "cache" / "sdd-misc-plugins"
    buddy_root = cache / "buddy" / "0.7.7"
    buddy_root.mkdir(parents=True)
    old = cache / "codescout-companion" / "1.10.0" / "skills" / "reconnaissance" / "SKILL.md"
    new = cache / "codescout-companion" / "1.11.0" / "skills" / "reconnaissance" / "SKILL.md"
    for p, text in ((old, "old"), (new, "new")):
        p.parent.mkdir(parents=True)
        p.write_text(text)

    result = find_skill_md(
        "reconnaissance",
        plugin_root=buddy_root,
        project_root=tmp_path / "proj",
    )
    assert result == new


def test_find_skill_md_sister_plugin_skipped_in_dev_layout(tmp_path):
    """Dev mode: plugin_root does not match cache layout — sister scope returns
    []. Falls through to None."""
    from scripts.reload import find_skill_md
    # Not under a 'cache' segment
    dev_root = tmp_path / "repo" / "buddy"
    dev_root.mkdir(parents=True)
    result = find_skill_md(
        "reconnaissance",
        plugin_root=dev_root,
        project_root=tmp_path / "proj",
    )
    assert result is None


def test_find_skill_md_sibling_repo_scope_flat_dev_layout(tmp_path):
    """Flat dev/source-repo layout: sibling plugins sit directly beside
    plugin_root with no version dir. A cross-plugin skill like reconnaissance,
    shipped by a sibling (codescout-companion), resolves via the sibling scope
    even though the cache-layout sister scope returns []."""
    from scripts.reload import find_skill_md
    repo = tmp_path / "claude-plugins"
    buddy_root = repo / "buddy"
    buddy_root.mkdir(parents=True)
    sibling_skill = repo / "codescout-companion" / "skills" / "reconnaissance" / "SKILL.md"
    sibling_skill.parent.mkdir(parents=True)
    sibling_skill.write_text("# Reconnaissance\nScout the seam.")

    result = find_skill_md(
        "reconnaissance",
        plugin_root=buddy_root,
        project_root=tmp_path / "proj",
    )
    assert result == sibling_skill


def test_find_skill_md_builtin_wins_over_sibling_repo(tmp_path):
    """Builtin scope (3) outranks the flat sibling scope (5): when buddy itself
    ships the skill, the sibling copy is not consulted."""
    from scripts.reload import find_skill_md
    repo = tmp_path / "claude-plugins"
    buddy_root = repo / "buddy"
    builtin = buddy_root / "skills" / "reconnaissance" / "SKILL.md"
    builtin.parent.mkdir(parents=True)
    builtin.write_text("# builtin recon")
    sibling = repo / "codescout-companion" / "skills" / "reconnaissance" / "SKILL.md"
    sibling.parent.mkdir(parents=True)
    sibling.write_text("# sibling recon")

    result = find_skill_md(
        "reconnaissance",
        plugin_root=buddy_root,
        project_root=tmp_path / "proj",
    )
    assert result == builtin


def test_find_skill_md_builtin_wins_over_sister(tmp_path):
    """Builtin scope (plugin_root/skills) wins over sister-plugin scope."""
    from scripts.reload import find_skill_md
    cache = tmp_path / ".claude" / "plugins" / "cache" / "sdd-misc-plugins"
    buddy_root = cache / "buddy" / "0.7.7"
    builtin = buddy_root / "skills" / "shared-skill" / "SKILL.md"
    builtin.parent.mkdir(parents=True)
    builtin.write_text("builtin")
    sister = cache / "other" / "1.0.0" / "skills" / "shared-skill" / "SKILL.md"
    sister.parent.mkdir(parents=True)
    sister.write_text("sister")

    result = find_skill_md(
        "shared-skill",
        plugin_root=buddy_root,
        project_root=tmp_path / "proj",
    )
    assert result == builtin



def test_find_skill_md_sister_semver_sort_beats_lex(tmp_path):
    """1.11.0 must beat 1.9.9 — lex sort would pick 1.9.9 incorrectly."""
    from scripts.reload import find_skill_md
    cache = tmp_path / ".claude" / "plugins" / "cache" / "sdd-misc-plugins"
    buddy_root = cache / "buddy" / "0.7.8"
    buddy_root.mkdir(parents=True)
    old = cache / "codescout-companion" / "1.9.9" / "skills" / "reconnaissance" / "SKILL.md"
    new = cache / "codescout-companion" / "1.11.0" / "skills" / "reconnaissance" / "SKILL.md"
    for p, text in ((old, "old-1.9.9"), (new, "new-1.11.0")):
        p.parent.mkdir(parents=True)
        p.write_text(text)

    result = find_skill_md(
        "reconnaissance",
        plugin_root=buddy_root,
        project_root=tmp_path / "proj",
    )
    assert result == new
    assert result.read_text() == "new-1.11.0"


def test_semver_key_non_semver_sorts_lower(tmp_path):
    """Non-numeric version names (e.g. 'dev', '0.7.8-rc1') must not crash and
    sort BELOW real semvers — otherwise a stray 'tmp' dir could shadow real
    releases."""
    from scripts.reload import _semver_key
    assert _semver_key("1.11.0") > _semver_key("1.9.9")
    assert _semver_key("1.0.0") > _semver_key("0.99.99")
    # non-semver sorts lower
    assert _semver_key("dev") < _semver_key("0.0.1")
    assert _semver_key("0.7.8-rc1") < _semver_key("0.7.8")


def test_global_skill_resolved_from_buddy_home(tmp_path, monkeypatch):
    from scripts.reload import find_skill_md
    monkeypatch.setenv("BUDDY_HOME", str(tmp_path / "bh"))
    skill = tmp_path / "bh" / "skills" / "codescout-pika" / "SKILL.md"
    skill.parent.mkdir(parents=True)
    skill.write_text("# pika\n")
    found = find_skill_md(
        "codescout-pika",
        plugin_root=tmp_path / "plugin",
        project_root=tmp_path / "proj",
    )
    assert found == skill


# --- frontmatter handling (2026-06-12 skill-loading bootstrap) ---

def test_strip_frontmatter_removes_leading_block():
    from scripts.reload import strip_frontmatter
    text = "---\nname: Foo\ndescription: bar\n---\n\n# The Foo\n\nbody"
    assert strip_frontmatter(text) == "# The Foo\n\nbody"


def test_strip_frontmatter_noop_without_block():
    from scripts.reload import strip_frontmatter
    assert strip_frontmatter("# The Foo\n--- not frontmatter") == "# The Foo\n--- not frontmatter"


def test_parse_frontmatter_flat_keys_and_inline_arrays():
    from scripts.reload import parse_frontmatter
    text = (
        "---\nname: Foo Bar\ndescription: does things\n"
        "inject_trackers: [docs/trackers/a.md, docs/trackers/b.md]\n"
        "inject_memory_topics: [gotchas]\n---\n# body"
    )
    meta = parse_frontmatter(text)
    assert meta["name"] == "Foo Bar"
    assert meta["inject_trackers"] == ["docs/trackers/a.md", "docs/trackers/b.md"]
    assert meta["inject_memory_topics"] == ["gotchas"]


def test_parse_frontmatter_empty_without_block():
    from scripts.reload import parse_frontmatter
    assert parse_frontmatter("# no frontmatter here") == {}


def test_render_reload_block_strips_frontmatter(tmp_path):
    from scripts.reload import render_reload_block
    plug = tmp_path / "plug"
    skill = plug / "skills" / "foo" / "SKILL.md"
    skill.parent.mkdir(parents=True)
    skill.write_text("---\nname: Foo\n---\n\n# The Foo\n\nvoice text")

    block = render_reload_block(
        ["foo"], new_sid="n", prev_sid="p", source="compact",
        plugin_root=plug, project_root=tmp_path / "proj",
    )
    assert "# The Foo" in block
    assert "name: Foo" not in block


def test_render_dismissal_notice_lists_names_and_instruction():
    from scripts.reload import render_dismissal_notice
    notice = render_dismissal_notice(
        ["debugging-yeti", "prompt-hamsa"],
        new_sid="new", prev_sid="prev", source="compact",
    )
    assert "buddy:dismissed-on-compact" in notice
    assert "debugging-yeti" in notice
    assert "prompt-hamsa" in notice
    assert "/buddy:summon" in notice
    # Release, don't re-inject: no SKILL.md bodies, no reload marker.
    assert "buddy:reloaded" not in notice


def test_render_dismissal_notice_empty_returns_empty():
    from scripts.reload import render_dismissal_notice
    assert render_dismissal_notice([], new_sid="n", prev_sid="p", source="compact") == ""


# ── over-cap spill (2026-09-01) ─────────────────────────────────────────────────
#
# CC truncates SessionStart hook stdout over its inline cap to a ~2 KB preview with
# no @ref handle. Measured on a real compaction: 44,702 B emitted, 1,789 B delivered
# (4.0%), behind a marker reading `buddy:reloaded`. These pin the mitigation.
# See docs/issues/archive/2026-09-01-reload-block-inlines-45kb-over-the-hook-stdout-cap.md.


def _big_skill(plug, directory, size=30000):
    """A specialist whose body exceeds `size` characters.

    `size` is ABSOLUTE on purpose — never `INLINE_CAP * n`. A fixture sized relative
    to the constant scales with it, so the spill tests below stay green even if the
    cap is raised to a value that would re-inline everything in production. Measured
    2026-09-01: with a relative fixture, all four spill tests passed at a cap of
    99,999,999. 30,000 sits above the largest real specialist (prompt-hamsa, ~22 KB)
    and above every plausible cap.
    """
    p = plug / "skills" / directory / "SKILL.md"
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text("# Big\n" + ("filler line to pad the body out.\n" * (size // 33)))
    return p


# Claude Code's own limit for the plain stdout of a hook, in characters.
CLAUDE_CODE_STDOUT_CAP = 10_000


@pytest.mark.parametrize("size", [9_200, 9_900, 10_500])
def test_no_inline_block_reaches_the_cap_of_claude_code(tmp_path, size):
    """A body near the limit is spilled, not sent inline and cut to a preview.

    The sizes and the limit are absolute: derived from INLINE_CAP they would follow a wrong value.
    9,200 fits the limit alone, but not with the memory nudges that the same hook prints.
    """
    from scripts.reload import render_reload_block
    plug, proj = tmp_path / "plug", tmp_path / "proj"
    proj.mkdir()
    skill = plug / "skills" / "reconnaissance" / "SKILL.md"
    skill.parent.mkdir(parents=True)
    skill.write_text("x" * size)

    block = render_reload_block(
        specialists=["reconnaissance"], new_sid="sid-1", prev_sid="sid-1", source="compact",
        plugin_root=plug, project_root=proj,
    )
    assert "payload-file=" in block
    assert len(block) < CLAUDE_CODE_STDOUT_CAP


def test_render_reload_block_spills_when_over_cap(tmp_path):
    from scripts.reload import INLINE_CAP, render_reload_block
    plug = tmp_path / "plug"
    proj = tmp_path / "proj"
    proj.mkdir()
    _big_skill(plug, "prompt-hamsa")

    block = render_reload_block(
        specialists=["prompt-hamsa"],
        new_sid="sid-1", prev_sid="prev", source="compact",
        plugin_root=plug, project_root=proj,
    )
    # stdout stays small — this is the whole point
    assert len(block) < INLINE_CAP
    assert f"payload-file={proj}/.buddy/sid-1/reload-payload-compact.md" in block
    # the body is NOT inline
    assert "filler line to pad the body out." not in block
    # ...but it IS on disk, in full, under the guard-exempt path
    spilled = proj / ".buddy" / "sid-1" / "reload-payload-compact.md"
    assert spilled.is_file()
    assert "filler line to pad the body out." in spilled.read_text()
    assert len(spilled.read_text()) > INLINE_CAP
    # no leftover temp file
    assert not list((proj / ".buddy" / "sid-1").glob(".*.tmp"))


def test_render_reload_block_spilled_form_keeps_the_arrival_instruction(tmp_path):
    """The instruction is what makes a reload observable; it must survive the spill.

    If it were spilled with the bodies, a truncated payload would take the arrival
    line with it and the reload would become invisible — the exact silent failure
    this mitigation exists to remove.
    """
    from scripts.reload import INLINE_CAP, render_reload_block
    plug = tmp_path / "plug"
    proj = tmp_path / "proj"
    proj.mkdir()
    _big_skill(plug, "prompt-hamsa")

    block = render_reload_block(
        specialists=["prompt-hamsa"],
        new_sid="sid-2", prev_sid="prev", source="compact",
        plugin_root=plug, project_root=proj,
    )
    assert "arrives" in block.lower()
    assert "prompt-hamsa" in block
    assert "buddy:reloaded" in block
    assert "sid-2" in block and "prev" in block and "compact" in block
    # and it tells the model to use native Read, not read_file
    assert "`Read`" in block
    assert "not `read_file`" in block


def test_render_reload_block_spilled_pointer_reads_only_when_the_body_is_missing(tmp_path):
    """Claude Code re-attaches Skill-tool skills itself after a compaction (an
    `invoked_skills` attachment), so the same body can already be in context.

    Measured 2026-11-24..26 over 47 + 24 compactions: `reconnaissance` was in invoked_skills
    in 24 and 17, complete every time (12,534 chars), and the buddy payload copied it again.
    It was missing from invoked_skills in 23 and a few others (older sessions, cap eviction),
    where the payload is the only copy. The decision therefore stays with the model, which
    can see the attachment: the pointer must make the Read conditional, not unconditional.
    """
    from scripts.reload import render_reload_block
    plug = tmp_path / "plug"
    proj = tmp_path / "proj"
    proj.mkdir()
    _big_skill(plug, "reconnaissance")

    block = render_reload_block(
        specialists=["reconnaissance"],
        new_sid="sid-cond", prev_sid="sid-cond", source="compact",
        plugin_root=plug, project_root=proj,
    )
    assert f"payload-file={proj}/.buddy/sid-cond/reload-payload-compact.md" in block
    assert "Read that one file now" not in block, "the Read is still unconditional"
    # the condition and its opposite are both stated, so the model cannot guess
    assert "already in your context" in block
    assert "do not read" in block.lower()
    # the guard-exempt `Read` advice survives
    assert "`Read`" in block and "not `read_file`" in block



def test_render_reload_block_inlines_when_under_cap(tmp_path):
    """Under the cap, behaviour is unchanged — no pointer, no file written."""
    from scripts.reload import render_reload_block
    plug = tmp_path / "plug"
    proj = tmp_path / "proj"
    proj.mkdir()
    yeti = plug / "skills" / "debugging-yeti" / "SKILL.md"
    yeti.parent.mkdir(parents=True)
    yeti.write_text("# Debugging Yeti\nPatient. Methodical.")

    block = render_reload_block(
        specialists=["debugging-yeti"],
        new_sid="sid-3", prev_sid="prev", source="compact",
        plugin_root=plug, project_root=proj,
    )
    assert "Patient. Methodical." in block
    assert "payload-file=" not in block
    assert not (proj / ".buddy" / "sid-3").exists()


def test_render_reload_block_falls_back_to_inline_when_spill_fails(tmp_path):
    """A failed spill must inline, not drop.

    Truncated-to-2KB is bad; silently emitting nothing after the instruction has
    promised the user an arrival line is worse.
    """
    from scripts.reload import INLINE_CAP, render_reload_block
    plug = tmp_path / "plug"
    proj = tmp_path / "proj"
    proj.mkdir()
    _big_skill(plug, "prompt-hamsa")
    # .buddy exists as a FILE, so mkdir of .buddy/<sid> raises OSError
    (proj / ".buddy").write_text("not a directory")

    block = render_reload_block(
        specialists=["prompt-hamsa"],
        new_sid="sid-4", prev_sid="prev", source="compact",
        plugin_root=plug, project_root=proj,
    )
    assert "payload-file=" not in block
    assert "filler line to pad the body out." in block  # inlined
    assert "arrives" in block.lower()


def test_render_reload_block_no_sid_inlines_rather_than_spilling(tmp_path):
    """With no session id there is no .buddy/<sid>/ to spill into."""
    from scripts.reload import INLINE_CAP, render_reload_block
    plug = tmp_path / "plug"
    proj = tmp_path / "proj"
    proj.mkdir()
    _big_skill(plug, "prompt-hamsa")

    block = render_reload_block(
        specialists=["prompt-hamsa"],
        new_sid="", prev_sid="prev", source="compact",
        plugin_root=plug, project_root=proj,
    )
    assert "payload-file=" not in block
    assert "filler line to pad the body out." in block


def test_spill_to_session_dir_is_shared_by_summon_and_reload(tmp_path):
    """One implementation, two filenames — the two paths must not collide.

    summon_bootstrap.spill_payload delegates here; a second copy of the atomic-write
    discipline is how the two would drift.
    """
    from scripts import buddy_paths
    from scripts.summon_bootstrap import spill_payload
    proj = tmp_path / "proj"
    proj.mkdir()

    a = spill_payload("summon body", "prompt-hamsa", proj, "sid-5")
    b = buddy_paths.spill_to_session_dir("reload body", "reload-payload-compact.md", proj, "sid-5")
    assert a == str(proj / ".buddy/sid-5/summon-payload-prompt-hamsa.md")
    assert b == str(proj / ".buddy/sid-5/reload-payload-compact.md")
    assert a != b
    assert Path(a).read_text() == "summon body"
    assert Path(b).read_text() == "reload body"


def test_spill_to_session_dir_returns_none_on_failure(tmp_path):
    from scripts import buddy_paths
    proj = tmp_path / "proj"
    proj.mkdir()
    (proj / ".buddy").write_text("not a directory")
    assert buddy_paths.spill_to_session_dir("x", "y.md", proj, "sid-6") is None


def test_render_reload_block_reserved_shrinks_the_budget(tmp_path):
    """`reserved` accounts for what the CALLER also writes to the same stdout.

    CC caps a hook's TOTAL stdout, not this block. handle_session_start writes a
    dismissal notice alongside the reload block, so a block sized against the bare
    cap could still push the sum over it. A body that fits with reserved=0 must
    spill once the sibling output is declared.
    """
    from scripts.reload import INLINE_CAP, render_reload_block
    plug = tmp_path / "plug"
    proj = tmp_path / "proj"
    proj.mkdir()
    # Sized to land just UNDER the bare cap, so `reserved` is the only thing
    # that can push it over — absolute, never derived from INLINE_CAP.
    body = "x" * (INLINE_CAP - 1200)
    p = plug / "skills" / "mid" / "SKILL.md"
    p.parent.mkdir(parents=True)
    p.write_text("# Mid\n" + body)

    common = dict(
        specialists=["mid"], new_sid="sid-r", prev_sid="p", source="compact",
        plugin_root=plug, project_root=proj,
    )
    inline = render_reload_block(**common, reserved=0)
    assert "payload-file=" not in inline, "should fit with nothing reserved"

    spilled = render_reload_block(**common, reserved=5000)
    assert "payload-file=" in spilled, "reserving 5000 must push it over budget"
    assert len(spilled) < len(inline)


def test_render_reload_block_reserved_defaults_to_zero_and_ignores_negatives(tmp_path):
    """Default is unchanged behaviour; a negative reserve cannot widen the budget."""
    from scripts.reload import INLINE_CAP, render_reload_block
    plug = tmp_path / "plug"
    proj = tmp_path / "proj"
    proj.mkdir()
    _big_skill(plug, "prompt-hamsa")
    common = dict(
        specialists=["prompt-hamsa"], new_sid="sid-n", prev_sid="p", source="compact",
        plugin_root=plug, project_root=proj,
    )
    assert "payload-file=" in render_reload_block(**common)
    # a negative reserve must not raise the cap above INLINE_CAP
    assert "payload-file=" in render_reload_block(**common, reserved=-INLINE_CAP * 10)


def test_session_start_total_stdout_stays_under_the_cap(tmp_path, capsys):
    """The bound that actually matters: the whole hook's stdout, not one message.

    Exercises the real handle_session_start, which resolves `reconnaissance` through
    find_skill_md's sibling-repo scope and so reloads the ACTUAL skill — the case the
    per-block cap could not see, since the hook has five stdout writers.

    The non-emptiness assertions are load-bearing: `len(out) < INLINE_CAP` is also
    true of no output at all, so without them this passes in a world where the reload
    silently never fires.
    """
    from scripts import hook_helpers
    from scripts.reload import INLINE_CAP
    proj = tmp_path / "proj"
    (proj / ".codescout").mkdir(parents=True)
    (proj / ".codescout" / "project.toml").write_text('[project]\nname="probe"\n')
    (proj / ".git").mkdir()
    (proj / ".buddy" / "sid-total").mkdir(parents=True)
    (proj / ".buddy" / "sid-total" / "loaded_skills.json").write_text(
        '{"skills": {"codescout-companion:reconnaissance": {"count": 1, "last_ts": 1}}}'
    )

    hook_helpers.handle_session_start(
        {
            "cwd": str(proj),
            "session_id": "sid-total",
            "source": "compact",
            "timestamp": 1788280000,
        },
        tmp_path / "state.json",
    )
    out = capsys.readouterr().out
    # the reload actually happened...
    assert out, "no stdout at all — the reload never fired, so the bound proves nothing"
    assert "buddy:reloaded" in out
    # ...and the WHOLE hook's output stayed inside the budget
    assert len(out) < INLINE_CAP, f"total hook stdout {len(out)} B exceeds the budget"
    # the real body arrives whole: inline while it fits, else in the spill file. Which one depends
    # on the size of the skill; the spill path itself is pinned above with synthetic bodies.
    real = Path(__file__).resolve().parents[2] / "codescout-companion/skills/reconnaissance/SKILL.md"
    last_line = real.read_text().rstrip().splitlines()[-1]
    if "payload-file=" in out:
        delivered = (proj / ".buddy" / "sid-total" / "reload-payload-compact.md").read_text()
    else:
        delivered = out
    assert "# /codescout-companion:reconnaissance" in delivered
    assert last_line in delivered


@pytest.mark.parametrize("transcript, sent", [
    ("/profile/projects/-probe/sid-h.jsonl", False),                                   # Claude Code re-attaches it itself
    ("/codex/sessions/2026/12/26/rollout-2026-12-26T09-33-38-sid-h.jsonl", True),      # Codex
    (None, True),                                                                      # OpenCode names no transcript
])
def test_reconnaissance_is_sent_only_where_the_harness_does_not_bring_it_back(tmp_path, capsys, transcript, sent):
    from scripts import hook_helpers, state as state_mod
    proj = tmp_path / "proj"
    (proj / ".codescout").mkdir(parents=True)
    (proj / ".codescout" / "project.toml").write_text("[project]\n")
    session = proj / ".buddy" / "sid-h"
    session.mkdir(parents=True)
    (session / "loaded_skills.json").write_text('{"skills": {"codescout-companion:reconnaissance": {}}}')
    state = state_mod.default_state()
    state.update(current_session_id="sid-h", active_specialists=["debugging-yeti"])
    state_mod.save_state(session / "state.json", state)
    event = {"cwd": str(proj), "session_id": "sid-h", "source": "compact", "timestamp": 1788280000}
    if transcript:
        event["transcript_path"] = transcript

    hook_helpers.handle_session_start(event, session / "state.json")
    out = capsys.readouterr().out
    assert ("# /codescout-companion:reconnaissance" in out) is sent
    assert "debugging-yeti" in out, "the release notice of a specialist does not depend on the harness"


def test_render_reload_block_a_skill_gets_a_plain_line_not_a_persona_arrival(tmp_path):
    """`reconnaissance` is a skill with no voice. Telling the model to write
    "The Reconnaissance arrives" invents a persona; a reloaded skill gets a
    plain one-line notice, and only a specialist gets the arrival line.
    """
    from scripts.reload import render_reload_block
    plug = tmp_path / "plug"
    for name in ("reconnaissance", "debugging-yeti"):
        f = plug / "skills" / name / "SKILL.md"
        f.parent.mkdir(parents=True)
        f.write_text(f"# {name}\nbody of {name}")

    skill_only = render_reload_block(
        specialists=["reconnaissance"],
        new_sid="s", prev_sid="s", source="compact",
        plugin_root=plug, project_root=tmp_path / "proj",
    )
    assert "arrives" not in skill_only.lower()
    assert "persona" in skill_only.lower()  # told NOT to invent one
    assert "*Reloaded reconnaissance from compact.*" in skill_only

    mixed = render_reload_block(
        specialists=["reconnaissance", "debugging-yeti"],
        new_sid="s", prev_sid="s", source="resume",
        plugin_root=plug, project_root=tmp_path / "proj",
    )
    assert "*Reloaded reconnaissance from resume.*" in mixed
    assert "arrives" in mixed.lower()  # the specialist still gets one
