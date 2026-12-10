---
kind: entry
status: fixed
title: Buddy migration can delete a duplicate candidate after its destination is replaced during comparison
closed: 2026-12-10
created: 2026-12-10
entry_kind: bug
log:
- '2026-12-10 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-10
---

## Observed

A regression test replaced the destination after the comparator opened it. The open descriptor still contained the old bytes, so the comparator declared the files identical and SessionStart cleanup deleted the only surviving copy of those bytes.

## Fixed

`750918d8` rechecks the paths against the metadata of the exact open files after a successful byte match. An intervening replacement or detectable edit stops cleanup for that run. The regression fixture preserves both the legacy source and the newly published destination. Buddy and OpenCode adapter suites passed.
