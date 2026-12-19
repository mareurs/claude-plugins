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

**What is open:** the merge of branch `box-layout-current-box-model` (a4c3af60) is on main, but a skill edit is live only after `release.sh` seeds a new cache. The codescout bug `2026-12-13-the-box-layout-skill-s-layout-box-template-copies-a-record` (quality/bugs of the codescout repository) asked for the rewrite this branch makes; the operator had it closed on 2026-12-14 (codescout `dc17f3de9`, verified by its own reproduction: 81 passed). Nothing is pushed. One step of that bug's Resume line is still open: run box-layout in the codescout repository for the plan [[2026-12-13-box-layout-2026-12-13]], that is make `codescout/layout` from the `layout-box` template and `record` the plan's two rows (`mv:system/debug`, `new:… system/recipes`, both approved, done).

**Done when:** `NO_PUSH=1 ./scripts/release.sh codescout-companion minor` ran (the operator's call), the profiles are reloaded, and the codescout repository holds `codescout/layout` with the two rows of that plan.

**From:** finish of the box-layout plan.

## Now

The original box-layout merge a4c3af60 is an ancestor of the companion 1.27.7 version commit 041d980b. Subsequent box-layout fixes in 2cdd7061 remain in the checkout. On 2026-12-19, the Codex cache at 1.27.7 differed from the local marketplace at hooks/box-flush-stop.mjs. The original task still calls for confirmation of the reload and both layout records in the Codescout repository.
