"""Tests for the `record` verb of the `codescout/layout` collection.

The verb is loaded by path, with a fake `codescout` module in `sys.modules`: no test runs a real
binary or touches the real collection.
"""
import datetime
import importlib.util
import io
import json
import subprocess
import sys
import time
import types
from pathlib import Path

import pytest

VERB_PATH = Path(__file__).resolve().parent.parent / "record.py"
ROOT = "/home/dev/checkout"
PROJECT = "checkout"
BOX_DIR = "docs/boxes/codescout/layout"
REFUSAL = "NOT DONE — "
TODAY = "2026-12-10"


class FakeCodescout(types.ModuleType):
    """A stand-in for the helper module: records every create and answers `find_iter` from rows."""

    class CodescoutError(Exception):
        pass

    def __init__(self):
        super().__init__("codescout")
        self.creates = []
        self.live_rows = []
        self.finds = []
        fake = self

        class Doc:
            def find_iter(self, *, page=200, **filters):
                fake.finds.append(filters)
                return iter(fake.live_rows)

            def create(self, **args):
                fake.creates.append(args)
                return {"key": f"2026-12-10-entry-{len(fake.creates)}"}

        class Box:
            def key(self):
                return "codescout/layout"

            def dir(self):
                return BOX_DIR

        self.doc = Doc()
        self.box = Box()


@pytest.fixture
def world(monkeypatch):
    fake = FakeCodescout()
    monkeypatch.setitem(sys.modules, "codescout", fake)
    monkeypatch.setenv("CODESCOUT_PROJECT", ROOT)
    spec = importlib.util.spec_from_file_location("layout_record_under_test", VERB_PATH)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    monkeypatch.setattr(module, "today", lambda: TODAY)
    fake.verb = module
    return fake


def row(**over):
    base = {
        "finding": "homeless",
        "source": "docs/trackers/a.md",
        "target": "mv:quality/bugs",
        "decision": "approved",
        "outcome": "done",
        "reason": "the operator agreed",
    }
    base.update(over)
    return base


def lines(*rows):
    return "\n".join(r if isinstance(r, str) else json.dumps(r) for r in rows) + "\n"


def run(world, monkeypatch, capsys, stdin, argv=()):
    monkeypatch.setattr(sys, "stdin", io.StringIO(stdin))
    code = world.verb.main(list(argv))
    return code, capsys.readouterr().out


def refused(world, monkeypatch, capsys, stdin, argv=()):
    code, out = run(world, monkeypatch, capsys, stdin, argv)
    assert code == 2, out
    assert out.startswith(REFUSAL), out
    assert world.creates == []
    return out


def test_files_one_entry_per_row(world, monkeypatch, capsys):
    rows = [
        row(source="docs/trackers/a.md"),
        row(finding="unused", source="docs/boxes/x/y", target="archive", decision="rejected", outcome="none"),
        row(finding="no-box", source="docs/notes", target="no-box", decision="deferred", outcome="none"),
    ]
    code, out = run(world, monkeypatch, capsys, lines(*rows))
    assert code == 0, out
    assert len(world.creates) == 3
    for sent, r in zip(world.creates, rows):
        assert sent["collection"] == "codescout/layout"  # the address: another box may hold a collection `layout`
        assert sent["kind"] == "proposal"
        assert sent["title"] == f"{PROJECT}: {r['finding']} {r['source']}"
        assert sent["extra"] == {
            "project": PROJECT,
            "finding": r["finding"],
            "source": r["source"],
            "target": r["target"],
            "decision": r["decision"],
            "outcome": r["outcome"],
        }
    assert [l for l in out.splitlines() if l.startswith("filed ")] == [
        "filed 2026-12-10-entry-1",
        "filed 2026-12-10-entry-2",
        "filed 2026-12-10-entry-3",
    ]


def test_reason_is_the_body(world, monkeypatch, capsys):
    stuff = row(source="docs/trackers/b.md")
    del stuff["reason"]
    code, out = run(world, monkeypatch, capsys, lines(row(reason="kept it flat"), stuff))
    assert code == 0, out
    assert world.creates[0]["body"] == "kept it flat"
    assert world.creates[1]["body"] == "No reason given."


def test_project_flag_is_refused(world, monkeypatch, capsys):
    # the binary reads `--project` after `box` as a path, so the verb never receives the flag
    out = refused(world, monkeypatch, capsys, lines(row()), ["--project", "other"])
    assert "takes no arguments" in out and "--project" in out


def test_decision_outside_vocabulary_is_refused(world, monkeypatch, capsys):
    refused(world, monkeypatch, capsys, lines(row(decision="maybe")))


def test_finding_and_outcome_outside_vocabulary_are_refused(world, monkeypatch, capsys):
    refused(world, monkeypatch, capsys, lines(row(finding="weird")))
    refused(world, monkeypatch, capsys, lines(row(outcome="half")))


def test_changed_needs_proposed_target(world, monkeypatch, capsys):
    refused(world, monkeypatch, capsys, lines(row(decision="changed")))


def test_changed_with_proposed_target_is_filed(world, monkeypatch, capsys):
    r = row(decision="changed", proposed_target="archive")
    code, out = run(world, monkeypatch, capsys, lines(r))
    assert code == 0, out
    assert world.creates[0]["extra"]["proposed_target"] == "archive"


def test_bad_target_prefix_is_refused(world, monkeypatch, capsys):
    refused(world, monkeypatch, capsys, lines(row(target="move it somewhere")))


def test_existing_collection_target_is_accepted(world, monkeypatch, capsys):
    # the plan's first target form: an existing collection takes the records
    r = row(finding="misused", target="knowledge/patterns")
    code, out = run(world, monkeypatch, capsys, lines(r))
    assert code == 0, out
    assert world.creates[0]["extra"]["target"] == "knowledge/patterns"
    world.creates.clear()
    r = row(finding="redundant", decision="changed", target="mv:quality/bugs", proposed_target="knowledge/patterns")
    code, out = run(world, monkeypatch, capsys, lines(r))
    assert code == 0, out
    assert world.creates[0]["extra"]["proposed_target"] == "knowledge/patterns"


@pytest.mark.parametrize("bad", ["a/b/c", "knowledge patterns", "Knowledge/Patterns", "knowledge/", "/patterns"])
def test_three_segment_or_spaced_target_is_refused(bad, world, monkeypatch, capsys):
    out = refused(world, monkeypatch, capsys, lines(row(target=bad)))
    assert "<box>/<collection>" in out  # the refusal lists the forms, the plan's own first
    for prefix in ("mv:", "new:", "summary:", "archive", "no-box"):
        assert prefix in out
    refused(world, monkeypatch, capsys, lines(row(decision="changed", proposed_target=bad)))


def test_empty_stdin_is_refused(world, monkeypatch, capsys):
    refused(world, monkeypatch, capsys, "")
    refused(world, monkeypatch, capsys, "\n\n")


def test_non_json_line_is_refused(world, monkeypatch, capsys):
    refused(world, monkeypatch, capsys, lines(row(), "not json"))


def test_from_and_to_keys_are_refused(world, monkeypatch, capsys):
    bad = row()
    bad["from"] = bad.pop("source")
    refused(world, monkeypatch, capsys, lines(bad))


def test_one_bad_row_files_nothing(world, monkeypatch, capsys):
    rows = [row(source=f"docs/trackers/{n}.md") for n in "abcde"]
    rows[3]["decision"] = "maybe"
    refused(world, monkeypatch, capsys, lines(*rows))


def test_live_title_is_skipped(world, monkeypatch, capsys):
    title = f"{PROJECT}: homeless docs/trackers/a.md"
    world.live_rows = [
        {"title": title, "status": "open", "rel_path": f"{BOX_DIR}/{TODAY}-a.md"}
    ]
    code, out = run(
        world, monkeypatch, capsys, lines(row(), row(source="docs/trackers/b.md"))
    )
    assert code == 0, out
    assert f"skipped {title}: a matching title already exists" in out
    assert [c["title"] for c in world.creates] == [f"{PROJECT}: homeless docs/trackers/b.md"]
    assert world.finds and BOX_DIR in json.dumps(world.finds[0])


def test_a_dropped_entry_of_today_does_not_block_and_the_new_row_takes_the_next_key(world, monkeypatch, capsys):
    title = f"{PROJECT}: homeless docs/trackers/a.md"
    key = f"{TODAY}-checkout-homeless-a"
    dropped = {"title": title, "status": "dropped", "rel_path": f"{BOX_DIR}/{key}.md"}
    world.live_rows = [dropped]
    code, out = run(world, monkeypatch, capsys, lines(row(), row()))
    assert code == 0, out
    assert [c["extra"].get("fixed_stem") for c in world.creates] == [f"{key}-2"]
    assert f"skipped {title}: a matching title already exists" in out  # the second row of the same run

    world.creates.clear()
    world.live_rows = [dropped, {**dropped, "rel_path": f"{BOX_DIR}/{key}-2.md"}]
    run(world, monkeypatch, capsys, lines(row()))
    assert [c["extra"].get("fixed_stem") for c in world.creates] == [f"{key}-3"]

    world.creates.clear()
    world.live_rows = [dropped, {**dropped, "status": "open", "rel_path": f"{BOX_DIR}/{key}-2.md"}]
    run(world, monkeypatch, capsys, lines(row()))
    assert world.creates == []


def test_a_mined_entry_of_today_still_blocks(world, monkeypatch, capsys):
    title = f"{PROJECT}: homeless docs/trackers/a.md"
    world.live_rows = [{"title": title, "status": "mined", "rel_path": f"{BOX_DIR}/{TODAY}-a.md"}]
    code, _ = run(world, monkeypatch, capsys, lines(row()))
    assert code == 0
    assert world.creates == []


def test_older_rel_path_date_is_filed_again(world, monkeypatch, capsys):
    title = f"{PROJECT}: homeless docs/trackers/a.md"
    world.live_rows = [
        {"title": title, "status": "open", "rel_path": f"{BOX_DIR}/2026-12-01-homeless-a.md"}
    ]
    code, out = run(world, monkeypatch, capsys, lines(row()))
    assert code == 0, out
    assert "skipped" not in out
    assert len(world.creates) == 1


def test_undated_live_entry_blocks(world, monkeypatch, capsys):
    title = f"{PROJECT}: homeless docs/trackers/a.md"
    world.live_rows = [{"title": title, "status": "open", "rel_path": f"{BOX_DIR}/homeless-a.md"}]
    code, out = run(world, monkeypatch, capsys, lines(row()))
    assert code == 0, out
    assert f"skipped {title}" in out
    assert world.creates == []


def test_today_is_the_utc_date(world, monkeypatch):
    def load():
        spec = importlib.util.spec_from_file_location("layout_record_clock", VERB_PATH)
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        return module

    module = load()  # the fixture's module has `today` pinned; this one has the real function
    try:
        with monkeypatch.context() as m:
            m.setenv("TZ", "Pacific/Kiritimati")  # UTC+14: the local date is ahead of UTC
            time.tzset()
            assert module.today() == datetime.datetime.now(datetime.timezone.utc).date().isoformat()

            # A frozen clock: 23:30 UTC on the 10th is the 11th in the local zone.
            instant = datetime.datetime(2026, 12, 10, 23, 30, tzinfo=datetime.timezone.utc)
            local = datetime.timezone(datetime.timedelta(hours=14))

            class FrozenDatetime(datetime.datetime):
                @classmethod
                def now(cls, tz=None):
                    return instant.astimezone(tz or local)

            class FrozenDate(datetime.date):
                @classmethod
                def today(cls):
                    return instant.astimezone(local).date()

            m.setattr(
                module,
                "datetime",
                types.SimpleNamespace(
                    datetime=FrozenDatetime, date=FrozenDate, timezone=datetime.timezone
                ),
            )
            assert module.today() == "2026-12-10"
    finally:
        time.tzset()


def test_later_day_live_title_is_filed_again(world, monkeypatch, capsys):
    title = f"{PROJECT}: homeless docs/trackers/a.md"
    world.live_rows = [{"title": title, "status": "open", "key": "2026-12-01-homeless-a"}]
    code, out = run(world, monkeypatch, capsys, lines(row()))
    assert code == 0, out
    assert "filed 2026-12-10-entry-1" in out
    assert "skipped" not in out
    assert len(world.creates) == 1


def test_null_optional_fields_are_absent(world, monkeypatch, capsys):
    plain = row(reason=None, proposed_target=None)
    code, out = run(world, monkeypatch, capsys, lines(plain))
    assert code == 0, out
    assert world.creates[0]["body"] == "No reason given."
    assert "proposed_target" not in world.creates[0]["extra"]
    world.creates.clear()
    refused(world, monkeypatch, capsys, lines(row(decision="changed", proposed_target=None)))


def test_the_readme_is_not_a_live_entry(world, monkeypatch, capsys):
    title = f"{PROJECT}: homeless docs/trackers/a.md"
    world.live_rows = [{"title": title, "status": "active", "rel_path": f"{BOX_DIR}/readme.md"}]
    code, out = run(world, monkeypatch, capsys, lines(row()))
    assert code == 0, out
    assert len(world.creates) == 1


def test_same_row_twice_in_one_run_files_once(world, monkeypatch, capsys):
    code, out = run(world, monkeypatch, capsys, lines(row(), row()))
    assert code == 0, out
    assert len(world.creates) == 1
    title = f"{PROJECT}: homeless docs/trackers/a.md"
    assert f"skipped {title}: a matching title already exists" in out


def test_source_root_prefix_is_stripped_and_other_absolute_path_refused(
    world, monkeypatch, capsys
):
    code, out = run(
        world, monkeypatch, capsys, lines(row(source=f"{ROOT}/docs/trackers/a.md"))
    )
    assert code == 0, out
    assert world.creates[0]["extra"]["source"] == "docs/trackers/a.md"
    assert world.creates[0]["title"] == f"{PROJECT}: homeless docs/trackers/a.md"
    world.creates.clear()
    refused(world, monkeypatch, capsys, lines(row(source="/etc/x")))


def test_codescout_error_is_a_refusal(world, monkeypatch, capsys):
    def boom(**args):
        raise world.CodescoutError("the binary said no")

    world.doc.create = boom
    code, out = run(world, monkeypatch, capsys, lines(row()))
    assert code == 2
    assert out.startswith(REFUSAL)
    assert "the binary said no" in out


def test_no_project_is_refused(world, monkeypatch, capsys):
    monkeypatch.delenv("CODESCOUT_PROJECT")
    out = refused(world, monkeypatch, capsys, lines(row()))
    assert "CODESCOUT_PROJECT is not set" in out
    assert "codescout box codescout/layout record" in out
    assert "--project" not in out


def git(cwd, *args):
    subprocess.run(
        ["git", "-c", "user.email=t@t", "-c", "user.name=t", *args], cwd=cwd, check=True, capture_output=True
    )


def test_default_project_is_the_main_checkout_in_a_linked_worktree(world, monkeypatch, capsys, tmp_path):
    main = tmp_path / "main-repo"
    main.mkdir()
    git(main, "init", "-q", ".")
    git(main, "commit", "-q", "--allow-empty", "-m", "i")
    wt = tmp_path / "wt-feature"
    git(main, "worktree", "add", "-q", str(wt))
    monkeypatch.setenv("CODESCOUT_PROJECT", str(wt))
    code, out = run(world, monkeypatch, capsys, lines(row()))
    assert code == 0, out
    assert world.creates[0]["extra"]["project"] == "main-repo"
    assert world.creates[0]["title"] == "main-repo: homeless docs/trackers/a.md"
    world.creates.clear()
    monkeypatch.setenv("CODESCOUT_PROJECT", str(main))  # the main checkout itself
    code, out = run(world, monkeypatch, capsys, lines(row()))
    assert code == 0, out
    assert world.creates[0]["extra"]["project"] == "main-repo"


def test_project_falls_back_when_git_fails(world, monkeypatch, capsys, tmp_path):
    plain = tmp_path / "plain-folder"
    plain.mkdir()
    monkeypatch.setenv("CODESCOUT_PROJECT", str(plain))
    code, out = run(world, monkeypatch, capsys, lines(row()))
    assert code == 0, out
    assert world.creates[0]["extra"]["project"] == "plain-folder"


def test_relative_gitdir_names_the_main_checkout(world, monkeypatch, capsys, tmp_path):
    wtgit = tmp_path / "main" / ".git" / "worktrees" / "wt"
    wtgit.mkdir(parents=True)
    (wtgit / "commondir").write_text("../..\n")
    wt = tmp_path / "wt"
    wt.mkdir()
    (wt / ".git").write_text("gitdir: ../main/.git/worktrees/wt\n")
    monkeypatch.setenv("CODESCOUT_PROJECT", str(wt))
    code, out = run(world, monkeypatch, capsys, lines(row()))
    assert code == 0, out
    assert world.creates[0]["extra"]["project"] == "main"


@pytest.mark.parametrize("invalid", [".git", "commondir"])
def test_project_falls_back_when_git_metadata_is_not_utf8(world, monkeypatch, capsys, tmp_path, invalid):
    worktree = tmp_path / "worktree"
    worktree.mkdir()
    gitdir = tmp_path / "main" / ".git" / "worktrees" / "worktree"
    gitdir.mkdir(parents=True)
    (worktree / ".git").write_text(f"gitdir: {gitdir}\n")
    (gitdir / "commondir").write_text("../..\n")
    metadata = worktree / ".git" if invalid == ".git" else gitdir / "commondir"
    metadata.write_bytes(b"\xff\n")

    monkeypatch.setenv("CODESCOUT_PROJECT", str(worktree))
    code, out = run(world, monkeypatch, capsys, lines(row()))

    assert code == 0, out
    assert world.creates[0]["extra"]["project"] == "worktree"


def test_unplanned_finding_is_filed(world, monkeypatch, capsys):
    code, out = run(
        world, monkeypatch, capsys,
        lines(row(finding="unplanned", target="mv:system/debug", reason="4bcdbc63f")),
    )
    assert code == 0, out
    assert world.creates[0]["extra"]["finding"] == "unplanned"


def test_record_keeps_both_unplanned_verdicts_for_one_source(world, monkeypatch, capsys):
    creation = row(
        finding="unplanned",
        source="notes/review",
        target="new:worklog notes/review",
        change_sha="a" * 40,
        decision="approved",
        outcome="done",
    )
    move = dict(creation, target="mv:knowledge/review", change_sha="b" * 40,
                decision="rejected", outcome="none", reason="undo the move")
    code, out = run(world, monkeypatch, capsys, lines(creation, move, creation))

    assert code == 0, out
    assert [(entry["extra"]["target"], entry["extra"]["decision"], entry["extra"]["outcome"])
            for entry in world.creates] == [
        ("new:worklog notes/review", "approved", "done"),
        ("mv:knowledge/review", "rejected", "none"),
    ]
    assert world.creates[0]["title"] != world.creates[1]["title"]
    assert move["change_sha"] in world.creates[1]["body"]
    assert move["reason"] in world.creates[1]["body"]

    world.live_rows = [{"title": entry["title"], "rel_path": f"{BOX_DIR}/2026-12-08-{i}.md"}
                       for i, entry in enumerate(world.creates)]
    code, out = run(world, monkeypatch, capsys, lines(creation, move))
    assert code == 0, out
    assert len(world.creates) == 2


@pytest.mark.parametrize("difference", [
    {"source": "notes/different"},
    {"target": "mv:knowledge/different"},
    {"change_sha": "b" * 40},
])
def test_unplanned_event_identity_uses_all_three_fields(difference, world, monkeypatch, capsys):
    event = row(finding="unplanned", source="notes/review", target="archive", change_sha="a" * 40)
    code, out = run(world, monkeypatch, capsys, lines(event, dict(event, **difference)))
    assert code == 0, out
    assert len(world.creates) == 2
    # The dated key can lose the title suffix, so the leading IDs must differ.
    ids = {entry["title"].split()[1] for entry in world.creates}
    assert len(ids) == 2


def test_record_accepts_a_full_commit_at_the_start_of_a_legacy_reason(world, monkeypatch, capsys):
    event = row(finding="unplanned", reason="a" * 40 + " approved at the gate")
    code, out = run(world, monkeypatch, capsys, lines(event, dict(event, reason="b" * 40)))
    assert code == 0, out
    assert len(world.creates) == 2


@pytest.mark.parametrize("event", [row(change_sha="a" * 40), row(finding="unplanned", change_sha="abc")])
def test_change_sha_must_be_a_full_commit_id_on_an_unplanned_row(event, world, monkeypatch, capsys):
    assert "full Git commit ID" in refused(world, monkeypatch, capsys, lines(event))




@pytest.mark.parametrize("finding,source,target", [
    ("empty-box", "frictions", "archive"),
    ("no-rule", "system", "summary:The memory of the system as it runs."),
])
def test_box_findings_are_filed(finding, source, target, world, monkeypatch, capsys):
    code, out = run(
        world, monkeypatch, capsys,
        lines(row(finding=finding, source=source, target=target)),
    )
    assert code == 0, out
    assert world.creates[0]["extra"]["finding"] == finding
    assert world.creates[0]["title"] == f"{PROJECT}: {finding} {source}"


def test_the_readme_enum_is_the_verb_findings(world):
    readme = (VERB_PATH.parent.parent / "readme.md").read_text()
    block = readme.split("  finding:\n", 1)[1].split("  source:\n", 1)[0]
    values = [l.strip()[2:] for l in block.splitlines() if l.strip().startswith("- ")]
    assert values == world.verb.FINDINGS


def test_the_verb_has_no_banned_import():
    import ast

    banned = {"subprocess", "shutil"}
    for node in ast.walk(ast.parse(VERB_PATH.read_text())):
        if isinstance(node, ast.Import):
            names = {a.name.split(".")[0] for a in node.names}
        elif isinstance(node, ast.ImportFrom):
            names = {(node.module or "").split(".")[0]}
        else:
            continue
        assert not names & banned, names


def test_titles_that_differ_only_in_punctuation_are_both_filed(world, monkeypatch, capsys):
    rows = [row(source="docs/trackers/a-b.md"), row(source="docs/trackers/ab.md")]
    code, out = run(world, monkeypatch, capsys, lines(*rows))
    assert code == 0, out
    assert "skipped" not in out
    assert [c["title"] for c in world.creates] == [
        f"{PROJECT}: homeless docs/trackers/a-b.md",
        f"{PROJECT}: homeless docs/trackers/ab.md",
    ]
    world.creates.clear()
    world.live_rows = [  # a live title of today still blocks its own row, exactly
        {"title": f"{PROJECT}: homeless docs/trackers/a-b.md", "status": "open", "key": f"{TODAY}-x"}
    ]
    code, out = run(world, monkeypatch, capsys, lines(*rows))
    assert code == 0, out
    assert out.count("skipped") == 1 and "a-b.md" in out
    assert [c["title"] for c in world.creates] == [f"{PROJECT}: homeless docs/trackers/ab.md"]


def test_case_and_spacing_of_a_live_title_still_match(world, monkeypatch, capsys):
    world.live_rows = [
        {"title": f"{PROJECT.upper()}:  homeless   docs/trackers/a.md", "status": "open", "key": f"{TODAY}-x"}
    ]
    code, out = run(world, monkeypatch, capsys, lines(row()))
    assert code == 0, out
    assert "skipped" in out and world.creates == []


def test_the_docstring_lists_the_values_and_names_no_flag(world):
    doc = world.verb.__doc__
    for value in ("layout-note", "homeless", "candidate", "approved", "deferred", "refused", "none"):
        assert value in doc
    for constant in ("FINDINGS", "DECISIONS", "OUTCOMES"):
        assert constant not in doc
    assert "Flag:" not in doc
