---
kind: entry
status: open
title: 'csa rerun in the hour of csc: JSON text used 24% fewer input tokens and 14% fewer scripts than legacy; the gain is in K and H, C goes the other way, Haiku n=3'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:f86f7e50-b848-4a75-b974-11862c9f400e'
status_since: 2026-11-30
---

**What:** csa (legacy) rerun in the same hour as csc (CODESCOUT_STRUCTURED=json) of the fact filed just before, to remove the hour effect. Same four tasks, Haiku 5.5, n=3 per cell, same prompts with the server named, same counting (tok.py, subs2.py). All 12 csa answers were right.

| task | scripts csa now / csc | input tokens csa now / csc (mean per run) | script errors csa now / csc |
|---|---|---|---|
| C | 9.3 / 13.7 | 274K / 332K | 0 / 1 |
| H | 14.7 / 12.0 | 423K / 315K | 1 / 1 |
| I | 3.3 / 2.7 | 108K / 93K | 0 / 0 |
| K | 17.3 / 10.0 | 515K / 268K | 0 / 0 |
| all four | 11.2 / 9.6 | 1320K / 1008K | 1 / 2 |

Per run, csa now: C 6, 12, 10; H 21, 12, 11; I 2, 4, 4; K 12, 20, 20.

**Reading:** the legacy arm of this hour matches the earlier legacy arm (11.2 scripts and 1320K tokens now, 12.6 and 1350K before), so the hour does not explain the gap. JSON text uses 24% fewer input tokens and 14% fewer scripts than csa now. The gain sits in K (17.3 to 10.0 scripts, 515K to 268K) and H (14.7 to 12.0, 423K to 315K); I is about equal (3.3 and 2.7); C goes the other way (9.3 to 13.7 scripts, 274K to 332K), against the earlier csa figure of 12.0 for C, so the C cell moved more between two csa runs than between csa and csc.

**Limits:** n=3 per cell and one repository; the spread inside a cell is as large as most differences (K csa now 12, 20, 20; H csa now 21, 12, 11), so only the pooled figure and K read clearly. One model; csa and csc ran minutes apart, csa second, with the server processes of csc already warm. The structured arm csb was not rerun in this hour.

**Next:** Sonnet on csa and csc; csb in the same hour, so all three arms share it; remove csc and the codescout worktree when the test is over.
