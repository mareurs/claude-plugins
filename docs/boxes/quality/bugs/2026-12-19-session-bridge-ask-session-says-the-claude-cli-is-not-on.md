---
kind: entry
status: open
title: 'session-bridge: ask_session says the claude CLI is not on PATH when the folder of the target session was removed'
created: 2026-12-19
entry_kind: bug
log:
- '2026-12-19 open created codescout:261bdafd-1b36-4487-af3f-4bb115b415a2'
severity: low
status_since: 2026-12-19
---

**Symptom:** `ask_session` answers `claude CLI not found on PATH` for a live session whose folder was removed (a linked worktree after its merge). The CLI is on PATH. Three cases for one session on 2026-12-18 and 2026-12-19, each after its worktree was removed; forks of the same session between them worked.

**Cause:** `ask_with_bound` (`session-bridge/mcp-server/src/ask.rs:556`) maps every `NotFound` of `spawn` to `ClaudeCliMissing`. `spawn` gives the same kind when `current_dir` does not exist (checked with a small Rust program). `launch_cwd` is the link `/proc/<pid>/cwd` (`src/endpoints.rs:219`), which reads `<path> (deleted)` after a removal. It stays so when a folder with the same name is made again (checked with a shell).

**Harm:** the reader looks for a missing program, and the session cannot be asked.

**Likely the same cause, not reproduced:** `post_notice` refuses with `not in a git repository` in such a session.

**Fix idea:** before the spawn, test that `launch_cwd` is a folder, and answer with an error that says the folder of the target session is gone. A fork cannot simply run elsewhere: the transcript is found by the project folder of the cwd.

**Regression test:** a target with a `launch_cwd` that does not exist gets the new error, not `ClaudeCliMissing`.
