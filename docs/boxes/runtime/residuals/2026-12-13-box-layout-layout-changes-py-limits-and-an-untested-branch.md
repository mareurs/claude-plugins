---
kind: entry
status: done
title: 'box-layout: layout_changes.py limits and an untested branch'
closed: 2026-12-19
created: 2026-12-13
entry_kind: residual
log:
- '2026-12-13 open created codescout:581c036b-ff07-4884-b1bc-581260ce2bc0'
- '2026-12-19 open -> done codescout:anonymous'
source: docs/superpowers/plans/2026-12-13-box-layout-current-box-model.md
status_since: 2026-12-19
topics:
- box-layout
---

**What is open:** `layout_changes.py` does not see a rename made while resolving a merge commit; a delete plus an identical new readme in one commit reads as `mv:`; a YAML comment in a readme leaks into the template value; the branch for a half rename seen only on the new side has no test. None gives a wrong record in a case seen; the operator sees the SHA at the gate.

**Done when:** each limit is fixed or stated in boxes.md § Unplanned changes, and the half-rename branch has a test in layout-changes.test.sh.

**From:** Task 3 review (minors 5, 6, 7 and the missing test).

## Closed

2cdd7061 strips inline comments from plain and quoted template names and adds an exact Git rename fixture whose new side is a collection. layout-changes.test.sh exited 0 with 26 checks passed. boxes.md documents the merge-commit limitation and the Git rename heuristic.
