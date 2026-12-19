---
kind: entry
status: open
title: 'box-layout review: an unrelated deferred row hides an unreviewed layout change'
created: 2026-12-19
entry_kind: friction
log:
- '2026-12-19 open created codescout:anonymous'
status_since: 2026-12-19
---

**What happened:** The gate files rejected and deferred rows before the plan or final record (box-layout/SKILL.md:99, 138). `layout_changes.py:81` uses the latest commit touching the layout ledger as the scan checkpoint. In a separate Git fixture, the scan first showed `notes/pending`. Filing a deferred `layout-note` for `notes/unrelated` advanced the checkpoint to that commit, and the next scan returned `changes: []`. The unplanned collection had no unplanned record.

**What I did:** Reproduced the interruption window through the shipped scanner and the real Codescout `record` verb. The fixture had no plan, so it exercised the ledger fallback added in 2cdd7061.

**Worth keeping:** A checkpoint has to certify that the relevant changes were processed. A general ledger write can occur before the run finishes.
