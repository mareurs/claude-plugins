---
kind: entry
status: open
title: 'The real depth 0 default of symbols (3819098d0): 26 to 65% cheaper than the shipped default on tasks C, H and K, same as the simulation, 30 of 30 right in content (n=5 per model and task, warm language server)'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:f86f7e50-b848-4a75-b974-11862c9f400e'
status_since: 2026-11-30
---

Fifth entry of the symbols series: the same tasks on the real change. The codescout build with commit 3819098d0 (branch experiments, not pushed) lists the top-level symbols of a single file with uses by default, and depth 1 adds the children. The server was restarted onto it (a probe with depth null, which the rewrite hook of the earlier entry does not touch, returned the top-level list: 45 symbols, uses on all, no "showing 32 of 45"); the rewrite hook was removed from the cbox mod in the same turn (it would have set the same depth 0). The prompt is the plain one (names the tool, no hint). 30 runs, tasks C, H and K, two models, n=5, one wave, language server warm (the loop read 45 of 45 uses in 1.2 to 1.5 s before the wave); no transcript holds "showing 32 of 45" or "uses counted for".

**Per cell (mean requests, mean input tokens).**

| task | model | real default | simulated by the hook (entry 4) | shipped before (uses on, depth 1) |
|---|---|---|---|---|
| C | Haiku | 3.0, 124K | 3.2, 134K | 233K |
| C | Sonnet | 2.0, 76K | 2.2, 87K | 219K |
| H | Haiku | 3.6, 153K | 4.6, 199K | 374K |
| H | Sonnet | 4.4, 187K | 3.2, 130K | 253K |
| K | Haiku | 6.2, 289K | 4.6, 205K | 406K |
| K | Sonnet | 4.0, 169K | 4.0, 171K | 291K |

Answers equal the truth in content in 30 of 30 runs; one Sonnet run on C added a sentence after the three lines, against "nothing else".

**Reading.**
- The real change gives what the simulation gave: 29 to 65% under the shipped default (C 47% Haiku and 65% Sonnet, H 59% and 26%, K 29% and 42%). Pooling the real and the simulated waves (n=10 per cell): Haiku C 129K, H 176K, K 247K; Sonnet C 82K, H 159K, K 170K.
- The two cells that differ most from the simulation (H Sonnet 187K against 130K, K Haiku 289K against 205K) each hold one run with 8 and 13 requests; at n=5 a single long run moves the mean by 30 to 40%.
- The first call after the restart carried the notes that a restarted server adds to its first result (about 5,000 characters of project status and memory topics, read once per restart).

Limits: n=5; one file of 45 top-level symbols (193 in all), small enough for the use count to finish in about 1.2 s; the language server warm; the cold case (the first calls after a restart return uses=?) and the large files (agent/mod.rs, types.rs, server.rs, where the count is still partial in 2 s) are not measured. Transcripts: descriptions "symg <C|H|K> <h|s><i>".
