---
kind: entry
status: open
title: 'reconnaissance: 25 KB of case law restates what 2026 models already do; cut to 4 KB of traps sorted by the moment of need'
created: 2026-12-24
entry_kind: audit
log:
- '2026-12-24 open created codescout:f89fb351-d513-4860-a36f-08913d1233cd'
status_since: 2026-12-24
---

**Symptom:** the 2026-12-23 and 12-24 modernizations left `reconnaissance` unchanged: `SKILL.md` 13,811 B and `references/seam-classes.md` 25,543 B (22 laws in paragraphs of up to 4 KB, with promotion history inside).
**Prompt under audit:** `codescout-companion/skills/reconnaissance/SKILL.md` and `references/seam-classes.md`.
**Read-as-stranger gap:** the laws are sorted by date of promotion, not by the moment an agent needs them, and no eval case tested one of them.
**Eval status:** present: `eval/fixtures/cc-reconnaissance` (8 cases, 3 new) and `eval/fixtures/cc-reconnaissance-seams` (32 cases: 23 traps, 2 friction, 7 held-out), 4 models, n=3, three arms, judge agreement 98%, 35.34 USD of matrix runs. Frozen in `eval/baselines/2026-12-24/reconnaissance/`.
**Move:** base arm first. Laws that all models apply without the skill became one line each (6 reminders) or left (migration order, writer and reader shape, key shape, trait default, `include_str!`, last-writer identity). The `guide_hints_emitted` law left untested: it contradicts the current codescout workspace guide. The laws with a deficit stayed, in 2 to 4 sentences, under the action that triggers them. `SKILL.md` lost duplicated rationale and the composition table and kept every command.
**Result (without -> old -> new):** core value 0.32 -> 1.00 -> 1.00; seams value 0.79 -> 0.96 -> 0.99; held-out cases 0.66 -> 0.87 -> 1.00; seams friction 0.75 -> 0.81 -> 1.00; 0 friction cells. Bytes: 39,354 -> about 12,470.
**Limits:** two rubrics (seam-01, seam-10) were loosened after the first run, because they failed correct answers, and all arms were graded again. The new text had one polish round on the original cases; the held-out cases were written before its final run and it was not changed after them. The old and new texts hold examples close to seam-05, 14, 20 and 22, so read the held-out row first. Each case is one short question: whether an agent opens `seam-classes.md` during a long task is not measured.
**Prediction:** fewer recon entries that say a listed rule did not fire (9 of 325 on 2026-12-24).
**Confidence:** high for the cut, medium for the behaviour in long sessions.
