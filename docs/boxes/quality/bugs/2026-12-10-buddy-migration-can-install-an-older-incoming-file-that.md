---
kind: entry
status: fixed
title: Buddy migration can install an older incoming file that changes after backup
closed: 2026-12-10
created: 2026-12-10
entry_kind: bug
log:
- '2026-12-10 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-10
---

## Observed

A regression fixture changed the incoming file and moved its modification time earlier just after the existing destination had been backed up. Migration selected the original incoming file as newer, then took a fresh snapshot after the change and installed the now-older file. The temporary destination was read to confirm the overwrite.

## Fixed

`2cbbff85` keeps the source metadata used in the winner decision and verifies it before staging and again before publication. The test confirms that the current destination survives the conflict and that a fresh run archives the now-older source. Buddy and OpenCode adapter suites passed.
