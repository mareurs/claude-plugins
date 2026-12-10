---
kind: entry
status: open
title: A one-sentence start hint carried by a mod takes the whole-file tool to 18 of 18 runs
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: measurement 2026-11-30
status_since: 2026-11-30
topics:
- codemode
- tools
---

**What:** <one line>

**Checked by:** <the read, the run or the version that backs it; for a question, the check that would settle it>

**Why it matters:** <one line>

A start hint that a mod adds to every subagent prompt took adoption of the whole-file tool to 18 of 18 runs and cut scripts to 3 to 7 per run on both models.

**Setup.** Same tool, tasks H, K, L, n=3, Haiku and Sonnet, with the neutral prompt of the previous arm (no server or tool named). The mod added one sentence to each subagent prompt through an `agent.spawn` hook: "Start hint: for a question about all the symbols of one file, tools.mcp__cslab__file_overview replaces symbols plus one references call per symbol; it returns a JSON string with each symbol's kind, span and exact uses." The spawned prompt carried the sentence (checked in the transcript).

**Mean per run (scripts, input tokens).**

| task | Haiku | Sonnet |
|---|---|---|
| H | 6.7, 195K | 4.0, 121K |
| K | 6.0, 169K | 5.3, 152K |
| L | 6.7, 195K | 3.3, 107K |

**Four arms on the same tool (adoption of 18 runs; Haiku scripts H, K, L).** Nothing named: 2 of 18; 14.0, 9.3, 22.7. Server named: 15 of 18; 7.3, 7.3, 10.0. Hint through the mod: 18 of 18; 6.7, 6.0, 6.7. Tool named with the instruction in the prompt (Haiku only): 9 of 9; 5.0, 2.7, 2.7.

**Correctness.** All 18 final answers equal the truth (one Haiku K run wrote a wrong figure, then corrected it in the same answer). The hint did not say "do not recount", and the Haiku runs recounted less than in the forced arm.

**Reading.** One sentence in the agent's brief, carried by the harness, is enough: the same tool goes from 2 of 18 to 18 of 18. This is the channel the companion plugin's SubagentStart pointer already uses, so a line about the whole-file tool can ride there once the tool exists in codescout. Not tested: the main agent (the hint reached subagents only), the same hint for a tool that is not whole-file, one repository, n=3.
