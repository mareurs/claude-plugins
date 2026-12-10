---
kind: entry
status: open
title: 'The box tool with its brief added by agent.spawn: 30 of 30 runs use it on B1 to B3, 0 of 10 on B4, 39 of 40 right; agent.spawn holds; the default that hides closed entries cost the one wrong answer and most second scripts'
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

**What:** The shipped box tool of codescout-companion (HEAD 28ea7d68) with its BOX_BRIEF added by the agent.spawn hook to a neutral prompt: 30 of 30 runs on B1 to B3 used the tool, 0 of 10 on B4 (grep answered it), 39 of 40 answers equal the truth, and agent.spawn holds as the carrier.

**Checked by:** 40 subagent runs in the Code Mode profile after /reload-plugins and /mcp (session claude-plugins-b9, 2026-11-30 11:24 to 11:27): B1 to B4 of docs/superpowers/specs/2026-11-30-box-tool-for-code-mode-design.md, neutral prompt (the question and "Reply with the number only", no tool named, no brief typed), Haiku 5.5 and Sonnet 5.5, n=5 per cell, random order, one task per run, descriptions QB<n><h|s><i>. Transcripts under subagents/ of session 4aeeff76-6307-4a32-9bea-c0cf4ee12151. Requests are the distinct assistant messages with non-zero usage; input tokens are the sum of the three input fields of those messages. Truth of the day, computed from the entry files at the start and at the end (unchanged): B1 2, B2 4, B3 5, B4 3.

**Why it matters:** it decides the carrier question of the spec (design decision 1) and shows the one defect of the tool that still costs correctness and a request.

**Step 1.** (a) tools.list() names mcp__codescout-companion__box. (b) The first user message of every one of the 40 runs holds the BOX_BRIEF block once, last, after the task (362 characters, bracket form tools['mcp__codescout-companion__box']).

**Per cell** (mean requests, mean input tokens in K, tool used, correct).

| task | Haiku | Sonnet |
|---|---|---|
| B1 | 3.2 req, 128K, 5/5, 5/5 | 3.0 req, 118K, 5/5, 5/5 |
| B2 | 3.4 req, 143K, 5/5, 4/5 | 3.2 req, 128K, 5/5, 5/5 |
| B3 | 2.8 req, 112K, 5/5, 5/5 | 3.2 req, 128K, 5/5, 5/5 |
| B4 | 2.0 req, 76K, 0/5, 5/5 | 2.0 req, 76K, 0/5, 5/5 |

**Against the columns of the spec** (input tokens, K; the controls are earlier waves, there is no control in this wave because the hook adds the brief to every spawn while the tool is registered).

| cell | control (spec) | control (same-day wave cbc) | call shape in the prompt (spec) | this wave |
|---|---|---|---|---|
| Haiku B1 | 181 | 166 | 113 | 128 |
| Haiku B2 | 243 | 223 | 79 | 143 |
| Haiku B3 | 247 | 229 | 77 | 112 |
| Haiku B4 | 86 | 103 | 87 | 76 |
| Sonnet B1 | 86 | 162 | 86 | 118 |
| Sonnet B2 | 177 | 309 | 77 | 128 |
| Sonnet B3 | 150 | 195 | 77 | 128 |
| Sonnet B4 | 77 | 75 | 77 | 76 |

- Adoption: B1 to B3 30 of 30 (15 Haiku, 15 Sonnet), B4 0 of 10, the spec's yardsticks are met. Correct: 39 of 40.
- Against the control of the same day the cost is 23 to 51% lower for Haiku and 27 to 59% lower for Sonnet on B1 to B3; against the spec's own control column Sonnet B1 is dearer (118 against 86), because that control was a 2.2-request cell. B4 costs the same as control, with no misuse.
- The typed text of the spec's shape arm stays lower (77K on B2 and B3): here 21 of the 30 runs on B1 to B3 took 3 requests (two scripts), 3 took 2, 5 took 4 and 1 took 5. Each request is about 34K.
- The second script is mostly a check. In the runs read (QB1s2, QB2h2, QB3h4) the first call returned total, shown and hidden; the next script fetched the whole box to see the statuses, or the topic list again. The default lists live entries only and prints hidden (55 in bugs, 1 in knowledge/codemode), and a run that reads that number goes and looks.
- The one wrong answer is QB2h2 (Haiku, B2): it answered 3, the truth is 4. The fourth entry is closed (status done), the default hid it and printed hidden 1, and the run did not follow it up. The 9 other B2 runs asked again with status all or listed the box without a status. This is the failure the spec measured (13 of 30) and the fix it measured (default every entry, status in each record: 20 of 20 correct, 30 to 50% under control). The shipped tool still has the old default.

**Explore and Plan.** One run each (Haiku, the B1 question, descriptions QXexplore and QXplan): both subagent types have the REPL tool in Code Mode, received the brief (it goes to every agent type), called the tool from a script and answered 2. Their first request is 21K input tokens against 34K for a general-purpose agent, so the brief reaches agents that can use it. n=1 each, not a series.

**Decision.** agent.spawn holds. The brief is useful only where the tool exists, and the tool exists only where the mod is loaded and Code Mode is on, which is exactly where the hook adds it (registered and not resumed). A line in the SubagentStart pointer (3336 B today, cap 5000 B) would fit, but it would name a tool in profiles that do not have it. The carrier costs about 362 characters per spawn, about 130 tokens, against 34K per request. Not covered: the main agent gets no brief (the tool description is its only channel; not measured), a tool unnamed with no hook, n above 5.

**Change the result calls for (through the implementer of the tool, not done here):** default status to every entry with the status field in each record (or drop the hidden count and say what the default hides in the same line), the measured fix of the spec; it should remove the second script of the runs that check hidden and the wrong answer on B2.
