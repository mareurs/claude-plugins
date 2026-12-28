---
kind: entry
status: done
title: 'tracker-hygiene: SKILL.md has about 100 bytes left under its size cap'
closed: 2026-12-28
created: 2026-12-13
entry_kind: residual
log:
- '2026-12-13 open created codescout:581c036b-ff07-4884-b1bc-581260ce2bc0'
- '2026-12-28 edited:title codescout:943dc9ff-948c-463a-98de-8b5947a7b15b'
- '2026-12-28 open -> done codescout:943dc9ff-948c-463a-98de-8b5947a7b15b'
source: docs/superpowers/plans/2026-12-13-box-layout-current-box-model.md
status_since: 2026-12-28
topics:
- tracker-hygiene
---

**What is open:** `tracker-hygiene/SKILL.md` is 15259 of 15360 bytes (2026-12-28), so the next sentence needs a cut elsewhere. A cut must keep the 15 cases of `eval/fixtures/cc-tracker-hygiene/` (about 9 to 14 USD for the whole suite, 4 models, n=3); on 2026-12-28 a removed section and a removed command block changed no score.

**Done when:** a reference takes detail, or a ruling raises the cap.

**Settled on 2026-12-28:** routing a reserved-key rename through `box-layout` has no case: `root_problems` is empty in the four local repositories with boxes (this one, codescout and two more). The skill relays the line and the operator renames.

**From:** Task 6 review; Task 5 review (minor 3).

## Closed

A reference took the detail: the repairs of D7 are in `references/d7-entry-defects.md` (commit 990319f7). SKILL.md is 14956 of 15360 bytes. The 15 eval cases, 4 models, n=3, old against new, show no regression (12.24 USD).
