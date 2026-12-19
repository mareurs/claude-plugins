---
kind: entry
status: fixed
title: 'session-bridge: ask_session says the claude CLI is not on PATH when the folder of the target session was removed'
closed: 2026-12-19
created: 2026-12-19
entry_kind: bug
log:
- '2026-12-19 open created codescout:261bdafd-1b36-4487-af3f-4bb115b415a2'
- '2026-12-19 open -> fixed codescout:ce702a56-6ec4-49d4-a039-57244c16b3dc'
severity: low
status_since: 2026-12-19
---

**Symptom:** `ask_session` answers `claude CLI not found on PATH` for a live session whose folder was removed (a linked worktree after its merge). The CLI is on PATH. Three cases for one session on 2026-12-18 and 2026-12-19, each after its worktree was removed; forks of the same session between them worked.

**Cause:** `ask_with_bound` (`session-bridge/mcp-server/src/ask.rs:556`) maps every `NotFound` of `spawn` to `ClaudeCliMissing`. `spawn` gives the same kind when `current_dir` does not exist (checked with a small Rust program). `launch_cwd` is the link `/proc/<pid>/cwd` (`src/endpoints.rs:219`), which reads `<path> (deleted)` after a removal. It stays so when a folder with the same name is made again (checked with a shell).

**Harm:** the reader looks for a missing program, and the session cannot be asked.

**Same cause, reproduced on 2026-12-19:** `post_notice` refused with `not in a git repository` in such a session. `repo_of` runs `git -C <cwd>` on the same link. A new folder at the same path does not help, for either tool.

**Fix:** `BridgeError::folder_gone` (`src/error.rs`) gives `FolderGone` when the cwd is no folder. `ask_with_bound` asks it after a failed `spawn`, and `post_notice_from` (`src/server.rs`) when `repo_of` finds nothing. The messages are `the folder of the target session is gone: <path> was removed or replaced`, and the same with `calling`. No fork starts elsewhere: the transcript is found by the project folder of the cwd.

**Regression tests:** `ask_says_that_the_folder_of_the_target_is_gone_and_charges_nothing` (`tests/ask.rs`) and `post_notice_from_a_removed_folder_says_that_the_folder_is_gone` (`tests/store.rs`). `ask_reports_a_missing_binary` still gets `ClaudeCliMissing`.

**Verification (2026-12-19, local checkout):** `cargo test` gave 566 passed before and 568 after, 0 failed. The built server answered a real MCP client from a process with a removed worktree as its cwd: the old texts before the fix, the new ones after it, for both tools. Not in a release yet: the installed server still gives the old texts.

## Fix provenance

- **SHA:** 46ef1e234cd37de585ba1f222bb80904fc8fc7e6 (main)
- **patch-id:** 1eb25f20641ada4bbff0418c826ac1d2ce0024e0

## Closed

Fixed in 46ef1e23: both tools name the missing folder; two regression tests and a run of the built server.
