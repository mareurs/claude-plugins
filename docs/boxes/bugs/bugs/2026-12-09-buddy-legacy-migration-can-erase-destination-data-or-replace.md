---
kind: entry
status: fixed
title: Buddy legacy migration can erase destination data or replace summons history
closed: 2026-12-09
created: 2026-12-09
entry_kind: bug
log:
- '2026-12-09 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-09
---

## Observed

The automatic cleanup used the legacy profile list even when the configured Buddy home was a member of that list. Isolated tests reproduced deletion for a direct destination, a symlink to that destination, and a destination nested under a legacy skills tree. The merge also overwrote existing destination-only entries in `summons.log`.

## Fixed

`4709ef75` excludes the resolved destination from migration sources, rejects other source/destination overlaps before writing or deleting data, and cleans up only legacy directories included in the merge. The summons log keeps the union of destination and source histories, with an atomic replacement. Regression tests cover the direct path, alias, nested path, existing history, and a simulated replacement failure. The Buddy and OpenCode adapter suites passed.
