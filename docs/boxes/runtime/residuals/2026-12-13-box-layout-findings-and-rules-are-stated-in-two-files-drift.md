---
kind: entry
status: open
title: 'box-layout: findings and rules are stated in two files (drift risk)'
created: 2026-12-13
entry_kind: residual
log:
- '2026-12-13 open created codescout:581c036b-ff07-4884-b1bc-581260ce2bc0'
source: docs/superpowers/plans/2026-12-13-box-layout-current-box-model.md
status_since: 2026-12-13
topics:
- box-layout
---

**What is open:** (1) the three box findings (box without a rule, empty box, unplanned change) are rows in SKILL.md:61-63 and again in references/findings.md:15-21; (2) the order of the rule of a box is in SKILL.md:61 and in boxes.md:7 (SKILL.md keeps it because boxes.md is not read at the Findings step; pinned at box-layout.test.sh:518); (3) boxes.md:30 names three template folders, not `layout-box` or the `prompt-hamsa` `box` folder. Each pair agrees today and will drift on the next edit.

**Done when:** each rule lives in one file and the other points to it (cut the findings.md table down to the record values), with the pins moved.

**From:** final whole-branch review (minors 3 and 10); Task 5 review.
