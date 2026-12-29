---
kind: entry
status: dropped
title: 'Claude Code host: reproduce manual compact and settings read failures on the affected profile; check Code Mode result handling in a live session'
closed: 2026-12-29
created: 2026-12-19
entry_kind: residual
log:
- '2026-12-19 open created codescout:261bdafd-1b36-4487-af3f-4bb115b415a2'
- '2026-12-29 open -> dropped codescout:f0c65e78-2121-4078-ae91-2c891d4c5fc0'
status_since: 2026-12-29
---

**Promoted from:** scratch box of session _codex-01a28ab4-4331-75b3-a8c1-7db67618295c, entry 2026-12-18-claude-code-host-reproduce-manual-compact-and-settings-read (moved by the root view of session 261bdafd-1b36-4487-af3f-4bb115b415a2)

## Closed

The title is all the entry holds, and what it names has entries with a cause: manual compact is bug `2026-12-16-mod-hook-session-compact-does-not-fire-for-manual-compact-cc` (the consequence repaired, seen live), the refused read of settings.json is friction `2026-12-16-a-read-only-look-at-settings-json-is-refused-as-a-plugin` (fixed-verified). The results of Code Mode calls ran live on 2026-12-29 in the recorder (bdfcce49). A recurrence gets a new entry with its error text.
