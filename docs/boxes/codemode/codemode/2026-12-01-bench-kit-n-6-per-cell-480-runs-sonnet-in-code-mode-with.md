---
kind: entry
status: open
title: 'Bench kit, n=6 per cell (480 runs): Sonnet in Code Mode with symbols costs the same as legacy native-only (138K against 145K) and is as accurate as the best arm; Haiku in legacy native-only is the cheapest arm (186K against 281K in Code Mode) and 2.5 times faster; the first full run (n=3) holds'
created: 2026-12-01
entry_kind: fact
log:
- '2026-12-01 open created codescout:anonymous'
status_since: 2026-12-01
---

Tenth entry of the series: the same bench as entry bench-kit-first-full-run (same checkout d4f5b6809, same 10 tasks, same prompts), with the runs 4 to 6 added to every cell, so n=6 per cell and 480 runs. Truth recomputed at the end of the first half: unchanged. The legacy runs 4 to 6 ran first, alone (4 min 34 s), then the Code Mode runs in waves of 16. Manual permission mode.

**Pooled over the ten tasks (n=60 per row).**

| arm | model | right (strict/lenient) | requests | input K | output tokens | wall s | tool uses | tool errors kept |
|---|---|---|---|---|---|---|---|---|
| L1 (legacy, native only) | Haiku | 54/55 | 4.1 | 186 | 25 | 14 | 3.2 | 1 |
| L2 (legacy, codescout) | Haiku | 58/58 | 4.3 | 262 | 23 | 19 | 6.4 | 1 |
| d (Code Mode, symbols) | Haiku | 54/57 | 6.1 | 281 | 3266 | 35 | 24.7 | 25 |
| g (Code Mode, no symbols) | Haiku | 48/53 | 5.1 | 227 | 3641 | 30 | 13.3 | 20 |
| L1 | Sonnet | 48/54 | 3.4 | 145 | 62 | 10 | 2.4 | 0 |
| L2 | Sonnet | 54/56 | 3.2 | 177 | 67 | 11 | 2.6 | 0 |
| d | Sonnet | 54/56 | 3.5 | 138 | 767 | 15 | 7.5 | 14 |
| g | Sonnet | 49/51 | 3.7 | 150 | 972 | 14 | 7.0 | 14 |

(The errors are the samples kept, at most 6 per run; the n=3 half had 38.) The pooled input K of the first half (n=3) were L1 189 and 135, L2 268 and 171, d 275 and 133, g 234 and 148 (Haiku, Sonnet).

**Cheapest arm per task and model (20 cells, by mean input).** Legacy L1 9, Code Mode d 5, g 4, legacy L2 2 (first half: 6, 5, 5, 4). L1 wins E2 with both models (Haiku 350K against d 1026K), the three trap tasks with Haiku, S2 and S3 with Haiku (S2 86K), B1 with Haiku and T2 with Sonnet; d wins B2 with both models (102K and 153K), E1 with both (112K Sonnet, 245K Haiku) and S1 with Sonnet (74K); g wins B1, S3, T1 and T3 with Sonnet (130K, 74K, 122K, 115K); L2 wins S1 with Haiku and S2 with Sonnet.

**Reading.**
- Sonnet: d (138K) and L1 (145K) are level; L2 costs 28% more than d. d and L2 are the most accurate in strict terms (54 of 60 each), L1 the least (48), g 49. Code Mode takes 50% more time (15 s against 10 s) and writes 12 times the output tokens (767 against 62).
- Haiku: L1 is cheapest and fastest; Code Mode with symbols costs 51% more input and 2.5 times the seconds, and its 25 kept errors are the most. L2 is the most accurate (58 of 60 strict), d 54, L1 54, g 48.
- The Code Mode edge shows on the batch task B2 (many independent small lookups: d 102K Sonnet and 153K Haiku against 140K to 255K) and not on B1, whose truth counts 13 where a grep counts 14 (see the entry of the first run).
- A task that asks for counts or a name that does not exist (E2, T1, T2) costs Haiku more in Code Mode than in legacy native-only on every run set; for Sonnet the gap is small.

Limits: the same as the first run (one repository, ten tasks I wrote, two harnesses with different prefixes, truth of B1 open to dispute, no cost in dollars). The 480 runs are the sensors of the kit, kept in the scratchpad (sensors.jsonl, 468 KB, not durable); the summary and the tasks are attached.
