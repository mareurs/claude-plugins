---
kind: entry
status: landed
title: 'Bash redirect: a thrown call or a ''command execution error'' reply still reaches the guard, which says the command was not run'
created: 2026-12-23
entry_kind: bug
log:
- '2026-12-23 open created codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
- '2026-12-23 open -> landed codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
severity: low
status_since: 2026-12-23
---

**Where:** `codescout-companion/hooks/register.ts`, the `tool.call` hook for Bash.

**What is wrong:** two paths reach `pass()` after the command may have run: `$.mcp.call` throws after dispatch (client timeout, server restart), and run_command answers `command execution error` (`inner.rs`, after the spawn). The guard, or the rooted subagent's deny, then says that the call was not run. Probed 2026-12-23 with a throwing `mcp.call` in the mod's tests.

**Landed (2026-12-23):** a sent call that throws or answers `command execution error` is answered as `outcome unknown`; the tool pool is read before the send; with no `run_command` there, nothing is sent. Reviewed by Opus; pinned in `companion-mod.test.ts`. Not observed in a live session.

**Needed a decision (taken by the operator):** `docs/superpowers/specs/2026-11-24-codescout-redirect-mod-design.md` says that a codescout error and a thrown error call `next(e)`. Proposed by the review: answer `outcome unknown: the command may have run; check before you repeat it`, and keep `next(e)` where the call was never sent.

**From:** the review of `49587881`; the timeout case is [[2026-12-19-bash-redirect-runs-the-command-then-a-reply-with-no-numeric]].
