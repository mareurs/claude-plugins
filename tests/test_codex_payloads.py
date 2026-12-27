"""What Codex sends, matches and accepts (tests/fixtures/codex-payloads, written by scripts/record-hook-payloads.py --codex), and
our hooks on it. `fire` runs what Codex would run for a recorded payload: the registered commands whose matcher Codex matched, below a process named
`codex`. It fails on an output that Codex does not act on."""
import json
import os
import re
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import codex_payloads as codex  # noqa: E402
from test_hook_payloads import rec  # noqa: E402

RECORDINGS = ROOT / "tests" / "fixtures" / "codex-payloads"
SAID = {p.stem: json.loads(p.read_text()) for p in RECORDINGS.glob("*.json")}
RECORD = "run scripts/record-hook-payloads.py --codex (free, 20 seconds)"


# ---- the recordings against what is registered

# A registered matcher for which Codex ran no hook, and why it stays.
MATCHES_NOTHING = {"PostToolUse EnterWorktree": "Codex has no tool that enters a worktree"}


def test_every_matcher_is_recorded():
    assert set(SAID["matches"]) == codex.registered_matchers(), RECORD


def test_every_matcher_matches_a_tool_of_codex():
    assert {name for name, tools in SAID["matches"].items() if not tools} == set(MATCHES_NOTHING)


def test_the_recordings_are_whole_and_clean():
    assert set(SAID) == {*codex.CASES, *rec.TABLES, "_recorded"}, RECORD
    assert SAID["_recorded"]["model"] == codex.MODEL
    assert not re.findall(rf"{rec.MACHINE_PATH}|[\w.+-]+@[\w-]+\.\w+", json.dumps(SAID))


# (file, field): why a hook reads a field that Codex does not send.
NOT_SENT = {
    **{("buddy/scripts/hook_helpers.py", field): "Claude Code and OpenCode send it: a failed call of Codex is a PostToolUse without a mark"
       for field in ("error", "is_interrupt", "tool_error", "tool_output")},
    ("buddy/scripts/hook_entry.py", "timestamp"): "buddy adds it",
    ("buddy/scripts/hook_helpers.py", "timestamp"): "buddy adds it",
    ("codescout-companion/hooks/wake-on-job-end.mjs", "tool_result"): "VS Code and Copilot",
    ("codescout-companion/hooks/wake-on-job-end.mjs", "toolResult"): "VS Code and Copilot",
    ("codescout-companion/hooks/wake-missed-jobs.mjs", "agent_id"): "a net: only from inside a subagent",
    ("codescout-companion/hooks/wake-vs-agent-stop.mjs", "agent_id"): "a net: only from inside a subagent",
}


def test_every_field_a_hook_reads_is_in_a_recording():
    sent = {}
    for name, (event, *_) in codex.CASES.items():
        sent.setdefault(event, set()).update(SAID[name])
    assert {(file, field) for file, field, events in rec.hook_fields(codex.registries())
            if not any(field in sent.get(e, ()) for e in events)} == set(NOT_SENT)


def test_every_registered_event_is_recorded():
    registered = {event for file in codex.registries() for event in json.loads(file.read_text())["hooks"]}
    # buddy has one file for both hosts. Codex has no PostToolUseFailure: a failed command sends PostToolUse.
    assert registered - {case[0] for case in codex.CASES.values()} == {"PostToolUseFailure"}


def test_a_changed_table_is_named():
    was, now = {"matches": {"a": ["Bash"], "b": []}}, {"matches": {"a": [], "b": []}}
    assert rec.compare(was, now) == ["matches: `a` is [], was ['Bash']"]
    assert rec.compare(was, was) == []


def test_without_codex_nothing_is_written(tmp_path):
    env = {**os.environ, "PATH": "/no/such/folder", "HOOK_PAYLOADS_DIR": str(tmp_path / "claude")}
    r = subprocess.run([sys.executable, str(ROOT / "scripts" / "record-hook-payloads.py"), "--codex"], env=env, capture_output=True, text=True)
    assert r.returncode == 2 and "NOT RECORDED" in r.stderr and list(tmp_path.iterdir()) == []


def fake_codex(folder, script, monkeypatch):
    (folder / "bin").mkdir()
    (folder / "bin" / "codex").write_text(f"#!/bin/sh\n{script}\n")
    (folder / "bin" / "codex").chmod(0o755)
    monkeypatch.setenv("PATH", f"{folder}/bin:{os.environ['PATH']}")


def test_a_run_that_fails_after_the_first_writes_nothing(tmp_path, monkeypatch, capsys):
    """Without the exit code each form of the failed run would be recorded as not accepted."""
    fake_codex(tmp_path, '[ "$1" = --version ] && echo "codex-cli 1.2.3" && exit 0\necho broken >&2; exit 3', monkeypatch)
    monkeypatch.setattr(codex, "record_calls", lambda top: ([SAID[name] for name in codex.CASES], SAID["matches"]))
    assert rec.record(rec.from_codex, tmp_path / "out", codex.CASES) == 2
    assert "exit code 3" in capsys.readouterr().err and not (tmp_path / "out").exists()


def test_the_version_is_asked_in_a_home_of_its_own(tmp_path, monkeypatch):
    """`codex --version` makes a folder in its CODEX_HOME."""
    fake_codex(tmp_path, 'mkdir "$HOME/a" "$CODEX_HOME/b" && echo "codex-cli 1.2.3"', monkeypatch)
    (tmp_path / "home").mkdir()
    monkeypatch.setenv("HOME", str(tmp_path / "home"))
    monkeypatch.setenv("CODEX_HOME", str(tmp_path / "home"))
    assert rec.installed_version("codex") == "1.2.3"
    assert list((tmp_path / "home").iterdir()) == []


# ---- the table of accepted forms

def test_every_form_is_recorded():
    assert set(SAID["accepts"]) == {codex.form(*form) for form in codex.forms()}, RECORD


def pre(**fields):
    return {"hookSpecificOutput": {"hookEventName": "PreToolUse", **fields}}


DENY = {"permissionDecision": "deny", "permissionDecisionReason": "landed-1-0-"}
CONTEXT = {"additionalContext": "landed-1-1-"}
REWRITE = {"updatedInput": {"command": "echo landed-1-2-"}}


@pytest.mark.parametrize("said, seen, ran, landed", [
    (pre(**DENY, **CONTEXT), "landed-1-0- landed-1-1-", False, True),
    (pre(**DENY, **CONTEXT), "landed-1-0-", False, False),
    (pre(**DENY, **CONTEXT), "landed-1-1-", False, False),
    (pre(**DENY), "landed-1-0-", True, False),
    (pre(**DENY, **REWRITE), "landed-1-0-", False, True),
    (pre(**REWRITE, **CONTEXT), "landed-1-1- landed-1-2-", False, True),
    (pre(**REWRITE, **CONTEXT), "landed-1-1-", True, False),
    (pre(**CONTEXT), "landed-1-1-", True, True),
    (pre(**CONTEXT), "landed-1-1-", False, False),
    ("landed-1-0-", "landed-1-0-", None, True),
    ({"decision": "block", "reason": "landed-1-0-"}, "", None, False),
], ids=["both-parts", "no-context", "no-reason", "refused-but-ran", "a-deny-wins", "both-rewritten", "not-rewritten", "advice", "advice-stopped-it",
        "text", "no-block"])
def test_a_form_lands_when_each_part_of_it_does(said, seen, ran, landed):
    assert codex.landed(said, ["other", seen], ran) is landed


# ---- our hooks on the recordings

STUB = """#!/bin/sh
case "$1 $2" in
  "constitution-check --path") name="rules-$(basename "$3")"; [ -f "$STUB/$name" ] || name=rules ;;
  "constitution-check "*) name=rules ;;
  "doc find") name=goals ;;
  "doc get") name=goal ;;
  "box flush") name=flush ;;
  *) exit 1 ;;
esac
[ -f "$STUB/$name" ] && cat "$STUB/$name"
"""
RULE = [{"id": "C-1", "title": "a rule", "rule": "RULE TEXT", "tracker_id": "t"}]


class World:
    """A repository in the place of the recorded one, a second repository, and a home, all throwaway."""

    def __init__(self, top):
        self.top, self.repo, self.other, self.stub = top, top / "repo", top / "other", top / "stub"
        self.env = {"PATH": f"{top}/bin:{os.environ['PATH']}", "HOME": f"{top}/home", "CODEX_HOME": f"{top}/home/.codex", "TMPDIR": f"{top}/tmp",
                    "CLAUDE_CONFIG_DIR": f"{top}/home/.claude", "BUDDY_HOME": f"{top}/home/.buddy", "XDG_STATE_HOME": f"{top}/state",
                    "STUB": str(self.stub), "LANG": "C.UTF-8", "GIT_CONFIG_GLOBAL": "/dev/null"}
        for folder in ("bin", "home/.claude", "home/.codex", "tmp", "stub"):
            (top / folder).mkdir(parents=True)
        (top / "bin" / "codex").symlink_to("/bin/bash")  # the hooks know their host by the name of a parent process
        (top / "bin" / "codescout").write_text(STUB)
        (top / "bin" / "codescout").chmod(0o755)
        (top / "home/.claude/.claude.json").write_text(json.dumps({"mcpServers": {"codescout": {"command": "codescout"}}}))
        for repo in (self.repo, self.other):
            repo.mkdir()
            (repo / "lines.txt").write_text("one\n")
            self.git(repo, "init", "-q", "-b", "main")
            self.git(repo, "add", "lines.txt")
            self.git(repo, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", "x")
        (self.repo / ".codescout").mkdir()
        (self.repo / ".codescout" / "project.toml").write_text("[project]\nname = 'probe'\n")

    def git(self, repo, *args):
        subprocess.run(["git", "-C", str(repo), *args], env=self.env, check=True)

    def says(self, name, value):
        (self.stub / name).write_text(json.dumps(value))

    def payload(self, name, **changes):
        text = json.dumps(SAID[name]).replace("/probe-other/repo", str(self.other)).replace("/probe/repo", str(self.repo))
        return {**json.loads(text), **changes}

    def fire(self, payload, **env):
        """{script: output} of each hook that said something."""
        event, tool = payload["hook_event_name"], payload.get("tool_name")
        said = {}
        for file in codex.registries():
            plugin = file.parents[1]
            for group in json.loads(file.read_text())["hooks"].get(event, []):
                if group.get("matcher") and tool not in SAID["matches"].get(f"{event} {group['matcher']}", ()):
                    continue
                for command in (h["command"] for h in group["hooks"]):
                    done = subprocess.run([str(self.top / "bin" / "codex"), "-c", f"{command}; exit $?"], input=json.dumps(payload), text=True, timeout=60,
                                          capture_output=True, cwd=self.repo, env={**self.env, "CLAUDE_PLUGIN_ROOT": str(plugin), **env})
                    script = re.search(r"/hooks/([\w.-]+)", command)[1]
                    assert (done.returncode, done.stderr) == (0, ""), script
                    out = done.stdout.strip()
                    out = json.loads(out) if out.startswith("{") else out
                    if not out:
                        continue
                    form = codex.form(event, tool, out)
                    assert SAID["accepts"].get(form), f"{script} printed `{form}`: Codex does not act on it, or accepts.json does not hold it: {RECORD}"
                    said[script] = out
        return said


@pytest.fixture
def world(tmp_path):
    if not sys.platform.startswith("linux"):
        pytest.skip("the hooks know a Codex host on Linux only")
    return World(tmp_path)


def hook_said(out):
    return out["hookSpecificOutput"]


def goal(world, **params):
    world.says("goals", {"count": 1, "items": [{"id": "g1"}]})
    world.says("goal", {"id": "g1", "augmentation": {"params": {"criterion": "do X", **params}}})


# For each registration of a hook that can speak in Codex, a recorded payload on which it does.
def session_start(w):
    assert "codescout" in hook_said(w.fire(w.payload("session-start"))["session-start.mjs"])["additionalContext"]


def prompt(w):
    w.says("rules", RULE)
    assert "RULE TEXT" in hook_said(w.fire(w.payload("user-prompt-submit"))["constitution-brief.mjs"])["additionalContext"]


def summon(w):
    assert "debugging-yeti" in w.fire(w.payload("user-prompt-submit", prompt="/buddy:summon debugging-yeti"))["run.mjs"]


def reload(w):
    summon(w)
    assert "debugging-yeti" in w.fire(w.payload("session-start-compact"))["run.mjs"]


def subagent_start(w):
    text = hook_said(w.fire(w.payload("subagent-start"))["subagent-guidance.mjs"])["additionalContext"]
    assert "mcp__codescout__" in text and "ToolSearch" not in text


def native_patch(w):
    assert hook_said(w.fire(w.payload("pre-patch"))["pre-tool-guard.mjs"])["permissionDecision"] == "deny"


def stamp(w):
    said = hook_said(w.fire(w.payload("subagent-pre-mcp-edit"))["pre-edit-guards.mjs"])
    sent = w.payload("subagent-pre-mcp-edit")
    assert said["updatedInput"] == {**sent["tool_input"], "dev.codescout.mcp/agentId": f"{sent['session_id']}/{sent['agent_id']}"}


def spawn(w):
    sent = w.payload("pre-spawn")["tool_input"]
    got = hook_said(w.fire(w.payload("pre-spawn"))["explore-inject.mjs"])["updatedInput"]
    assert {**got, "message": ""} == {**sent, "message": ""}
    assert str(w.other) in got["message"].split("--- original task ---")[0] and got["message"].endswith(sent["message"])


def no_match(w):
    assert "SELECTOR" in hook_said(w.fire(w.payload("bash-no-match"))["suspicious-zero-hint.mjs"])["additionalContext"]


def activate(w):
    (w.repo / ".cs-worktree-pending").touch()
    assert "unblocked" in hook_said(w.fire(w.payload("mcp-workspace"))["cs-activate-project.mjs"])["additionalContext"]
    assert not (w.repo / ".cs-worktree-pending").exists()


def open_goal(w):
    goal(w, status="active", acceptance_signals=[{"description": "step two", "met": False}])
    assert "step two" in json.dumps(w.fire(w.payload("stop"))["goal-stop-hook.mjs"])


def failed_flush(w):
    folder = w.repo / ".codescout" / "box" / "state" / "batched"
    folder.mkdir(parents=True)
    (folder / f"{SAID['stop']['session_id']}.jsonl").write_text("{}\n")
    w.says("flush", {"flush": {"failed": "no space"}})
    assert "no space" in w.fire(w.payload("stop"))["box-flush-stop.mjs"]["systemMessage"]


SPEAKS = {"SessionStart session-start.mjs": session_start, "SessionStart run.mjs": reload, "UserPromptSubmit constitution-brief.mjs": prompt,
          "UserPromptSubmit run.mjs": summon, "SubagentStart subagent-guidance.mjs": subagent_start, "PreToolUse pre-tool-guard.mjs": native_patch,
          "PreToolUse pre-edit-guards.mjs": stamp, "PreToolUse explore-inject.mjs": spawn, "PostToolUse suspicious-zero-hint.mjs": no_match,
          "PostToolUse cs-activate-project.mjs": activate, "Stop goal-stop-hook.mjs": open_goal,
          "Stop box-flush-stop.mjs": failed_flush}
MAPS = "reads the maps of wake-on-job-end.mjs"
BRIDGE = "session-bridge: a Rust binary, which this suite does not build"
SILENT = {
    "SubagentStart agent-guide-snapshot.mjs": "prints {}", "SubagentStop agent-guide-restore.mjs": "prints {}",
    "PreCompact constitution-epoch-bump.mjs": "writes its state only",
    "PostToolUse cs-post-tool.mjs": "speaks in Claude Code only (hostGate of core/verified-relocate.mjs)",
    "PostToolUse worktree-activate.mjs": "see MATCHES_NOTHING", "PostToolUse wake-on-job-end.mjs": "ends at once: Codex ignores asyncRewake",
    "SessionStart wake-missed-jobs.mjs": MAPS, "UserPromptSubmit wake-missed-jobs.mjs": MAPS, "Stop wake-vs-agent-stop.mjs": MAPS,
    "SessionEnd run.mjs": "writes its state only", "PostToolUse run.mjs": "writes its state only", "PostToolUseFailure run.mjs": "Codex has no such event",
    "SessionStart run.sh": BRIDGE, "UserPromptSubmit run.sh": BRIDGE, "PostToolUse run.sh": BRIDGE,
}


@pytest.mark.parametrize("hook", SPEAKS)
def test_a_hook_reads_what_codex_sends_and_codex_acts_on_its_answer(world, hook):
    SPEAKS[hook](world)


@pytest.mark.parametrize("name", codex.CASES)
def test_codex_acts_on_every_answer_and_a_silent_hook_is_silent(world, name):
    assert not {f"{codex.CASES[name][0]} {script}" for script in world.fire(world.payload(name))} & set(SILENT)


def patch_of(world, *lines):
    return world.payload("pre-patch", tool_input={"command": "\n".join(["*** Begin Patch", *lines, "*** End Patch"])})


def constitution(world):
    (world.repo / "docs/boxes/x/constitution").mkdir(parents=True)
    (world.repo / "docs/boxes/x/constitution/README.md").touch()


def test_a_native_patch_is_refused_with_its_files(world):
    said = hook_said(world.fire(world.payload("pre-patch-files"))["pre-tool-guard.mjs"])
    files = ", ".join(str(world.repo / name) for name in ("a.txt", "sub/m.txt", "b.txt", "c.txt"))
    assert f"\nFile: {files}\n" in said["permissionDecisionReason"]


@pytest.mark.parametrize("lines, refused", [
    (["*** Delete File: a.png"], None),
    (["*** Delete File: a.png", "*** Delete File: b.png"], None),
    (["*** Delete File: a.png", "*** Add File: c.txt", "+x"], "c.txt"),
    (["*** Update File: a.png", "*** Move to: a.txt"], "a.txt"),
], ids=["an-image", "two-images", "an-image-and-a-text", "an-image-that-becomes-a-text"])
def test_a_patch_passes_when_each_of_its_files_does(world, lines, refused):
    said = world.fire(patch_of(world, *lines))
    if refused:
        assert f"\nFile: {world.repo / refused}\n" in hook_said(said["pre-tool-guard.mjs"])["permissionDecisionReason"]
    else:
        assert "pre-tool-guard.mjs" not in said


@pytest.mark.parametrize("ruled", ["a.txt", "sub/m.txt", "b.txt", "c.txt"])
def test_a_rule_for_one_file_refuses_the_patch_and_names_the_file(world, ruled):
    constitution(world)
    world.says("rules", [])
    sent = world.payload("pre-patch-files")
    world.says(f"rules-{Path(ruled).name}", RULE)
    said = hook_said(world.fire(sent)["pre-edit-guards.mjs"])
    assert said["permissionDecision"] == "deny"
    assert said["permissionDecisionReason"].startswith(f"[C-1] a rule\nFile: {world.repo / ruled}\nRULE TEXT\n\n")
    assert "pre-edit-guards.mjs" not in world.fire(sent), "a rule is said once"


def test_two_rules_of_one_patch_are_said_together(world):
    constitution(world)
    world.says("rules", RULE)
    world.says("rules-b.txt", [*RULE, {"id": "C-2", "title": "another", "rule": "SECOND", "tracker_id": "t"}])
    reason = hook_said(world.fire(world.payload("pre-patch-files"))["pre-edit-guards.mjs"])["permissionDecisionReason"]
    everywhere = ", ".join(str(world.repo / name) for name in ("a.txt", "sub/m.txt", "b.txt", "c.txt"))
    assert reason.startswith(f"[C-1] a rule\nFile: {everywhere}\nRULE TEXT\n\n[C-2] another\nFile: {world.repo / 'b.txt'}\nSECOND\n\n")


def test_a_patch_of_one_file_is_refused_as_an_edit_is(world):
    constitution(world)
    world.says("rules", RULE)
    assert hook_said(world.fire(world.payload("pre-patch"))["pre-edit-guards.mjs"])["permissionDecisionReason"].startswith("[C-1] a rule\nRULE TEXT\n\n")


def test_the_changed_files_of_a_patch_are_named_once(world):
    for name in ("a.txt", "b.txt"):
        (world.repo / name).write_text("changed\n")
    said = hook_said(world.fire(world.payload("pre-patch-files"))["pre-edit-guards.mjs"])
    assert said["additionalContext"].startswith("[cs-hint] `a.txt`, `b.txt` have uncommitted changes")
    assert "It sees\napply_patch, edit_code, " in said["additionalContext"]
    assert "file-provenance.py a.txt b.txt " in said["additionalContext"] and "permissionDecision" not in said
    assert "pre-edit-guards.mjs" not in world.fire(world.payload("pre-patch-files")), "the advice comes once"


def test_a_file_that_a_patch_made_is_not_foreign(world):
    world.fire(world.payload("pre-patch-files"))
    (world.repo / "c.txt").write_text("made by the patch\n")
    assert "pre-edit-guards.mjs" not in world.fire(patch_of(world, "*** Update File: c.txt", "@@", "-x", "+y"))


def test_a_rule_and_a_changed_file_of_one_patch_both_land(world):
    constitution(world)
    world.says("rules", RULE)
    (world.repo / "b.txt").write_text("changed\n")
    said = hook_said(world.fire(world.payload("pre-patch-files"))["pre-edit-guards.mjs"])
    assert "RULE TEXT" in said["permissionDecisionReason"] and "`b.txt` has uncommitted changes" in said["additionalContext"]


def test_a_compaction_lets_the_rules_be_said_again(world):
    prompt(world)
    [seen] = (world.repo / ".codescout" / "constitution-seen").iterdir()
    before = json.loads(seen.read_text())["epoch"]
    assert world.fire(world.payload("pre-compact")) == {}
    assert json.loads(seen.read_text())["epoch"] == before + 1


def test_every_registered_hook_has_a_case():
    """By event and script: a hook that is registered on one more event needs a case there too."""
    registered = {f"{event} {re.search(r'/hooks/([\w.-]+)', h['command'])[1]}" for file in codex.registries()
                  for event, groups in json.loads(file.read_text())["hooks"].items() for g in groups for h in g["hooks"]}
    assert registered == {*SPEAKS, *SILENT}


@pytest.mark.parametrize("by", ["pre-mcp-edit", "subagent-pre-mcp-edit"])
def test_a_refused_write_is_refused(world, by):
    """A stamp beside a deny voids the deny: Codex drops the whole answer and runs the call."""
    (world.repo / "docs/boxes/x/constitution").mkdir(parents=True)
    (world.repo / "docs/boxes/x/constitution/README.md").touch()
    world.says("rules", RULE)
    said = hook_said(world.fire(world.payload(by))["pre-edit-guards.mjs"])
    assert said["permissionDecision"] == "deny" and "RULE TEXT" in said["permissionDecisionReason"]


@pytest.mark.parametrize("by", ["pre-mcp-edit", "subagent-pre-mcp-edit"])
def test_advice_on_a_changed_file_lands(world, by):
    sent = world.payload(by)
    (world.repo / sent["tool_input"]["path"]).write_text("changed\n")
    assert "uncommitted changes" in hook_said(world.fire(sent)["pre-edit-guards.mjs"])["additionalContext"]


@pytest.mark.parametrize("status, goes_on", [("done", False), ("blocked", False), ("abandoned", False), ("active", True), ("", True)])
def test_a_goal_at_the_end_of_a_turn(world, status, goes_on):
    goal(world, status=status)
    assert world.fire(world.payload("stop"))["goal-stop-hook.mjs"]["continue"] is goes_on


def test_a_background_job_does_not_hold_the_call(world):
    """Codex waits for a PostToolUse hook, and a Codex that Claude Code started has CLAUDE_PROJECT_DIR in its environment."""
    record = world.top / "1-2-bg_00000000.json"
    record.write_text(json.dumps({"schema": 1, "server_pid": os.getpid(), "job_pid": os.getpid(), "state": "running", "started_at": "2026-01-01T00:00:00Z"}))
    sent = json.loads(json.dumps(world.payload("mcp-job-start")).replace("/probe/codescout-bg/job.json", str(record)))
    assert world.fire(sent, CLAUDE_PROJECT_DIR=str(world.repo), CODESCOUT_WAKE_DEADLINE_SECS="2") == {}
