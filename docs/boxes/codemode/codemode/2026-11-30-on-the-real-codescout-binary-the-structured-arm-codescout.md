---
kind: entry
status: open
title: On the real codescout binary, the structured arm (CODESCOUT_STRUCTURED=1) used 26% fewer input tokens and 27% fewer scripts than the legacy arm on four tasks, Haiku, n=3
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: '24 Haiku subagents in this Code Mode session, 2026-11-30: one binary (codescout 572555dbe, branch feat/structured-tool-content) as two MCP servers, csa (legacy) and csb (CODESCOUT_STRUCTURED=1); tasks C, H, I, K x 3 runs'
status_since: 2026-11-30
topics:
- code-mode
- repl
- codescout
- structured-content
- measurement
---

**What:** <one line>

**Checked by:** <the read, the run or the version that backs it; for a question, the check that would settle it>

**Why it matters:** <one line>

**What:** same binary, two MCP entries in the codemode profile (local scope, removed after the test), the same four tasks of the earlier facts (C symbols, H symbols plus a second lookup, I two greps, K symbols plus references), Haiku 5.5, n=3 per cell, a prompt that names the server (tools.mcp__csa__* or tools.mcp__csb__*). All 24 answers were right.

| task | scripts csa / csb | input tokens csa / csb (mean per run) | script errors csa / csb |
|---|---|---|---|
| C | 12.0 / 11.0 | 319K / 279K | 0 / 1 |
| H | 14.3 / 10.7 | 389K / 312K | 0 / 2 |
| I | 7.0 / 5.3 | 181K / 158K | 2 / 0 |
| K | 17.0 / 9.7 | 461K / 253K | 0 / 1 |
| all four | 12.6 / 9.2 (-27%) | 1350K / 1002K (-26%) | 2 / 4 |

Input tokens are the sum of input, cache-creation and cache-read tokens over the distinct model messages of the subagent transcript (a subagent starts near 40K tokens of context, so the floor is high). The csb scripts called JSON.parse in 1.3 to 1.7 scripts per run against 0 to 0.7 for csa; the probing of shapes (typeof, Object.keys) was about the same (3 to 4 for C and H). K fell most (17.0 to 9.7 scripts, 36 to 32 nested calls, 31 to 13 KB seen by the model).

**Against the branch's own experiment** (claude-plugins fact of the same day; docs/research/2026-11-30-structured-mcp-code-mode.md in the codescout branch: a synthetic project, Haiku, Code Mode composition +26.1% input tokens, 7 script errors): the sign is the opposite here. A reading that fits both: with the real tools the prose forms of symbols, tree and references are the costly ones to parse, and structured removes that parse; in the synthetic project the probe tools returned shapes the scripts handled as strings. Not shown: that either reading is the cause.

**Limits:** n=3 per cell, one repository, one model; the spread inside a cell is large (K csa 12, 20, 19; C csb 21, 6, 6), so a difference under about 30% in one cell is within noise, and only the pooled drop and K are clear; run_command in csb returns a JSON string instead of an object (probe of the same day), which cost parse steps but not enough to reverse the result. The model tokens of the main session are not counted.

**Next:** Sonnet on the same cells; a cell for the profile-config variant (JSON text instead of structuredContent) when the server has the setting; remove csa and csb from ~/.claude-codemode (claude mcp remove csa -s local; claude mcp remove csb -s local) when the test is over.
