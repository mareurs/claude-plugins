---
kind: entry
status: done
title: 'box-layout review: grouping one source leaves mixed operator decisions undefined'
closed: 2026-12-19
created: 2026-12-19
entry_kind: friction
log:
- '2026-12-19 open created codescout:anonymous'
- '2026-12-19 open -> done codescout:anonymous'
status_since: 2026-12-19
---

**What happened:** `references/boxes.md:70` assigns a decision to each gate line. Line 72 requires one row per source and preserves SHAs and targets, without specifying the disposition of each event when the operator answers differently. In a Git fixture, `notes/review` was created and moved. Submitting the two line-level decisions to the shipped `record` verb filed the approved creation and skipped the rejected move because its title already existed.

**What I did:** Ran the real scanner and record verb on the two changes. Inspected the filed YAML fields for the surviving target, decision and outcome.

**Worth keeping:** When a grouping rule merges events whose approvals are independent, test the mixed verdict case and preserve the decision for each event.

## Closed

74bbe4d5 records each unplanned event by full Git commit, source and target. The real record verb filed both opposing decisions for a creation and later move from the same source, and replay skipped both events. 22b31a63 protects the leading event ID from losing source discrimination when the dated key shortens the human-readable title. Omitting source from the ID reproduced a path collision through Codescout and failed the strengthened unit test.
