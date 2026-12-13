---
kind: entry
status: open
title: 'box-layout: layout_changes.py limits and an untested branch'
created: 2026-12-13
entry_kind: residual
log:
- '2026-12-13 open created codescout:581c036b-ff07-4884-b1bc-581260ce2bc0'
source: docs/superpowers/plans/2026-12-13-box-layout-current-box-model.md
status_since: 2026-12-13
topics:
- box-layout
---

**What is open:** `layout_changes.py` does not see a rename made while resolving a merge commit; a delete plus an identical new readme in one commit reads as `mv:`; a YAML comment in a readme leaks into the template value; the branch for a half rename seen only on the new side has no test. None gives a wrong record in a case seen; the operator sees the SHA at the gate.

**Done when:** each limit is fixed or stated in boxes.md § Unplanned changes, and the half-rename branch has a test in layout-changes.test.sh.

**From:** Task 3 review (minors 5, 6, 7 and the missing test).
