---
kind: entry
status: open
title: 'The final text of the box tool (07530665): B2 and B3 19 of 20 right, 10 of 20 runs in one script, mean 98K; the miss was a model counting by eye'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: claude-plugins-b9 2026-11-30
status_since: 2026-11-30
topics:
- codemode
- box-tool
- measurement
---

**What:** On the final shipped text of the box tool (HEAD 07530665: query text "all boxes", BOX_BRIEF and description "total counts every status, so to count one status pass status", note on an unknown status, bounded binary lookup), B2 and B3 are 19 of 20 right, the tool is used in 20 of 20 runs and 10 of 20 runs finish in one script (76 to 77K); the mean of the four cells is 98K, against 101K on 8a11e2a8 and 128K with the live-only default.

**Checked by:** 20 subagent runs, B2 and B3 of docs/superpowers/specs/2026-11-30-box-tool-for-code-mode-design.md, neutral prompt (the question and "Reply with the number only"), Haiku 5.5 and Sonnet 5.5, n=5 per cell, random order, one task per run, descriptions YB<n><h|s><i>, 2026-11-30 13:50, after /reload-plugins; checked first that the module runs the final code (an unknown status returns total 0 and a note naming the present statuses, query says all boxes, two parallel calls answer). Same counting as [[2026-11-30-with-the-default-of-the-box-tool-changed-to-every-entry-b2]]. Truth at the start and at the end (unchanged): B2 4, B3 5.

**Why it matters:** it measures the wording that ships, which the two earlier waves did not.

| cell | 8a11e2a8 (every entry, first wording) | 07530665 (final wording) |
|---|---|---|
| Haiku B2 | 2.8 req, 116K, 5/5 right | 2.8 req, 113K, 5/5 |
| Haiku B3 | 2.4 req, 93K, 5/5 | 2.2 req, 85K, 5/5 |
| Sonnet B2 | 2.0 req, 76K, 5/5 | 2.0 req, 76K, 5/5 |
| Sonnet B3 | 3.0 req, 119K, 5/5 | 3.0 req, 119K, 4/5 |

- Correct: 19 of 20 (20 of 20 on 8a11e2a8). The one miss is YB3s2 (Sonnet, B3): it answered 4, the truth is 5. The call was right ({box: bugs, status: open, limit: 500}) and the tool returned the right entries; the run printed the list of created dates and counted the ones before 2026-11-29 by eye instead of filtering in JavaScript. A counting slip of the model, not a defect of the tool; one run in 20 does not separate it from noise.
- Requests: 10 of 20 runs took 2 (one script, 76 to 77K), 10 took 3 (two scripts, 119 to 128K); 9 of 20 on 8a11e2a8. The mean of the four cells is 98K against 101K: the wording changed the cost by no more than the noise.
- The new text was not exercised: no run passed a status that no entry has, no run used query, no run counted one status without limit (every call passed limit 500 or 1000), so the note and the counting hint were never needed on B2 and B3. They need questions that call for them.
- Not covered: n=5, one family of questions, no control in this wave, the main agent.
