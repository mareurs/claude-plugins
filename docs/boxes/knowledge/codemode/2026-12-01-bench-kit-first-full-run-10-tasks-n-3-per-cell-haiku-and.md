---
kind: entry
status: open
title: 'Bench kit, first full run (10 tasks, n=3 per cell, Haiku and Sonnet, 240 runs): Sonnet in Code Mode with symbols costs the same as legacy native-only and is the most accurate arm (29 of 30); Haiku in Code Mode costs 45% more than legacy native-only, writes 100 times more output and takes 2.5 times longer'
created: 2026-12-01
entry_kind: fact
log:
- '2026-12-01 open created codescout:anonymous'
status_since: 2026-12-01
---

Ninth entry of the series and the first run of the bench kit (entry a-benchmark-kit-in-the-box). Repository codescout at d4f5b6809 (the truth was recomputed at the end, at b342822a3: no task changed). Ten tasks (S1 to S3 small, E1 and E2 complex, T1 to T3 traps, B1 and B2 batch), four arms, two models, n=3 per cell: 240 runs, all started by the kit, analysed by `bench.py analyze --scan`. The legacy arms ran first, alone, then the Code Mode arms, so the timings do not share the machine. Manual permission mode (auto mode refuses the Agent calls).

**Arms.** d: Code Mode, default tools (symbols with depth 0). g: Code Mode, no symbols tools. L2: legacy, native calls to the codescout MCP server. L1: legacy, native tools only (Bash, Read). Legacy runs are `claude -p` in the main profile (first request about 42K tokens); Code Mode runs are subagents of this session (first request about 35K).

**Pooled over the ten tasks (n=30 per row).**

| arm | model | right (strict/lenient) | requests | input K | output tokens | wall s | seconds in tools | tool errors |
|---|---|---|---|---|---|---|---|---|
| L1 | Haiku | 28/29 | 4.2 | 189 | 26 | 14 | 1 | 0 |
| L2 | Haiku | 30/30 | 4.3 | 268 | 24 | 19 | 4 | 0 |
| d | Haiku | 28/29 | 6.0 | 275 | 3101 | 36 | 15 | 15 |
| g | Haiku | 25/27 | 5.2 | 234 | 3706 | 33 | 10 | 14 |
| L1 | Sonnet | 25/28 | 3.2 | 135 | 67 | 10 | 1 | 0 |
| L2 | Sonnet | 26/27 | 3.1 | 171 | 70 | 11 | 2 | 0 |
| d | Sonnet | 29/29 | 3.4 | 133 | 740 | 14 | 4 | 4 |
| g | Sonnet | 22/24 | 3.6 | 148 | 920 | 14 | 2 | 5 |

Strict: the answer lines equal the truth. Lenient: every truth line present and every extra line is prose. A wrong number is a miss in both.

**Per category (input K, mean).** Small: Sonnet 102 (d), 106 (g), 106 (L2), 116 (L1); Haiku 109 (L1), 117 (d), 141 (L2), 145 (g). Complex: Sonnet 148 (L1), 193 (d), 246 (g), 300 (L2); Haiku 293 (L1), 412 (g), 623 (d), 627 (L2). Trap: Sonnet 114 (d), 115 (g), 134 (L1), 149 (L2); Haiku 159 (L2), 168 (L1), 186 (g), 236 (d). Batch: Sonnet 146 (d), 154 (L1), 162 (g), 171 (L2); Haiku 224 (d), 238 (L1), 261 (L2), 264 (g).

**Reading.**
- Sonnet: Code Mode with symbols (133K) and legacy native-only (135K) cost the same, and it is the most accurate arm (29 of 30 right; g 22, L1 25, L2 26). The misses of the other Sonnet arms are span definitions (T3 and E2 counted the doc comment in 3 runs) and the count of src/lsp/client.rs (B1, see the limits); symbols gives the range, a text tool leaves the definition to the agent. Code Mode needs 40% more seconds (14 against 10).
- Haiku: legacy native-only is the cheapest (189K), Code Mode with symbols 45% dearer (275K), 2.5 times slower (36 s against 14 s), and it logged 15 tool errors (their cause was not examined) against none in legacy. Haiku in legacy L2 was right 30 of 30.
- Output tokens: a Code Mode run writes 740 (Sonnet) to 3,100 (Haiku) tokens, 10 to 130 times the legacy run, because the model writes scripts. The cost share of those tokens depends on the cache price of the input and was not computed; they are most of the wall time.
- Where Code Mode wins the cell: the batch tasks (B1 Sonnet g 88K and B2 d 89K to 122K against 137K to 230K), where one script replaces many calls; and S1 and S3 with Sonnet. Where it loses: E2 and T1 and T2 with Haiku (the counts and the search that a grep answers at once).
- Cheapest arm per task and model, by input: legacy L1 wins 6 of 20 cells, d 5, g 5, L2 4.

**The tool errors of Code Mode (38 in 20 of the 120 runs; `bench.py errors`).** 19 of the samples kept are a guessed parameter name that the harness refuses before sending: tree.depth (9; the parameter is max_depth), grep.max_results (4; limit), workspace.workspace (4), read_file.file_path (2; path); 13 runs met one (Haiku 10, Sonnet 3). The rest are script slips: a JSON parse of a cut text, an unawaited call, an undefined index. Filed as a friction (codescout tools refuse guessed parameter names).

Limits: n=3 per cell; one repository and file set; ten tasks I wrote; two harnesses (the prefix and the profile differ, see entry 8); B1 truth counts 13 for src/lsp/client.rs (a function inside a string of a test module is not a function) and every arm that counted with grep said 14; it is 8 of the 17 runs that fail the lenient score: a trap of the repository, not of a tool. The summary and the tasks are attached.
