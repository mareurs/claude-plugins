---
kind: entry
status: open
title: 'box-layout SKILL.md: one idea (the layout is what codescout box --json lists) replaces the five-box frame'
created: 2026-12-13
entry_kind: audit
log:
- '2026-12-13 open created codescout:581c036b-ff07-4884-b1bc-581260ce2bc0'
status_since: 2026-12-13
---

**Symptom:** the skill planned only the five default boxes. A non-default-boxes repository run (7 of 8 with `summary` null) ended with an empty plan; a report-poc run never offered `frictions`' empty box; the record verb `record.py` imported `subprocess`, and the codescout guard test failed in a repository that holds the collection (pytest 1 failed/6 passed).

**Prompt under audit:** `codescout-companion/skills/box-layout/SKILL.md`, rewritten on branch `box-layout-current-box-model` (11903 B → 11315 B), with `references/boxes.md` new and per-case detail moved to `references/`.

**Read-as-stranger gap:** "the five boxes" read as the whole space of targets; `boxes[].summary` null read as "no finding"; no source for changes made by hand since the last plan.

**Decoration to cut:** per-target executed-row tests and the no-box procedure moved out of SKILL.md into `references/execute.md`; skill-folder template list moved to `references/boxes.md`.

**Contract missing:** none added to SKILL.md; the three sources (binary reports, records with no box, layout changes since the mark) are now the one organising sentence, `layout_changes.py <repo> --json` is the only reader of source 3.

**Placement defects:** per-case detail still in SKILL.md at first draft (reviewer found it); moved in fix round 1. Open: the rule order of a box is stated in SKILL.md and in `references/boxes.md` (a pointer would do).

**Eval status:** present (n=4 cases x 2 arms, 1 run each; 15 assertions, graded by agents with transcripts; `old_skill` = snapshot of 2026-12-13). with_skill 15/15, old_skill 9/15 (61% mean of case rates). Weak assertions: system-box #2 and #3, report-poc #1/#3/#4, fresh-repo #1/#2 do not discriminate; non-default-boxes #1/#5 pass vacuously for the empty old plan. No second run per arm: variance unknown.

**Recommended next move:** keep the rewrite; tighten the weak assertions before the next skill change, and make the rule-order sentence in SKILL.md a pointer to `references/boxes.md`.

**Prediction:** on a repository with non-default boxes and `summary` null, a with_skill run files at least one `box without a rule` row and lists the changes since the newest plan (non-default-boxes fixture: 8 lines); an old_skill run does neither.

**Confidence:** medium (N=1 per arm and case; the largest differences come from content the old skill could not produce: the `unplanned` and `box without a rule` findings are new in the rewrite, so the delta partly measures the new feature set, not a better phrasing of the old one).

**Outcome:**
