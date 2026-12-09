---
kind: entry
status: fixed
title: Repeated Buddy migration conflicts overwrite the first archived version
closed: 2026-12-09
created: 2026-12-09
entry_kind: bug
log:
- '2026-12-09 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-09
---

## Observed

An isolated test merged two successive versions of the same legacy skill against a newer destination file. Both conflicts wrote to the same backup path. The second run replaced the first archived version even though neither was the destination winner.

## Fixed

`e8205a92` keeps the first backup at its existing path and archives further distinct versions by content under `.migration-backup/.versions`. Exclusive creation protects occupied slots. The test verifies both bytesets, a write-free preview, and a rerun with no new backups. The simulated archive-write error keeps the original files and removes the partial archive. Buddy and OpenCode adapter suites passed.
