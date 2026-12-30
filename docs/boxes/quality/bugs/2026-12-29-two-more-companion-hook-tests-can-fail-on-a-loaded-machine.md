---
kind: entry
status: fixed
title: 'Two more companion hook tests can fail on a loaded machine: wake case 9 and the dedupe burst'
claimed_by: 9bb52739
closed: 2026-12-30
created: 2026-12-29
entry_kind: bug
log:
- '2026-12-29 open created codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
- '2026-12-30 edited:claimed_by codescout:9bb52739-139c-415c-b94d-93334dcc2d2c'
- '2026-12-30 open -> fixed codescout:9bb52739-139c-415c-b94d-93334dcc2d2c'
severity: low
status_since: 2026-12-30
---

f69e752d repaired wake cases 14, 18, 19 and the six dedupe calls. The Opus review of 2026-12-29 found two of the same kind:

- `codescout-companion/hooks/wake-on-job-end.test.sh` case 9 (two watchers race) keeps the 3 s deadline while the test writes the end of the job. With that write 4 s late it fails (`exit codes 2,2`). Fix: give both watchers `CODESCOUT_WAKE_DEADLINE_SECS="$PATIENT"`.
- `codescout-companion/hooks/pre-tool-guard.test.sh`, the burst of five subagents, must fit in 3 s. With 0.7 s for each call it records 2 strikes. Fix: the timed loop that the six calls above it have.

Neither fix was tried. Effect: a release can stop before the bump on a machine under heavy load; run it again.

## Closed

Fixed in 0117a1f7 and cabd5bed (merged in b90e7f56): wake cases 8, 9, 11, 14, 18, 19 synchronize on watcher arming under 60 s deadlines (74/74 under 1.5 s launch delay) and the 5-subagent dedupe burst retries if its 3 s window slips.
