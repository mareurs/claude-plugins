---
kind: entry
status: done
title: 'Four Code Mode entries look fixed in the code: check them in a live REPL script, then close'
closed: 2026-12-28
created: 2026-12-24
entry_kind: residual
log:
- '2026-12-24 open created codescout:44a1b50e-5682-4681-a977-79c1a33126e5'
- '2026-12-28 open -> done codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
status_since: 2026-12-28
---

Box quality/codemode-issues, read 2026-12-23 in codescout-companion/hooks/register.ts. c4f0123e: session id in the script's shell, and the 600000 ms default. 8d045b8c: write() and edit() after a completed write. readRaw / readViaShell: file(), edit(), write(). Unknown: whether 8d045b8c also covers the batch form of edit(). Still real by the code: $.timeout(3000) kills the command, and rg with no match shows as refused.

**Promoted from:** scratch box of session 1dc07a26-147e-42aa-b3b1-9be0e2cfda7b, entry 2026-12-23-four-code-mode-entries-look-fixed-in-the-code-check-them-in (moved by the root view of session 44a1b50e-5682-4681-a977-79c1a33126e5)

## Closed

Checked live on 2026-12-28: none of them held, because Claude Code 2.1.358 gives a script's call another id. Fixed in d72f273f; five entries of `quality/codemode-issues` are closed with the run (the batch form of `edit()` is covered). Two stay open with a next step: the timeout that stops the command, and exit 1 of `rg` listed as refused.
