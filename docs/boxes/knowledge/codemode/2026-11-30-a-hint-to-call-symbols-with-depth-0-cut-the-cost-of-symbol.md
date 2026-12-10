---
kind: entry
status: open
title: 'A hint to call symbols with depth: 0 cut the cost of symbol tasks 35 to 71%; the hint that explains uses added a gain only on the task that asks for counts (n=5 per model and task, 150 runs)'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:f86f7e50-b848-4a75-b974-11862c9f400e'
status_since: 2026-11-30
---

Follow-up of the entry 2026-11-30-symbols-with-uses-default-on-the-task-that-asks-for (same tasks C, H and K on codescout-companion/hooks/register.ts, same build with uses, same server, n=5 per model and task, 150 runs in all, arms run within about 15 minutes of each other). The prompt is the plain one with a hint typed in it between the tool line and the task, standing for a carrier (a hook or the SubagentStart pointer):
- r (reference): "symbols on a single file lists each top-level symbol with uses=N, the number of places the language server reports as using it (declaration excluded). For how many times a symbol is used, read that number; use grep only for text mentions."
- t (depth): "call symbols on a single file with depth: 0 to get every top-level symbol without the children and without the 'showing N of M' cut."
- d: r and t together.

**Per cell (mean input tokens; mean requests in brackets). Without = with_uses false; uses = the default, no hint.**

| task | model | without | uses | r | t (depth only) | d (r + depth) |
|---|---|---|---|---|---|---|
| C | Haiku | 239K (5.4) | 233K (5.2) | 357K (6.6) | 115K (2.8) | 88K (2.2) |
| C | Sonnet | 137K (3.4) | 219K (5.0) | 153K (3.6) | 77K (2.0) | 78K (2.0) |
| H | Haiku | 311K (6.6) | 374K (7.4) | 443K (9.0) | 134K (3.2) | 152K (3.6) |
| H | Sonnet | 216K (5.0) | 253K (5.8) | 184K (4.2) | 140K (3.4) | 157K (3.8) |
| K | Haiku | 551K (11.0) | 406K (8.4) | 387K (7.8) | 212K (4.8) | 135K (3.2) |
| K | Sonnet | 519K (10.4) | 291K (6.6) | 263K (5.8) | 153K (3.6) | 124K (3.0) |

Answers equal the truth in 30 of 30 runs of t and of d, and in 30 of 30 of r by content.

**Reading.**
- The hint about references alone (r) does not help: Haiku is dearer than with no hint on C and H, and cheaper only on K (387K against 406K). The agents still print the overview with the default depth, which stops at "showing 32 of 45" with the children, and spend the next requests re-reading it.
- Most of the saving comes from depth: 0 (t): C 52% (Haiku) and 44% (Sonnet) under "without", H 57% and 35%, K 62% and 71%. Runs shrink to 2 to 5 requests.
- The reference hint adds something only where the count is asked: K, d against t is 36% (Haiku) and 19% (Sonnet) cheaper; on C and H, d is level with t within the noise of n=5.
- So the cost seen in the first entry was mainly the shape of the default overview, not the missing meaning of uses. A tool default that returns every top-level symbol of a single file (children on request) would give the effect of t with no hint; this is a decision for the codescout owners and costs the children that the default overview shows today.

Limits: n=5; the hints are typed, a hook or a pointer was not tested; one file; the without arm names with_uses: false in its prompt. Transcripts: descriptions "symn", "symu", "symr", "symd" and "symt".
