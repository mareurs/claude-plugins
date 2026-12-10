---
kind: entry
status: fixed
title: Buddy manual migration bypasses the SessionStart destination lock
closed: 2026-12-09
created: 2026-12-09
entry_kind: bug
log:
- '2026-12-09 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-09
---

## Observed

An isolated test held the lock file used by SessionStart and invoked the real migration CLI. `--apply` succeeded and copied the legacy identity despite the held lock. Concurrent migrations could write to the same destination while SessionStart was also eligible to clean the sources.

## Fixed

`60147deb` shares one non-blocking destination lock across the manual apply command and SessionStart. SessionStart holds it through cleanup. A contending manual process exits with a retry message and does not copy files. A dry run still reports its preview. Integration tests verify contention, successful apply after release, and rejection of an overlapping destination before creating a lock. The Buddy and OpenCode adapter suites passed.
