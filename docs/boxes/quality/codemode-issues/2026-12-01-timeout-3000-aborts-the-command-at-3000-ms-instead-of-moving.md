---
kind: entry
status: fixed
title: '`$.timeout(3000)` aborts the command at 3000 ms instead of moving it to the background'
closed: 2026-12-28
created: 2026-12-01
entry_kind: bug
log:
- '2026-12-01 open created codescout:anonymous'
- '2026-12-28 open -> fixed codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
severity: medium
status_since: 2026-12-28
---

**Summary:** `$.timeout(3000)` aborts the command at 3000 ms instead of moving it to the background.

**Symptom:** The tool text says a command past its timeout moves to the background. The command was killed.

**Evidence:** observed 2026-12-01 in a Code Mode script of a codescout session; the build was not recorded. Filed first as a friction in the codescout checkout (2026-12-01-code-mode-timeout-3000-aborts-the-command-at-3000-ms-instead).

**Resume:** Background it as documented, or change the text.

**Seen again, 2026-12-28 (build 2.1.358, companion with d72f273f):** `$` with a timeout of 3000 ms on `sleep 8; echo done > late.txt` threw "Exit code 1 [the command did not finish or could not start: $.process.run(bash) aborted: still running after 3000ms]", and the file was never written. Without the redirect (same prompt, no codescout server) the command moved to the background, `exitCode` was null, `running` named the task, and the file was there 10 seconds later.

**Cause:** `runForScript` (`hooks/register.ts`) runs the command with `$.process.run`, which stops it at `timeoutMs` and has no background.

**Next step (owner: a session in claude-plugins):** propose to let the native tool run a script's `$`. On 2.1.358 it already gives the whole behaviour that `runForScript` imitates: background at the timeout, and exit 1 of `rg` as an outcome. That conflicts with the decision `knowledge/codemode` 2026-11-29-every-repl-read-write-and-edit-is-answered-by-the-companion (calls are logged by codescout), so an Opus subagent proposes first and the operator decides.

## Closed

A script's `$` runs in Claude Code's own Bash tool. Seen live on 2026-12-28 (build 2.1.358, companion and codescout on): with a timeout of 3000 ms the command moved to the background, `exitCode` was null, `running` named the task, and the file it writes was there 10 seconds later.

- **SHA:** 39c2f28c68c59b5b1d77dec0d5173dfe96b3fcb5 (main)
- **patch-id:** 28412e76012972d526887d1ae74211481a531781
