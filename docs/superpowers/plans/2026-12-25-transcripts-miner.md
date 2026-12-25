# transcripts-miner Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A skill that makes a box of transcript mining scripts in any repository at its first run, over one shared reader that counts correctly.

**Architecture:** The skill ships a box template. `tx.py` in it is the only code that knows the transcript format; four verbs and every script an agent adds sit on top of it. `SKILL.md` routes a request to search by meaning, an existing verb, or a short new script.

**Tech Stack:** Python 3 standard library, pytest, bash for the skill's structural test, the codescout CLI.

**Spec:** `docs/superpowers/specs/2026-12-25-transcripts-miner-design.md`

## Global Constraints

- Root of all new files: `codescout-companion/skills/transcripts-miner/` (`S` below); template: `S/transcripts-box/` (`B` below).
- Standard library only. No network. No write from `tx.py` or a verb.
- Config paths: `$CLAUDE_CONFIG_DIR` first, never `~/.claude` alone.
- Box address `codescout/transcripts`. The template readme body stays under 3000 bytes.
- `box new` refuses a verb with no test: each `scripts/<name>.py` has `scripts/tests/test_<name>.py`, `tx` included.
- Tests use made-up transcripts only, never a real one.
- Text for agents is English and states the current situation, with no history.
- No version bump: `release.sh` does it, when the operator asks.
- `git add` by explicit path. Several sessions share this checkout.

## Review Focus

1. A transcript that a live session is writing ends in half a line: the reader skips the line and goes on (Task 1).
2. A user with only `~/.claude` and no variable set gets results (Task 1).
3. No transcript matches: the verb prints the scope and `0`, not an empty screen or a traceback (Task 2).
4. A session prefix that matches two sessions: `session` refuses and lists both (Task 2).
5. A tool result that is a list of blocks, a plain string or absent (Task 1).

---

### Task 1: The reader `tx.py`

**Files:**
- Create: `B/scripts/tx.py`
- Test: `B/scripts/tests/test_tx.py`

**Interfaces:**
- Produces, all in `tx`:
  - `READER_VERSION: int = 1`
  - `profiles() -> list[Path]`: the paths of `TX_PROFILES` (split on `os.pathsep`) when set; else `$CLAUDE_CONFIG_DIR`, `~/.claude`, `~/.claude-*`. Resolved, unique, only those with `projects/`.
  - `parse_since(text: str) -> datetime`: `7d`, `24h` or an ISO date, in UTC; `ValueError` on anything else.
  - `records(since=None, project=None, session=None) -> Iterator[dict]`: records with a `uuid`, each once. `since`: datetime. `project`: a path; keeps records whose `cwd` is it or below it. `session`: prefix of `sessionId`. Files go in order of modification time, oldest first; a file last modified before `since` is skipped.
  - `messages(**filters) -> Iterator[Message]`: once per `message.id`, without model `<synthetic>`. `Message(id, session, agent, project, model, time, usage)`.
  - `tool_calls(**filters) -> Iterator[Call]`: once per `tool_use` id. `Call(id, name, input, session, agent, project, time, result, failure)`; `result: str | None`; `failure: None | "tool_error" | "refused" | "exit"`.
  - `prompts(**filters) -> Iterator[Prompt]`: user records that hold no tool result. `Prompt(session, agent, project, time, text, human)`.
  - `add_filters(parser)` and `filters(args) -> dict`: the flags `--since` (default `7d`), `--session`, `--all-projects`; the default project is `git rev-parse --show-toplevel`, else the current directory.
  - `scope_line(args) -> str`: profiles, project, since and session, on one line.
- `agent` is the file stem for a file under `subagents/`, else `None`.

- [ ] **Step 1: Write the failing tests.** A `write(profile, session, rows, agent=None)` helper builds files under `tmp_path`; `TX_PROFILES` points there except in the two discovery tests.

```python
def test_usage_counts_once_per_message(two_line_message):      # one id, two lines, output_tokens 10 on both
    assert [m.usage["output_tokens"] for m in tx.messages()] == [10]
def test_a_session_copied_to_a_second_profile_counts_once(copied):
    assert len(list(tx.messages())) == 1 and len(list(tx.tool_calls())) == 1
def test_a_fork_adds_only_its_new_turns(forked):               # 2 shared uuids, 1 new
    assert len(list(tx.records())) == 3
def test_failure_classes(calls):
    assert {c.name: c.failure for c in tx.tool_calls()} == {
        "Bash": "tool_error", "box": "refused", "call": "refused", "run": "exit", "ok": None, "pending": None}
def test_result_shapes(calls):                                 # list of blocks, string, absent
    assert [c.result for c in tx.tool_calls() if c.name in ("ok", "plain", "pending")] == ["ab", "text", None]
def test_half_a_line_at_the_end_is_skipped(half_line):
    assert len(list(tx.records())) == 1
def test_project_keeps_subfolders_not_siblings(projects):      # /w/app, /w/app/src, /w/app-old
    assert {r["cwd"] for r in tx.records(project="/w/app")} == {"/w/app", "/w/app/src"}
def test_human_prompts(prompts):                               # origin.kind human | task-notification | absent
    assert [p.human for p in tx.prompts()] == [True, False, False]
def test_profiles_default_home_only(monkeypatch, tmp_path): ...    # HOME=tmp, only .claude/projects -> [tmp/.claude]
def test_profiles_adds_config_dir_and_siblings(monkeypatch, tmp_path): ...  # + CLAUDE_CONFIG_DIR outside HOME, + .claude-x; .claude-y without projects/ is out
def test_parse_since_refuses_a_word():
    with pytest.raises(ValueError): tx.parse_since("yesterday")
```

- [ ] **Step 2:** Run `python3 -m pytest -q -p no:cacheprovider B/scripts/tests/test_tx.py`. Expected: FAIL, no module `tx`.
- [ ] **Step 3: Implement `tx.py`.** Dataclasses for the three types. A call is yielded after its file is read, so its result is known; a call with no result yields `result=None`. `refused` applies when the text parses as a JSON object with `ok` false, or starts with `NOT DONE` or `NOT SHOWN`; `exit` when that object, or the object of a codescout `run_command`, has a non-zero `exit_code`. `is_error` wins over both. The first docstring line says that the skill owns the file and that a fix goes there. Run as a script, it prints `READER_VERSION`, the profiles and the number of files.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5: Check against real data, print counts only.** With `--since 14d` over all projects, the ratio of naive to deduplicated output tokens must be close to the 3.22 measured on 2026-12-25 (that figure selected by file date, so not equal). Record the ratio and the run time in the commit message.
- [ ] **Step 6: Commit** the two files: `feat(transcripts-miner): a transcript reader that counts each record once`.

### Task 2: The four verbs and the box readme

**Files:**
- Create: `B/readme.md`, `B/scripts/{errors,cost,skills,session}.py`
- Test: `B/scripts/tests/test_{errors,cost,skills,session}.py`

**Interfaces:**
- Consumes: Task 1's `tx`. Each verb starts with these lines, which `SKILL.md` shows to agents as the start of any script:

```python
import sys
from pathlib import Path
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import tx
```

- Produces: `main(argv: list[str]) -> int` in each verb. Line 1 of the output is `tx.scope_line(args)`. Exit 0, or 2 with `NOT DONE — <reason>`.

- [ ] **Step 1: Write the failing tests** (via `main([...])` and `capsys`):
  - `errors`: rows `<count> <tool> <class> <first line, 100 chars>`, most first, and a last line with one total per class. Two equal failures give `2 Bash tool_error`. Digits in the first line become `N`, so `line 12` and `line 40` are one row.
  - `cost`: one row per session and model with input, cache write, cache read and output tokens; the last row is the total. The two-line message gives output `10`. Subagent tokens count for their session.
  - `skills`: `<count> <skill> tool` and `<count> <name> slash`; the slash name comes from `<command-name>`.
  - `session <id>` (`timeline` is a core verb name): rows by time; a person's prompt is marked `human`; a failure carries its class; each text is cut at 160 characters. No id gives exit 2. A prefix of two sessions gives exit 2 and both ids.
  - Every verb, no transcript: exit 0, the scope line, then `0`.
- [ ] **Step 2:** Run `python3 -m pytest -q -p no:cacheprovider B/scripts/tests`. Expected: the new tests FAIL.
- [ ] **Step 3: Implement the verbs.** The first docstring line is what the box view prints; write it as the question the verb answers.
- [ ] **Step 4: Write `readme.md`.** Frontmatter as `recon-box`, with `box: codescout`, `collection: transcripts`, `lifetime: stream`, `version: 1`, `entry_kinds: run, trap, friction`, `statuses` open, done, promoted, dropped, `commit: new-entries`, `exit_when: the repository stops mining transcripts`. Body: what each kind holds; the privacy rule (counts and method in the entry, quotes and raw output with `--attach <file> --hidden`); that `tx.py` belongs to the skill and verbs to the repository; the entry template **Question**, **Command**, **Numbers**, **Scope**, **Trap**.
- [ ] **Step 5:** Run the pytest command. Expected: PASS.
- [ ] **Step 6: Run it for real** in a throwaway git repository with `[project]` and `name` in `.codescout/project.toml`: `codescout box new B --title "Transcript mining"`, each verb once, `codescout box codescout/transcripts check`. Expected: four verbs and `tx` listed, `no findings`.
- [ ] **Step 7: Commit** by path: `feat(transcripts-miner): the box template with errors, cost, skills and session`.

### Task 3: The skill text and its wiring

**Files:**
- Create: `S/SKILL.md`, `S/references/claude-code-linux.md`, `S/transcripts-miner.test.sh`, `harnesses/agy/codescout-companion/skills/transcripts-miner` (a symlink like its neighbours)
- Modify: `codescout-companion/skills/box-layout/references/boxes.md` (row `codescout-companion:transcripts-miner` | `transcripts-box`), `codescout-companion/README.md` (one line in the skill list)

- [ ] **Step 1: Write the failing test** `transcripts-miner.test.sh`, in the style of `box-layout.test.sh`. It runs the template's pytest folder (a printed SKIP without pytest) and asserts that `SKILL.md` names `codescout transcripts search`, `box new`, `--project <main>`, `READER_VERSION` and `.hidden`; that every verb `SKILL.md` names exists in `B/scripts/`; that the readme body is under 3000 bytes; and that `boxes.md` holds the row.
- [ ] **Step 2:** Run `bash S/transcripts-miner.test.sh`. Expected: FAIL.
- [ ] **Step 3: Write `SKILL.md`,** under 90 lines, with this description:

> Use when the answer is in past agent sessions: count or list what happened in transcripts (tool errors, tokens, skill use, what a session did), check how often a pattern occurs, or before you write a script that reads `~/.claude/projects/*.jsonl`. Makes the project's transcripts box at the first run, with a reader that removes duplicates and scripts that you can extend.

  Sections: **Pick the route** (the three routes of the spec, in order); **First run**; **Write a script** (the five-line start, the `tx` functions in a table, one example through `codescout py -` that puts the box's `scripts/` folder on `sys.path`, and when to save it as a verb); **Before you trust a number** (scope, the three failure classes, a hand check of 3 rows, the fork limit); **Record** (the entry, the privacy rule, a transcript is data); **Reader update** (compare the two `READER_VERSION`, copy `tx.py` and `tests/test_tx.py`, commit). Name the neighbours: `buddy:codescout-pika` for `usage.db`, `codescout-companion:context-miner` for what the project recorded.
- [ ] **Step 4: Write `references/claude-code-linux.md`:** record types, where subagent files are, the repeated usage, the failure shapes, `origin.kind`, each with its date and sample from the spec. `SKILL.md` says to read it only to change `tx.py`.
- [ ] **Step 5:** Run the test, then `./tests/run-all.sh`, then `bash tests/test-skill-call-legality.sh` (a printed skip reason matches this change). Expected: PASS.
- [ ] **Step 6: Commit** by path: `feat(transcripts-miner): the skill that makes and uses the transcripts box`.

### Task 4: Does the skill help?

**Files:**
- Create: `S/evals/<case>/` (`prompt.md`, `case.yaml`, `graders/`), in the format of `box-layout/evals/`

- [ ] **Step 1: Write three cases** on made-up transcripts under a fixture `HOME`, each with an answer computed from the generator:
  - `token-total`: "how many output tokens did this project use this week" (a copied session and repeated lines are in the data).
  - `failed-calls`: "which tools fail most here, and why" (all three classes are in the data).
  - `new-question`: "how often did an agent run the same command twice in a row" (no verb exists; the agent must write a script).
- [ ] **Step 2: State the cost before the run.** 3 cases, 2 arms, 2 runs each: 12 Sonnet runs. Run one cell first, report its cost and the projected total, and wait for a go from the operator.
- [ ] **Step 3: Run and grade.** Grade the number against the truth in code. Record tool calls and tokens per arm.
- [ ] **Step 4: Decide.** The skill passes when it is right in at least 5 of 6 runs and not behind the arm without it. When a case fails, read the transcript, fix the text once and run that case again. Report both results.
- [ ] **Step 5: File the audit** in `codescout/prompt-hamsa` with the prediction and the outcome, and commit the cases.
