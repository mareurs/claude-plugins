---
kind: entry
status: open
title: 'Sonnet on the structured arm against the legacy arm: 18% fewer input tokens and 20% fewer scripts, with the gain in K and I and none in H'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: 24 Sonnet subagents in this Code Mode session, 2026-11-30, the same binary, servers csa and csb and tasks C, H, I, K x 3 runs as the Haiku fact of the same day
status_since: 2026-11-30
topics:
- code-mode
- repl
- codescout
- structured-content
- measurement
- sonnet
---

**What:** <one line>

**Checked by:** <the read, the run or the version that backs it; for a question, the check that would settle it>

**Why it matters:** <one line>

**What:** the Haiku measurement repeated with Sonnet 5.5 (same prompts, same two servers, n=3 per cell). All 24 answers were right.

| task | scripts csa / csb | input tokens csa / csb (mean per run) | script errors csa / csb |
|---|---|---|---|
| C | 6.0 / 5.3 | 165K / 153K | 0 / 0 |
| H | 7.3 / 7.3 | 196K / 199K | 0 / 0 |
| I | 6.0 / 4.0 | 164K / 120K | 0 / 0 |
| K | 15.7 / 11.3 | 410K / 293K | 1 / 2 |
| all four | 35.0 / 27.9 (-20%) | 935K / 765K (-18%) | 1 / 2 |

(K csa runs: 15, 12, 20 scripts; K csb 15, 8, 11. The transcript of one csa run was read separately because its first read failed: 20 scripts, 512K tokens, 0 errors, 21 grep and 21 references calls.)

**With the Haiku fact:** structured arm, Haiku: -27% scripts and -26% tokens; Sonnet: -20% and -18%. The direction agrees across both models; the size does not (Sonnet's baseline is lower: 35.0 scripts against 50.4 for Haiku csa). The gain sits in K (symbols plus references: -28% scripts, -29% tokens with Sonnet) and I (two greps: -33%, -27%); H shows none with Sonnet (7.3 and 7.3, 196K and 199K). Script errors stay small in both arms (Sonnet 1 and 2, Haiku 2 and 4).

**Limits:** n=3 per cell and one repository; the spread inside a cell is as large as some of the differences (K csb 8 to 15); I is the clearest because Sonnet needed exactly 6 scripts in each csa run and exactly 4 in each csb run; only one model family and no cross-check of the ordering of the arms (both arms ran in the same hour, csa first). The main session's own tokens are not counted.

**Reading:** on the real tools the structured arm helps both models when a second lookup follows a list tool (K) or when results are small lists (I), and does not harm the composing task H; it differs from the branch's own synthetic experiment (+26% tokens in Code Mode composition). Open: the profile-config variant (JSON text instead of structuredContent) was not run; run_command in the structured arm returns a string (scripts parse it).
