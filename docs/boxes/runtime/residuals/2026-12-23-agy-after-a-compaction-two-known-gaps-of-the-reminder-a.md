---
kind: entry
status: open
title: 'agy after a compaction: two known gaps of the reminder (a failed scratch call is not repeated, the long scratch start text does not come back)'
created: 2026-12-23
entry_kind: residual
log:
- '2026-12-23 open created codescout:69df702e-0cc5-4950-be1c-572775e0e22b'
status_since: 2026-12-23
---

Both are choices of commit 4cc885ed, not defects seen in use.

- When `codescout box scratch list` fails or takes more than 5 s, the reminder goes out without the scratch line and is not repeated. The state is saved first, so that a hook stopped at its timeout does not repeat the block.
- Claude Code repeats the scratch start text (`SCRATCH_SESSION_TEXT`) at each compaction. agy gets only the one line that prints the open entries, and nothing about scratch when none is open.

**Look again when** agy sessions stop filing plans or residuals after a compaction.
