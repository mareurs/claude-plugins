---
kind: entry
status: fixed
title: Buddy migration can replace a destination file created or edited during copying
closed: 2026-12-10
created: 2026-12-10
entry_kind: bug
log:
- '2026-12-10 fixed created codescout:anonymous'
severity: medium
status_since: 2026-12-10
---

## Observed

Regression fixtures changed or created the destination after the merge made its decision. The original implementation continued to replace the target. An isolated smoke test confirmed that a local edit made just after the archive step was overwritten by the incoming version.

## Fixed

`19d3189c` retains the destination state from the merge decision and checks it immediately before replacement. The original local edit, a new file, and a newly created dangling link each cause the replacement to stop. The tests cover amendments during staging and after backup. Buddy and OpenCode adapter suites passed.
