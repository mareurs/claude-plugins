---
kind: entry
status: open
title: 'JSON text as the tool''s format (CODESCOUT_STRUCTURED=json): on the same four tasks Haiku used as few input tokens as with structuredContent, 26% below legacy, n=3'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:f86f7e50-b848-4a75-b974-11862c9f400e'
status_since: 2026-11-30
---

**What:** the Haiku measurement of the two earlier facts repeated on a third server, csc: the same codescout build with the new switch `CODESCOUT_STRUCTURED=json` (the tool's JSON as compact text in the first content block, no structuredContent; codescout branch feat/json-text-format, commit 297867ce2). Haiku 5.5, n=3 per cell, tasks C, H, I, K, a prompt that names the server (tools.mcp__csc__*). All 12 answers were right (C readViaShell 24 and sweepAlive 25; H the same plus counts 1; I register.ts; K fmtCall 6 8).

| task | scripts csa / csb / csc | input tokens csa / csb / csc (mean per run) | script errors csa / csb / csc |
|---|---|---|---|
| C | 12.0 / 11.0 / 13.7 | 319K / 279K / 332K | 0 / 1 / 1 |
| H | 14.3 / 10.7 / 12.0 | 389K / 312K / 315K | 0 / 2 / 1 |
| I | 7.0 / 5.3 / 2.7 | 181K / 158K / 93K | 2 / 0 / 0 |
| K | 17.0 / 9.7 / 10.0 | 461K / 253K / 268K | 0 / 1 / 0 |
| all four | 12.6 / 9.2 / 9.6 | 1350K / 1002K / 1008K | 2 / 4 / 2 |

Per run, csc scripts: C 11, 13, 17; H 6, 14, 16; I 4, 2, 2; K 10, 8, 12. Tokens and scripts are counted as in the earlier facts (tok.py and subs2.py of the 4aeeff76 scratchpad).

**Reading:** the JSON-text arm lands where the structured arm did on the pooled figures (1008K against 1002K input tokens, 9.6 against 9.2 scripts per run, 26% fewer tokens than legacy), with fewer script errors. By cell it differs: I is the cheapest of the three (2.7 scripts, 93K; two of three runs needed 2 scripts), K is close to csb (10.0 against 9.7), C is worse than csb (13.7 against 11.0) and H sits between (12.0 against 10.7 and 14.3). JSON.parse appeared in 2 of the 12 runs, so scripts mostly used the result as it came.

**Limits:** n=3 per cell, one repository, one model; the spread inside a cell is large (H csc 6, 14, 16; C csc 11, 13, 17), so only the pooled figure and I are readable. csc ran in a different hour from csa and csb, and csa was not rerun beside it. A run's first call carries the server's guide notes once per ledger, so an arm can receive it unevenly; nothing here controls that. Symbols on this file returns the overflow envelope (output_id, summary prose) in every arm, so the format switch cannot change that shape. Cause not shown: these figures do not say why the pooled drop appears in both the structured and the JSON-text arm.

**Next:** rerun csa beside csc in one hour to remove the hour effect; Sonnet on the same cells; remove csc when the test is over (CLAUDE_CONFIG_DIR=~/.claude-codemode claude mcp remove csc -s local) and the worktree .worktrees/json-text-format-20261130 in the codescout checkout.
