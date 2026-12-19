---
kind: entry
status: partial
title: box-layout review of scan checkpoints, decisions and recent instruction edits
closed: 2026-12-19
created: 2026-12-19
entry_kind: audit
log:
- '2026-12-19 open created codescout:anonymous'
- '2026-12-19 open -> partial codescout:anonymous'
status_since: 2026-12-19
---

**Symptom:** Review of box-layout changes 2cdd7061, 12cd8652 and 562a6bf2. The scanner can lose an unreviewed change after an unrelated decision. Recording can omit a later decision for the same source.

**Prompt under audit:** `codescout-companion/skills/box-layout/SKILL.md`, the boxes, execute and findings references, and the scanner and scaffold code those files point to. Reviewed from main at d78a1c5c.

**Read-as-stranger gap:** The Gate step records deferred rows before execution, and the next survey uses any layout-ledger commit as its scan checkpoint. The unplanned-change guidance asks for a decision per line and also for a single record per source. It prescribes preserving SHAs and targets, leaving mixed decisions undefined. Section 7 says a live row blocks a same-day record, while the shipped verb also skips a dropped row filed that day.

**Decoration to cut:** Replace the competing per-line and per-source recording instructions with a single policy. Keep one lookup for box rules.

**Contract missing:** Define which persisted event marks a survey complete, how approval is preserved for each unplanned event, and which terminal rows can still block a same-day record.

**Placement defects:** Put the checkpoint condition where Gate and Record meet. Keep the same-day rule in Record and link the reopen procedure to it.

**Eval status:** Two runtime cases in a disposable Git fixture through the installed Codescout. The real layout, scanner and scaffold fixture suites passed 37, 26 and 5 checks respectively. In cloned checkouts, three of four applied text mutations survived the 295-check contract suite: reverse rule precedence, invert the empty-box condition and break the lookup anchor. Deleting a shipped template row failed the catalogue check. No graded agent comparison was run.

**Recommended next move:** Add recovery and mixed-decision fixtures, then repair the checkpoint and recording contracts against them. Add a check that each internal lookup anchor resolves and verify the competing rule sources with a fixture.

**Prediction:** A retry after an unrelated deferred row still lists the outstanding change. A creation that is approved and move that is rejected keeps both dispositions. Removing a template or breaking the lookup route produces a failing validation.

**Confidence:** High for the reproduced file and CLI behavior. Agent behavior remains unmeasured.

**Evidence:** [[2026-12-19-box-layout-review-an-unrelated-deferred-row-hides-an]] and [[2026-12-19-box-layout-review-grouping-one-source-leaves-mixed-operator]].

## Closed

The review reproduced the checkpoint loss and the mixed-decision omission through the installed command flow. The structural catalogue check caught a missing template, while three instruction mutations stayed green. The isolated scaffold cases passed. Paired agent behavior remains unmeasured.

## Now

74bbe4d5, 22b31a63 and b5fd7256 address the reproduced checkpoint and decision losses and clarify the same-day closed-entry rule. The real integration fixture passed 42 checks and verifies that the checkpoint location passes the collection checker. The scanner passed 36 checks and the layout verbs passed 83. All six applied mutations were caught on retest, including the three instruction mutations that survived the review and the three runtime contract mutations for the baseline, the surveyed boundary and the leading event ID. The source-omission mutation also reproduced a dated-path collision through the real Codescout command. Agent behavior has not been measured in a paired comparison.
