---
kind: entry
status: open
title: 'REPL scripts: $ never sees a failed command''s exit code or stderr, because a hook can report a Bash failure only as a deny'
created: 2026-11-29
entry_kind: bug
last_observed: 2026-11-30
log:
- '2026-11-29 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
severity: low
status_since: 2026-11-29
---

**Seen:** 2026-11-30, Claude Code 2.1.332, profile ~/.claude-codemode, in a Code Mode REPL script, after the companion redirect answered every Bash call (commits 4c961637, 74030e9c). `await $`ls /nonexistent-dir`.nothrow()` gives `exitCode: 1` and an empty `stdout`; the real exit code (2) and the stderr text ("ls: cannot access ...") appear only in the REPL's list of refused calls, not in the result. A script that needs the cause of a failure cannot read it.

**Expected:** `$` reports the command's real exit code and stderr, as a native Bash does.

**Why it cannot be fixed in the hook:** the Bash output schema (`claude-code-tools/index.d.ts`, `Bash:` result) has `stdout`, `stderr`, `interrupted`, `rawOutputPath?`, `isImage?` and `backgroundTaskId?`: no exit code. Only the engine sets `isError`. A hook can report a failed command only as `{ deny: text }`, which is what the redirect does for a non-zero exit. Answering `{ result }` with the stderr instead would make `$` report success (exit 0) for a failed command, which is worse.

**Workaround:** a script that needs the exit code or stderr calls `tools.mcp__codescout__run_command({command})` directly; its reply carries `exit_code` and `stderr` (measured: `exit_code: 2`, the stderr text, for `ls /nonexistent-dir`).

**Fix would need:** the engine to give a Bash result an exit code, or to map a hook's deny of a Bash call onto `$`'s `exitCode` and `stderr`. Not ours to change; file upstream if the user wants it.

**Refs:** codescout-companion/hooks/register.ts (the Bash redirect, deny on non-zero exit); box codemode entries on `repl_` ids and on REPL file helpers.
