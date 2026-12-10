---
kind: entry
status: open
title: 'Depth 0 as the default of a single-file symbols overview, simulated by a rewrite hook: 36 to 67% cheaper on tasks C, H and K, level with the typed hint, 29 of 30 right (n=5 per model and task, warm language server)'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:f86f7e50-b848-4a75-b974-11862c9f400e'
status_since: 2026-11-30
---

Fourth entry of the symbols series. The change of default is simulated with no second tool: a tool.call hook of the cbox mod rewrites a call to mcp__codescout__symbols that has a path with a file extension, no name and no depth, into the same call with depth 0 (the overview of a single file lists every top-level symbol with uses=N, and no longer prints the children and the "showing 32 of 45" cut). The prompt is the plain one of the uses arm: it names the original tool and carries no hint and no mention of the parameters. The rewrite reached the subagents: no transcript of the 30 holds "showing 32 of 45" (the default overview of the unchanged tool prints it), and none holds "uses counted for" (the language server was warm: the main session read 45 of 45 uses before the wave). 30 runs, tasks C, H and K, two models, n=5, one wave.

**Per cell (mean requests, mean input tokens; correct of 5).**

| task | model | hook default | original, default, uses on | original, uses off | typed depth hint |
|---|---|---|---|---|---|
| C | Haiku | 3.2, 134K, 5 | 233K | 239K | 115K |
| C | Sonnet | 2.2, 87K, 5 | 219K | 137K | 77K |
| H | Haiku | 4.6, 199K, 5 | 374K | 311K | 134K |
| H | Sonnet | 3.2, 130K, 4 | 253K | 216K | 140K |
| K | Haiku | 4.6, 205K, 5 | 406K | 551K | 212K |
| K | Sonnet | 4.0, 171K, 5 | 291K | 519K | 153K |

**Reading.**
- With depth 0 as the default, against the original tool as it ships (uses on, depth 1): C 43% (Haiku) and 60% (Sonnet) cheaper, H 47% and 49%, K 50% and 41%. Against the tool with uses off: 36 to 67% cheaper on every cell.
- The default gives the same cost as the hint typed in the prompt, within the noise of n=5 (Haiku C 134K against 115K, H 199K against 134K, K 205K against 212K; Sonnet 87K against 77K, 130K against 140K, 171K against 153K). The hint is not needed once the default holds the same change.
- 29 of 30 answers are right; the wrong one is a Sonnet run on H that gave pageBuffer 21 2 (a count of 2 against 1).
- For the owners of codescout: the single-file overview of symbols should list the top-level symbols (with uses) by default, and take the children on request (depth 1). The cost is the children that the default shows today; the measure above holds for a file of 45 top-level symbols and 193 in all.

Limits: n=5; one file; the hook is a stand-in for the change in the server, whose output may differ in small ways (the note lines); the language server was warm. Transcripts: descriptions "symh <C|H|K> <h|s><i>".
