---
kind: entry
status: open
title: 'symbols with uses (default on): the task that asks for reference counts is 26 to 44% cheaper, the tasks that do not ask for them are 2 to 60% dearer; 59 of 60 answers right (n=5 per model and task)'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:f86f7e50-b848-4a75-b974-11862c9f400e'
status_since: 2026-11-30
---

Measured on the build with commit ee3f79832 (a single-file overview carries each top-level symbol's use count, counted within 2 s), the production codescout server of this session (mcp__codescout__symbols, with_uses default true). Subagents, 60 runs: 3 tasks x 2 arms x 2 models x 5, random order, one wave. The control arm is the same server with the prompt line "Call symbols with with_uses: false." (the only prompt difference). Tasks, on codescout-companion/hooks/register.ts: C = the top-level Functions with a span above 20 (truth: pageBuffer 21, readViaShell 24, sweepAlive 25); H = for each of them the lines that mention the name as a whole word (truth: 1, 1, 1); K = the Function used the most outside its declaration line, with span and count (truth: fmtCall 6 8; the whole-word count would give guard with 19 lines, the language server's use count gives guard 3).

**Per cell (mean requests, mean input tokens).**

| task | Haiku without uses | Haiku with uses | Sonnet without uses | Sonnet with uses |
|---|---|---|---|---|
| C | 5.4 req, 239K | 5.2, 233K | 3.4, 137K | 5.0, 219K |
| H | 6.6, 311K | 7.4, 374K | 5.0, 216K | 5.8, 253K |
| K | 11.0, 551K | 8.4, 406K | 10.4, 519K | 6.6, 291K |

59 of 60 answers equal the truth in content (one Sonnet C run with uses was wrong); two runs of C (Haiku without uses, Sonnet with uses) also added a sentence after the lines, against "nothing else".

**Reading.**
- K, the task that asks for the number of references, is 26% (Haiku) and 44% (Sonnet) cheaper with uses, and the runs shrink from 6 to 17 requests to 4 to 10.
- C and H, which do not need the count, are not cheaper: C 2% (Haiku) and 60% (Sonnet) dearer, H 21% and 17% dearer. Sonnet on C went from 3 requests in 4 of 5 runs to 4 to 6 in all 5.
- Even with uses on the page, the runs checked it: of the three K runs read in code, one ran a grep for each of 11 names after seeing the counts. So the saving is in the runs that trusted the number.
- Every run first called workspace(activate), then symbols on the file with the default depth, which prints "showing 32 of 45" and the children, then called it again with depth 0 and a limit, and parsed the prose with a regex. The cost in requests of the prose is the same as in the earlier symbols facts of this box; uses did not change it.

Limits: n=5; two models; one file; the control prompt names the parameter, which may make the control explore less; the truth of H is the same as the use count here (1, 1, 1), so the test does not tell whether a run would trust a count that differs from the text count. Transcripts under subagents/ of session f86f7e50-b848-4a75-b974-11862c9f400e (descriptions "symu" and "symn" then "<C|H|K> <h|s><i>").
