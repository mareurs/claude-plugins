---
kind: entry
status: open
title: 'With the default of the box tool changed to every entry: B2 and B3 20 of 20 right, 9 of 20 runs in one script, mean 101K against 128K'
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

**What:** With the default changed to every entry (8a11e2a8), B2 and B3 are 20 of 20 right on Haiku and Sonnet, the tool is used in 20 of 20 runs, and 9 of 20 runs finish in one script (2 requests, 76K) where 2 of 20 did before; the mean of the four cells is 101K against 128K.

**Checked by:** 20 subagent runs, B2 and B3 of docs/superpowers/specs/2026-11-30-box-tool-for-code-mode-design.md, neutral prompt (the question and "Reply with the number only"), Haiku 5.5 and Sonnet 5.5, n=5 per cell, random order, one task per run, descriptions ZB<n><h|s><i>, 2026-11-30 12:11, after /reload-plugins with HEAD 8a11e2a8 live (checked first: bugs answers 66 entries, no hidden field, the description says "default: every entry"). Same counting as [[2026-11-30-the-box-tool-with-its-brief-added-by-agent-spawn-30-of-30]]. Truth at the start and at the end (unchanged): B2 4, B3 5. hooks/ did not change between 8a11e2a8 and the end of the runs.

**Why it matters:** it closes the one defect of the first wave (a closed entry hidden by the default) and shows what is left of the cost.

| cell | before (live-only default) | now (every entry) |
|---|---|---|
| Haiku B2 | 3.4 req, 143K, 4/5 right | 2.8 req, 116K, 5/5 right |
| Haiku B3 | 2.8 req, 112K, 5/5 | 2.4 req, 93K, 5/5 |
| Sonnet B2 | 3.2 req, 128K, 5/5 | 2.0 req, 76K, 5/5 |
| Sonnet B3 | 3.2 req, 128K, 5/5 | 3.0 req, 119K, 5/5 |

- Correct: 20 of 20 (before: 19 of 20 on these cells, the miss was a Haiku B2 run that ignored hidden:1). Tool used: 20 of 20.
- Requests: 9 of 20 runs took 2 (one script, 76 to 85K, the floor of the spec's typed-text arm at 77K), 11 took 3 (two scripts, 119 to 127K); before 2 of 20 took 2. The mean of the four cells falls from 128K to 101K, 21%.
- The two points the tool's implementer asked about. (1) The default limit is 20 and total counts every status. None of the 20 runs relied on it: every run passed limit 500 or 1000 and logged total, shown and cut, so the question of an agent that counts one status without status and without limit is not tested by B2 and B3; no run was hurt. (2) The query text still says "all live boxes": no run of B2 and B3 used query (one passed an empty string), so the runs say nothing about that wording.
- What the second script is: in the five runs read, script 1 calls the tool with a large limit and logs the shape (total, shown, cut, the statuses, a sample of three entries) and script 2 filters in JavaScript (status, created, topics). The brief names the result shape and the runs still look at it once. One Haiku run (ZB2h2) first read the tool description with describeTool and called the tool three times.
- Not covered: n=5, one family of questions, no control in this wave, the main agent, a question that needs the default limit.
