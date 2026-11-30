---
kind: entry
status: open
title: 'Randomised, n=9 per cell on H and K: the three arms are not separated (csa 437K, csb 391K, csc 392K tokens); the 24 to 26% gains of the n=3 facts are not reproduced'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:f86f7e50-b848-4a75-b974-11862c9f400e'
status_since: 2026-11-30
---

**What:** the three arms on the two tasks where a gain had shown, H and K, with 6 new runs per cell (36 runs: 3 waves of 12, each wave holding 2 runs of every task and arm, launched in a random order, in one hour), added to the 3 earlier runs per cell of the same hour (n=9 per cell, 54 runs). Haiku 5.5, same prompts and counting as the facts of the same day; arms csa (legacy), csb (CODESCOUT_STRUCTURED=1) and csc (CODESCOUT_STRUCTURED=json). All 54 answers were right (one csc K run added a stray "8" to the line: "fmtCall 6 8 8").

| task | scripts csa / csb / csc (mean, n=9) | input tokens csa / csb / csc (mean) | scripts sd csa / csb / csc | script errors csa / csb / csc |
|---|---|---|---|---|
| H | 14.1 / 13.4 / 16.0 | 402K / 359K / 441K | 3.6 / 4.7 / 7.3 | 1 / 4 / 2 |
| K | 16.8 / 14.7 / 12.4 | 472K / 423K / 343K | 5.0 / 5.0 / 2.6 | 0 / 3 / 1 |
| H and K pooled (n=18) | 15.4 / 14.1 / 14.2 | 437K / 391K / 392K | | 1 / 7 / 3 |

The new 6 runs alone: H scripts csa 13.8, csb 15.0, csc 18.0 (tokens 391K, 403K, 504K); K scripts csa 16.5, csb 15.3, csc 13.7 (tokens 451K, 449K, 381K).

**Reading:** with randomised order and n=9, the two non-legacy arms sit about 9 to 10% under csa on H and K pooled (tokens 391K and 392K against 437K), and are equal to each other (14.1 and 14.2 scripts). The 24 to 26% drops of the three-run facts of the same day were not reproduced: the new runs alone put csc H above csa (18.0 against 13.8 scripts). The standard deviation of one cell (2.6 to 7.3 scripts, 69K to 198K tokens) is as large as the gap between arms, so the three arms are not separated at this n. Script errors went the other way: 7 for csb and 3 for csc against 1 for csa.

**What it means:** JSON text over structuredContent is not shown to be better, nor worse, on these tasks; both have a small, uncertain edge in tokens over legacy and more script errors. This fact corrects the reading of the three facts before it (the same day), whose 24 to 26% gains came from n=3 cells in a fixed order.

**Limits:** two tasks, one repository, one model; the C and I tasks were not repeated; the hour was shared but csa, csb and csc ran at the same time inside a wave, so servers shared the machine; the main session's tokens are not counted.

**Next:** decide on cost, not on this gap: if STRUCTURED=json costs a switch to maintain and brings nothing over STRUCTURED=1, drop it (branch feat/json-text-format in the codescout checkout, commit 297867ce2); a larger effect must come from another change (a whole-file tool, as in the facts of fcaa828d, cut scripts from 16 to 3 to 5). Remove csc and the worktree when the test is over.
