---
kind: entry
status: open
title: 'box-layout and tracker-hygiene release: the skills are not live until release.sh'
created: 2026-12-13
entry_kind: residual
log:
- '2026-12-13 open created codescout:581c036b-ff07-4884-b1bc-581260ce2bc0'
source: docs/superpowers/plans/2026-12-13-box-layout-current-box-model.md
status_since: 2026-12-13
topics:
- box-layout
---

**What is open:** the merge of branch `box-layout-current-box-model` (a4c3af60) is on main, but a skill edit is live only after `release.sh` seeds a new cache. The codescout bug `2026-12-13-the-box-layout-skill-s-layout-box-template-copies-a-record` (quality/bugs of the codescout repository) asks for the rewrite this branch makes, and stays open until the operator says it may close. Nothing is pushed.

**Done when:** `NO_PUSH=1 ./scripts/release.sh codescout-companion minor` ran (the operator's call), the profiles are reloaded, and the codescout bug is closed with the operator's OK.

**From:** finish of the box-layout plan.
