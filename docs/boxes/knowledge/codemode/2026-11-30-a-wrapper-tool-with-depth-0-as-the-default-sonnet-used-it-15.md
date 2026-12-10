---
kind: entry
status: open
title: 'A wrapper tool with depth 0 as the default: Sonnet used it 15 of 15 and cost 12 to 64% less than the original; Haiku went back to the original tool in 11 of 15 runs (n=5 per model and task, warm language server)'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:f86f7e50-b848-4a75-b974-11862c9f400e'
status_since: 2026-11-30
---

Third entry of the symbols series (after 2026-11-30-symbols-with-uses-default-on-the-task-that-asks-for and 2026-11-30-a-hint-to-call-symbols-with-depth-0-cut-the-cost-of-symbol). The change of default that the depth hint stands for was simulated by a tool of the cbox mod, mcp__cbox__symbols, that passes every call to codescout's symbols and sets depth 0 on a single-file overview when the caller gives none; the prompt names it ("tools.mcp__cbox__symbols for symbols; tools.mcp__codescout__grep, references, tree, read_file, run_command for the rest") and carries no hint. 30 runs, tasks C, H and K, two models, n=5, one wave, with the language server warm (the loop of the main session read 45 of 45 uses before the wave; no transcript holds a "uses counted for" note, so no run met a cold count).

**Which tool the runs called.** Haiku called the original tools.mcp__codescout__symbols in 11 of 15 runs although the prompt named the wrapper (C 4 of 5, H 2 of 5, K 2 of 5); Sonnet called only the wrapper in 15 of 15. A second tool for the same job beside the original is not a replacement: a model that already knows the original goes back to it.

**Per cell (mean requests, mean input tokens, correct).**

| task | model | wrapper only | original used |
|---|---|---|---|
| C | Haiku | 3.0, 127K, 1 of 1 | 8.3, 400K, 4 of 4 |
| C | Sonnet | 3.0, 120K, 5 of 5 | no runs |
| H | Haiku | 4.3, 185K, 3 of 3 | 9.0, 465K, 2 of 2 |
| H | Sonnet | 3.8, 157K, 5 of 5 | no runs |
| K | Haiku | 6.3, 292K, 3 of 3 | 8.0, 413K, 1 of 2 |
| K | Sonnet | 4.4, 187K, 5 of 5 | no runs |

For comparison, same task and model with the original tool and no hint (earlier entries): C 239K Haiku, 137K Sonnet; H 311K, 216K; K 551K, 519K; with the depth hint typed in the prompt: C 115K, 77K; H 134K, 140K; K 212K, 153K.

**Reading.**
- Sonnet, 15 of 15 on the wrapper, all correct: the default of depth 0 gives most of the saving without a hint: C 12% under no hint, H 27%, K 64%; it is 20 to 60% above the typed hint on C and K (the hint also tells the model to stop reading).
- Haiku: where it used the wrapper (7 runs) the cost is C 127K, H 185K, K 292K, near or above the typed-hint arm; where it went to the original it paid the old cost (400K+). The mean of the 15 Haiku runs, C 346K, H 297K, K 340K, says nothing about the default: it measures which tool Haiku chose.
- The change of default has to be made in codescout's symbols itself to be tested: a wrapper cannot be forced on the model.

Limits: n=5, wave of 30; one file; the wrapper's description differs from the original's by a sentence on depth and uses; one K run answered "guard 13 19" (the whole-word count, the mention in comments included) against the language server's count (fmtCall 6 8). Transcripts: descriptions "symw <C|H|K> <h|s><i>".
