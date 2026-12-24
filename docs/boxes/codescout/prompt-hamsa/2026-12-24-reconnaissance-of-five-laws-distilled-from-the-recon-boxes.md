---
kind: entry
status: open
title: 'reconnaissance: of five laws distilled from the recon boxes only one is a deficit of the 2026 models (tests deleted with the code they used as setup)'
created: 2026-12-24
entry_kind: audit
log:
- '2026-12-24 open created codescout:f89fb351-d513-4860-a36f-08913d1233cd'
status_since: 2026-12-24
---

**Symptom:** 148 of 325 recon entries fall in eight generic classes; five of those had no trap, or half of one, in `seam-classes.md`.
**Prompt under audit:** `codescout-companion/skills/reconnaissance/references/seam-classes.md` after the cut of [[2026-12-24-reconnaissance-25-kb-of-case-law-restates-what-2026-models]].
**Rule set before the run:** a law enters when a case of it scores under 0.85 without the skill and under 0.95 with the current text.
**Result (4 models, n=3):** in: tests deleted with the code that they used as setup (0.54 without, 0.40 with the text of 5a9f678b, 1.00 new; held-out case 44: 0.21 without, 1.00 new). Not in: reuse "same as X" (0.31 without, 0.96 with the current text), retry helper, window that spans a switch, control arm behind a registry, real data, identity and machine of a probe (0.94 to 1.00 without).
**Lesson 1:** how often a mistake is recorded does not say that a model lacks the rule. Run the base arm before a law from the boxes becomes text.
**Lesson 2:** a one-line reminder is not free. "Search the whole tree" and "read the skipped counts" drew Hydrogen and Neon away from the real question (0.67 -> 0.08 and 1.00 -> 0.42 on case 34).
**Limits:** case 43 (reviewer framing) is at the ceiling without the skill and proves nothing. A criterion of case 33 was corrected after the run and all arms were graded again. Long sessions are not measured.
**Eval status:** present, `eval/baselines/2026-12-24/reconnaissance/`.
**Confidence:** high for what stays out on short questions, medium for long sessions.
