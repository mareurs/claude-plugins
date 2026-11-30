---
kind: entry
status: open
title: 'The same box tool with Sonnet, named in the prompt: 20 of 20 runs used it on field questions and 0 of 5 on the grep count; cost fell 20 to 32% on two tasks and rose 50% on the cheapest one (n=5)'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:f86f7e50-b848-4a75-b974-11862c9f400e'
status_since: 2026-11-30
---

Sonnet, same 40-run design and tasks as the Haiku fact of today (entry 2026-11-30-a-box-tool-of-a-mod-named-in-the-prompt-cut-haiku-cost-7-to). Control prompt names nothing; T prompt names tools.mcp__cbox__box. All 40 answers equal the truth at the time of the run (B4's truth had grown from 1 to 2 files by then: other sessions add entries).

**Per cell (mean scripts, mean nested calls, mean input tokens, runs that used the tool).**

| task | control | tool named |
|---|---|---|
| B1 open bugs, 'companion mod' in title | 1.2, 5.6, 86K, - | 2.2, 2.2, 129K, 5 |
| B2 topic mods, created before 11-30 | 3.2, 49, 177K, - | 2.0, 2.0, 121K, 5 |
| B3 open bugs created before 11-29 | 2.6, 29, 150K, - | 2.0, 2.0, 120K, 5 |
| B4 files with turn.step | 1.0, 1.0, 77K, - | 1.0, 1.0, 77K, 0 |

**Reading.**
- Sonnet chose well: it used the tool on the three field questions and ignored it for the text count, where grep is one call. Haiku used it on B4 in 3 of 5 runs and paid for it.
- The tool runs are uniform (120 to 121K, 2 scripts, 2 nested calls, in 14 of 15 runs of B2 and B3), the control runs are not (B2 49 nested calls on average, up to hundreds in a Haiku run). The tool removes the per-entry loop.
- The floor is 120K: a run that names the tool spends a script to look at its schema before the first call (describeTool or searchTools), so on B1, which control answers in 1.2 scripts, the tool costs 50% more (86K to 129K). The saving needs the tool's call shape in the brief, not only its name.
- Not tested: tool unnamed, the call shape given in the prompt, a second model family, n larger than 5.
