---
kind: entry
status: open
title: 'Three arms in one hour (legacy, structuredContent, JSON text): csc 1008K tokens, csb 1277K, csa 1320K; csb moved 20% against its first run, so JSON text over structuredContent is not shown, n=3'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:f86f7e50-b848-4a75-b974-11862c9f400e'
status_since: 2026-11-30
---

**What:** the three arms on the four tasks in one hour: csa (legacy), csb (CODESCOUT_STRUCTURED=1, structuredContent) and csc (CODESCOUT_STRUCTURED=json, JSON text), Haiku 5.5, n=3 per cell, same prompts with the server named, same counting. The csc and csa runs are those of the two facts before this one; csb ran last. All 36 answers were right.

| task | scripts csa / csb / csc | input tokens csa / csb / csc (mean per run) | script errors csa / csb / csc |
|---|---|---|---|
| C | 9.3 / 17.3 / 13.7 | 274K / 541K / 332K | 0 / 1 / 1 |
| H | 14.7 / 10.3 / 12.0 | 423K / 272K / 315K | 1 / 0 / 1 |
| I | 3.3 / 2.7 / 2.7 | 108K / 93K / 93K | 0 / 0 / 0 |
| K | 17.3 / 13.3 / 10.0 | 515K / 371K / 268K | 0 / 0 / 0 |
| all four | 11.2 / 10.9 / 9.6 | 1320K / 1277K / 1008K | 1 / 1 / 2 |

Per run: csb C 9, 35, 8; H 11, 10, 10; I 2, 2, 4; K 14, 13, 13.

**Reading:** in this hour the order is csc, then csb, then csa (1008K, 1277K, 1320K input tokens; 9.6, 10.9, 11.2 scripts per run). csb sits close to csa here, where its first measurement (1002K, 9.2 scripts) sat 26% under csa. The change is mostly one C run of csb with 35 scripts (C csb 9, 35, 8; without it C csb would be 8.5 scripts); K csb is 13.3 against 9.7 before. The same arm moved by 20 to 28% between two runs, which is the size of the difference between csc and csb, so this does not show JSON text better than structuredContent. What the three-arm data do show: csc is below csa in both comparisons made (26% and 24% fewer tokens) and csb is below csa in one of two (26%, then 3%).

**Limits:** n=3 per cell; one run of csb moved the total by about 10%; one repository, one model, the hour shared but the arms run in sequence (csc, csa, csb) with warm servers for the later ones. The arm order may matter and is not controlled.

**Next:** a design that cancels noise: more runs per cell (n=6 to 9) in a randomised order of the three arms, mainly on K and H where the gain showed; Sonnet; then decide whether the JSON-text switch is worth keeping beside STRUCTURED=1. Remove csc and the codescout worktree when the test is over.
