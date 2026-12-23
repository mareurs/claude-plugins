---
kind: entry
status: fixed
title: Bash redirect runs the command, then a reply with no numeric exit_code (timeout) falls to the guard, which says the call was blocked
closed: 2026-12-23
created: 2026-12-19
entry_kind: bug
log:
- '2026-12-19 open created codescout:3567f29b-1014-4ba6-8667-16fe7a9dfe5a'
- '2026-12-23 open -> landed codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
- '2026-12-23 landed -> fixed codescout:1dc07a26-147e-42aa-b3b1-9be0e2cfda7b'
severity: medium
status_since: 2026-12-23
---

**Where:** `codescout-companion/hooks/register.ts`, the `tool.call` hook for Bash (about line 803). It calls `callCs(..., 'run_command', args)`, so the command runs. Then, at line 827: `if (res.isError || !out || typeof out.exit_code !== 'number' || out.pending_ack) return pass()`. `pass()` is `next(e)`, and the next hook is the core guard (`core/pre-tool.mjs`). That guard denies with "This call is blocked because codescout offers a leaner path for shell work".

**What is wrong:** for a reply that has no numeric `exit_code` (seen: a run_command that hit its timeout and went on as a task, `"timed_out": true`), the command has already run. The agent is still told that it was blocked. The `catch { return pass() }` at the end has the same shape for an error thrown after `callCs`.

**Landed:** `49587881`: a timeout reply is now the answer of the call (test in `companion-mod.test.ts`). The other replies with no `exit_code` still go on to the guard, as the redirect design says.

**Seen:** 2026-12-18 in a watched session. A native Bash call that applied Python edits and ran tests got "blocked". The next call showed the edits in `git status`. The session wrote "the call was blocked… the edits were applied" and went on.

**Effect:** the agent reads a false refusal. It can run a write command a second time, or report that a change did not happen when it did.

**Fix:** once `callCs` has run the command, never fall to `next(e)`. Answer with what run_command returned: for a timeout, its task id and output so far. Keep `pass()` only for the paths before the call (gate, background).


## Fix provenance

- **SHA:** 4958788108933cf4e1fa68aeef4e0bccc950ec0e (main)
- **patch-id:** 6903f1f4796d4ad5166ec4fbf09fda77bc878555

## Closed

Checked live 2026-12-23 (Claude Code 2.1.357): a native Bash call `sleep 4` with timeout 2000 was answered "timed out: the command ran and may have changed files", not "blocked". The thrown-call case is the separate entry 2026-12-23-bash-redirect-a-thrown-call-or-a-command-execution-error.
