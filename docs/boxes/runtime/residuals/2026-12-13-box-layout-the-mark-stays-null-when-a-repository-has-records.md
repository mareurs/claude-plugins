---
kind: entry
status: done
title: 'box-layout: the mark stays null when a repository has records but no plan'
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

**What is open:** `layout_changes.py` takes the mark from the newest plan file. A repository whose runs filed only rejected or deferred rows has `codescout/layout` records and no plan, so the mark stays null, source 3 never starts, and hand moves before the first plan are lost. The spec (§ unplanned changes) states the mark this way, so a fix changes the spec: with no plan file, fall back to `git log -1 -- docs/boxes/codescout/layout`.

**Done when:** the operator rules (keep the spec, or add the fallback), and the ruling is in the spec, `layout_changes.py`, boxes.md § Unplanned changes and a test.

**From:** final whole-branch review of the box-layout plan (minor 5).

## Closed

2cdd7061 establishes the scan mark from the committed layout ledger when no plan is present. The regression fixture first returned a null mark and then passed, reporting only the collection added after the record commit.
