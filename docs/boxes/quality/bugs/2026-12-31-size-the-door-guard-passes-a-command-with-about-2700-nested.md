---
kind: entry
status: open
title: 'size: the door guard passes a command with about 2700 nested substitutions'
created: 2026-12-31
entry_kind: bug
log:
- '2026-12-31 open created codescout:dd24743c-5727-4200-8615-1fb1d5885424'
severity: low
status_since: 2026-12-31
---

**What:** `readShell` in `codescout-companion/hooks/core/pre-tool.mjs` is recursive. About 2700 nested `$(` throw `RangeError`, `doorDenyReason` catches it and allows the command. The limit was about 2900 before the lexer port. `scan_shell` in codescout uses a heap stack. Predates the port.

**Next:** turn `commands`, `parameter` and `doubleQuotes` into one heap stack of frames, as `scan_shell` does.
