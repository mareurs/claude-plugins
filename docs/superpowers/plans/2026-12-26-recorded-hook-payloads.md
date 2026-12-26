# Recorded Hook Payloads Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** hooks are tested on payloads that the installed Claude Code sent, and a new version that changes them is seen.

**Architecture:** one Python script records, cleans, compares and answers `--check`; the recordings are plain JSON files that the tests of every plugin read; one pytest file holds the script's own tests and the test that compares the fields hooks read with the fields recorded.

**Tech Stack:** Python 3 standard library, pytest, bash, the `claude` and `codescout` binaries (recording only).

**Spec:** `docs/superpowers/specs/2026-12-26-recorded-hook-payloads-design.md`

## Global Constraints

- One recording costs at most 0.25 USD (`--max-budget-usd 0.25`, model `haiku`).
- No path, user name, e-mail address or session id of this machine in a recording.
- `--check` always exits 0 and starts no session.
- No plugin version is bumped; nothing is pushed.

## Review Focus

- The model skips a step: the run names the missing cases, writes nothing, exits 2 (Task 1).
- Claude Code is not installed, or prints an odd version: `--check` prints nothing (Task 1).
- The machine's home or user name stands inside a tool answer: refused, nothing written (Task 1).
- An optional field is absent in one case and present in another of the same event: the comparison is per case, so it is no change (Task 1).
- A hook reads a new field that no recording holds: the test names the file and the field (Task 2).

### Task 1: The recorder

**Files:** create `scripts/record-hook-payloads.py`, `tests/test_hook_payloads.py`.

**Interfaces (produced):** `pick(events: list[dict]) -> dict[str, dict]` (case name to payload), `clean(payload: dict, top: str) -> dict`, `shape(value) -> dict[str, str]` (dotted path to type; a list is `[]`; `tool_input` is not entered, the model writes it), `compare(old: dict, new: dict) -> list[str]`, `check(version: str, today: date) -> str`, `RECORDINGS: Path`, `_recorded.json` = `{"claude_code": "...", "recorded": "YYYY-MM-DD"}`.

- [ ] Tests: `pick` finds each case and names the missing ones; `clean` replaces the throwaway path and ids and refuses a text that still holds the home directory or the user name; `compare` reports `gone`, `now <type>, was <type>` and `new`; `check` is empty for the same version and for a recording younger than 14 days, and one line otherwise; a run of the script against a fake `claude` on PATH that skips a step exits 2 and leaves the folder as it was.
- [ ] Run them: they fail. Write the script. Run them: they pass. Commit.

### Task 2: Real recordings, and the tests that read them

**Files:** create `tests/fixtures/claude-code-payloads/*.json`; delete `buddy/tests/fixtures/payloads/`; modify `buddy/tests/test_real_payloads.py`, `buddy/tests/test_hooks_post_tool_use.sh`, `buddy/scripts/hook_helpers.py` (the docstring names the folder), `codescout-companion/hooks/wake-on-job-end.test.sh` (`mkinput` starts from `mcp-job-start.json`), `tests/test_hook_payloads.py`. The session-bridge hook reads eight top-level fields through one struct: the field test reads that struct, so its Rust tests stay as they are.

- [ ] Record with the installed version. Read every file.
- [ ] Point the tests at the recordings; the assertions stay.
- [ ] Test `every_field_a_hook_reads_is_recorded`: for each command hook in the plugins' `hooks.json`; prove it by reading `tool_output` without its exemption and by dropping `agent_id` from a recording.
- [ ] Run the suites of buddy, the companion hooks and session-bridge. Commit.

### Task 3: The notice, the pointers, the close

**Files:** modify `tests/run-all.sh`, `CLAUDE.md` (one row under Where things live), the decision entry `docs/boxes/runtime/residuals/2026-12-26-operator-decides-what-session-dccb64c1-leaves-open-review-of.md` (item 2).

- [ ] `run-all.sh` prints `--check` beside the notice of the local git hooks.
- [ ] `./tests/run-all.sh`, an independent Opus review of the branch, fixes, local merge to `main`, worktree and branch removed. No push.
