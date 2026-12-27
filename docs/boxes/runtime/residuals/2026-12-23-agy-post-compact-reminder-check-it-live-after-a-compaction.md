---
kind: entry
status: open
title: 'agy post-compact reminder: check it live after a compaction in the middle of a turn, and with the merged version'
created: 2026-12-23
entry_kind: residual
log:
- '2026-12-23 open created codescout:69df702e-0cc5-4950-be1c-572775e0e22b'
status_since: 2026-12-23
---

`harnesses/agy/codescout-companion/hooks/checkpoint.mjs` (commit 4cc885ed) finds a new CHECKPOINT row at the next PreInvocation. Checked live on 2026-12-23 with agy 1.6.1 for a `/compact` prompt, before the last changes to the wording and to the detection by position; those are covered by tests and a replay of real transcripts.

**Open:** a compaction that agy starts by itself between two model calls (4 of 22 in the transcripts read) was not tried live. If the row reaches the disk after the hook runs, the reminder comes one model call later.

**Next:** after the merge, restart agy, let a long turn compact, and look for the POST-COMPACT system message directly after the CHECKPOINT row in `transcript_full.jsonl`.

**2026-12-27, agy 1.6.1, merged version:** after a `/compact` prompt the POST-COMPACT system message came at the next model call, directly after the user row that follows the CHECKPOINT row (three compactions in two conversations). Still open: a compaction in the middle of a turn. It needs a turn long enough to make agy compact by itself.

2026-12-27, agy 1.6.4 (installed that day): the driver `run2.py` gave the same answers as on 1.6.1: with the companion, the agent quotes the first two headings of the reconnaissance skill after two compactions. Since 1.6.2 agy also lists the skills already read and reminds the agent to read them again (its changelog). Not measured on 1.6.4: a run without the companion, and a compaction in the middle of a turn.
