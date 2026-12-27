---
kind: entry
status: fixed
title: 'Bash redirect: a thrown call or a ''command execution error'' reply still reaches the guard, which says the command was not run'
closed: 2026-12-27
created: 2026-12-23
entry_kind: bug
log:
- '2026-12-23 open created codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
- '2026-12-23 open -> landed codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
- '2026-12-27 landed -> fixed codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: low
status_since: 2026-12-27
---

**Where:** `codescout-companion/hooks/register.ts`, the `tool.call` hook for Bash.

**What is wrong:** two paths reach `pass()` after the command may have run: `$.mcp.call` throws after dispatch (client timeout, server restart), and run_command answers `command execution error` (`inner.rs`, after the spawn). The guard, or the rooted subagent's deny, then says that the call was not run. Probed 2026-12-23 with a throwing `mcp.call` in the mod's tests.

**Landed (2026-12-23):** a sent call that throws or answers `command execution error` is answered as `outcome unknown`; the tool pool is read before the send; with no `run_command` there, nothing is sent. Reviewed by Opus; pinned in `companion-mod.test.ts`. Not observed in a live session.

**Needed a decision (taken by the operator):** `docs/superpowers/specs/2026-11-24-codescout-redirect-mod-design.md` says that a codescout error and a thrown error call `next(e)`. Proposed by the review: answer `outcome unknown: the command may have run; check before you repeat it`, and keep `next(e)` where the call was never sent.

**From:** the review of `49587881`; the timeout case is [[2026-12-19-bash-redirect-runs-the-command-then-a-reply-with-no-numeric]].

## Fix provenance

- **SHA:** 7ea21e89 (main)
- **patch-id:** b265111c0c04341778bc742080757d7be2db5916

## Closed

The fix landed on 2026-12-23 did not hold live. Claude Code 2.1.358 does not throw when the server dies: `$.mcp.call` returns `isError: true` with `Connection closed`, and the call still reached the guard, which told the agent to run the command again (one Haiku session, fake server that exits after it ran the command). An `isError` reply to a sent call is now `outcome unknown`; the same session then shows it, and the command ran once. `command execution error` was checked live too and was right already. codescout sends its refusals from before the run with `isError: false`, and those still go to the guard. The tests used a throwing fake, which is why they were green.
