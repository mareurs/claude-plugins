---
kind: entry
status: done
title: 'box-layout review: an unrelated deferred row hides an unreviewed layout change'
closed: 2026-12-19
created: 2026-12-19
entry_kind: friction
log:
- '2026-12-19 open created codescout:anonymous'
- '2026-12-19 open -> done codescout:anonymous'
status_since: 2026-12-19
---

**What happened:** The gate files rejected and deferred rows before the plan or final record (box-layout/SKILL.md:99, 138). `layout_changes.py:81` uses the latest commit touching the layout ledger as the scan checkpoint. In a separate Git fixture, the scan first showed `notes/pending`. Filing a deferred `layout-note` for `notes/unrelated` advanced the checkpoint to that commit, and the next scan returned `changes: []`. The unplanned collection had no unplanned record.

**What I did:** Reproduced the interruption window through the shipped scanner and the real Codescout `record` verb. The fixture had no plan, so it exercised the ledger fallback added in 2cdd7061.

**Worth keeping:** A checkpoint has to certify that the relevant changes were processed. A general ledger write can occur before the run finishes.

## Closed

74bbe4d5 pins the surveyed commit and advances the scanner only from a committed checkpoint once the unplanned decisions are recorded. 22b31a63 places the checkpoint under the collection's files directory and validates it through Codescout. b5fd7256 detects pending files even when status.showUntrackedFiles is no. The real fixture keeps both outstanding changes after an unrelated deferral and retains a change that arrives during review. Reintroducing the latest-ledger marker and using current HEAD at checkpoint time each failed the scanner suite in an isolated clone.
