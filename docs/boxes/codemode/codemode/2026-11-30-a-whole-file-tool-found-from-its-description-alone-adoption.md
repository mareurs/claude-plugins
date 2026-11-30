---
kind: entry
status: open
title: 'A whole-file tool found from its description alone: adoption 15 of 18 runs, Haiku cost between base and forced'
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

With the sharper description and a prompt that only names the server (no tool name, no guidance), adoption was 6 of 9 for Haiku and 9 of 9 for Sonnet, and Haiku's cost fell about half of the way to the forced arm.

**Setup.** Same tool, tasks H, K, L, n=3 per cell. The prompt said: use servers "csa" (tools.mcp__csa__*) and "cslab" (tools.mcp__cslab__*) from REPL scripts. It named no tool and gave no instruction. The description begins "Use this instead of symbols plus one references call per symbol". Naming the server is a hint: an agent that is told nothing about cslab may not look.

**Adoption (runs that called file_overview).** Haiku: H 3/3, K 2/3, L 1/3. Sonnet: H 3/3, K 3/3, L 3/3.

**Haiku, mean per run (base → forced prompt → server named only).**

| task | scripts | input tokens |
|---|---|---|
| H | 16.7 → 5.0 → 7.3 | 497K → 138K → 234K |
| K | 16.0 → 2.7 → 7.3 | 458K → 94K → 230K |
| L | 15.7 → 2.7 → 10.0 | 452K → 93K → 300K |

**Sonnet, mean per run (server named only).** H 15.3 scripts, 403K; K 6.7 scripts, 185K; L 8.7 scripts, 235K. No Sonnet base or forced cell exists for the same tasks in this series, so no saving is claimed. Sonnet H called the tool in 3 of 3 runs and still used 15 scripts, because it re-checked each count with grep (the same re-count as Haiku in the forced arm).

**Correctness.** All 18 answers equal the truth of the base runs (H: readViaShell 24 1, sweepAlive 25 1; K: fmtCall 6 8; L: fmtCall 8, gate 6, blockReadsOff 4). No errors.

**Reading.** The description alone moves adoption from 2 of 9 to 15 of 18, when the agent knows the server exists. The forced prompt is still better on cost for Haiku, so a sentence in the system prompt that says what the tool replaces buys the rest. Not tested: an agent that is not told about the server (does `tools.list()` alone find it), one repository, n=3.
