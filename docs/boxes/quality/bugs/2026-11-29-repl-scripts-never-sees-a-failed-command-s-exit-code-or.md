---
kind: entry
status: mitigated
title: 'REPL scripts: $ never sees a failed command''s exit code or stderr, because a hook can report a Bash failure only as a deny'
closed: 2026-11-29
created: 2026-11-29
entry_kind: bug
last_observed: 2026-11-30
log:
- '2026-11-29 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
- '2026-11-29 open -> mitigated codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
severity: low
status_since: 2026-11-29
---

**Seen:** 2026-11-30, Claude Code 2.1.332, profile ~/.claude-codemode, in a Code Mode REPL script, after the companion redirect answered every Bash call (commits 4c961637, 74030e9c). `await $`ls /nonexistent-dir`.nothrow()` gives `exitCode: 1` and an empty `stdout`; the real exit code (2) and the stderr text ("ls: cannot access ...") appear only in the REPL's list of refused calls, not in the result. A script that needs the cause of a failure cannot read it.

**Expected:** `$` reports the command's real exit code and stderr, as a native Bash does.

**Why it cannot be fixed in the hook:** the Bash output schema (`claude-code-tools/index.d.ts`, `Bash:` result) has `stdout`, `stderr`, `interrupted`, `rawOutputPath?`, `isImage?` and `backgroundTaskId?`: no exit code. Only the engine sets `isError`. A hook can report a failed command only as `{ deny: text }`, which is what the redirect does for a non-zero exit. Answering `{ result }` with the stderr instead would make `$` report success (exit 0) for a failed command, which is worse.

**Workaround:** a script that needs the exit code or stderr calls `tools.mcp__codescout__run_command({command})` directly; its reply carries `exit_code` and `stderr` (measured: `exit_code: 2`, the stderr text, for `ls /nonexistent-dir`).

**Fix would need:** the engine to give a Bash result an exit code, or to map a hook's deny of a Bash call onto `$`'s `exitCode` and `stderr`. Not ours to change; file upstream if the user wants it.

**Refs:** codescout-companion/hooks/register.ts (the Bash redirect, deny on non-zero exit); box codemode entries on `repl_` ids and on REPL file helpers.

## Closed

Fixed for the exit code and the output; stderr is merged into stdout. Measured live 2026-11-30 after /reload-plugins, build 2.1.332.
- The redirect now denies a REPL script's failed command in the native shape, `Exit code N` then the output (commit da9f5573). The engine reads it: `$`ls /nonexistent-dir`.nothrow()` gives `exitCode: 2` and the ls message; `sh -c 'exit 7'` gives `exitCode: 7`; without `.nothrow()` it throws a `ShellError` with the right `exitCode`. My claim in this entry that only the engine can carry an exit code was wrong: the engine parses the error text.
- A failed command with a long output gets a last line with the buffer id, so the script can ask for the rest (swept into commit 99629f03): `seq 1 20000; exit 3` gave `exitCode: 3`, the head and tail, and `@cmd_299554b5`; `grep -c "" @cmd_299554b5` in the same script counted 20000 lines.
- Left as it was: `stderr` is never separate (the native shape has one text), so a script that needs stdout and stderr apart calls `tools.mcp__codescout__run_command` directly. The model's own failed Bash call keeps the redirect's prefix and does not get the buffer line.
