---
kind: entry
status: partial
title: box-layout finding lookup and skill-owned template catalogue
closed: 2026-12-19
created: 2026-12-19
entry_kind: audit
log:
- '2026-12-19 open created codescout:anonymous'
- '2026-12-19 open -> partial codescout:anonymous'
status_since: 2026-12-19
---

**Artifact:** `codescout-companion/skills/box-layout/SKILL.md` and its boxes, findings and execute references.

**Symptom:** The documentation residual lists duplicate finding and lookup rules, and the structural regression reports a missing template catalogue. Five template folders ship in the two plugins.

**Gap:** The box finding appeared in two detection tables and the lookup appeared in both the skill entrypoint and a reference. A template list in prose omitted the layout and prompt-audit bundles.

**Move:** Keep detection and lookup in the Findings step, point the references to it, and compare the documented template catalogue with the shipped folders.

**Prediction:** The contract suite will identify the duplicate rule on the baseline and accept one reachable lookup after the change. Every shipped template will map to the owning skill.

**Eval status:** Existing structural and CLI fixture suites. The edited prompt has no independent paired agent evaluation.

**Confidence:** High for the file and CLI contracts. Agent behavior remains unmeasured.

## Closed

12cd8652 passed the structural regression after the old files failed it. The CLI fixtures still passed and compare the five default rules to the installed binary. The catalogue test matched all five shipped folders with their owning skills. No independent paired agent evaluation was run.
