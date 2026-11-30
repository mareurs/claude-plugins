---
kind: entry
status: open
title: 'A mod tool the prompt does not name is found in 2 of 18 runs: the description alone does not surface it'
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

A mod tool that the prompt does not point to was found in 2 of 18 runs, so the description alone does not make an agent look at a server it was not told about.

**Setup.** Same tool and tasks H, K, L, n=3, Haiku and Sonnet. The prompt said only: use the code tools available from REPL scripts (see tools.list()), use the MCP servers whose names start with "cs", and read tool descriptions before you choose. Four servers matched (codescout, csa, csb, cslab). No tool and no server was named.

**Adoption.** file_overview was called in 2 of 18 runs: Haiku H 1/3 and K 1/3, nothing else.

**Cost, mean per run.**

| model, task | scripts | input tokens |
|---|---|---|
| Haiku H | 14.0 | 363K |
| Haiku K | 9.3 | 267K |
| Haiku L | 22.7 | 601K |
| Sonnet H | 13.0 | 324K |
| Sonnet K | 22.3 | 569K |
| Sonnet L | 21.7 | 572K |

The Haiku base cells (16.7, 16.0, 15.7 scripts) are the only same-task comparison; L is above base. The prompt also differs from the base prompt, so the comparison is loose.

**Correctness.** 16 of 18 answers equal the truth. Two Sonnet runs were wrong: H r1 answered sweepAlive 25 2 (truth 25 1) and K r1 answered blockReadsOff 17 4 (truth fmtCall 6 8).

**Reading.** Three arms on the same tool: named in the prompt (adopted 9 of 9, scripts about 3 to 5), server named only (15 of 18), nothing named (2 of 18). The agent needs a pointer outside the tool description: a sentence in the system prompt or start hint that says which server holds the whole-file tool, or the tool inside the server the agent already uses (a symbols argument). Not tested: a start hint carrying that sentence; one repository; n=3.
