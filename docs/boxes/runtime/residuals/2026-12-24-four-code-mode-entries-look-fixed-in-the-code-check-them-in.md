---
kind: entry
status: open
title: 'Four Code Mode entries look fixed in the code: check them in a live REPL script, then close'
created: 2026-12-24
entry_kind: residual
log:
- '2026-12-24 open created codescout:44a1b50e-5682-4681-a977-79c1a33126e5'
status_since: 2026-12-24
---

Box quality/codemode-issues, read 2026-12-23 in codescout-companion/hooks/register.ts. c4f0123e: session id in the script's shell, and the 600000 ms default. 8d045b8c: write() and edit() after a completed write. readRaw / readViaShell: file(), edit(), write(). Unknown: whether 8d045b8c also covers the batch form of edit(). Still real by the code: $.timeout(3000) kills the command, and rg with no match shows as refused.

**Promoted from:** scratch box of session 1dc07a26-147e-42aa-b3b1-9be0e2cfda7b, entry 2026-12-23-four-code-mode-entries-look-fixed-in-the-code-check-them-in (moved by the root view of session 44a1b50e-5682-4681-a977-79c1a33126e5)
