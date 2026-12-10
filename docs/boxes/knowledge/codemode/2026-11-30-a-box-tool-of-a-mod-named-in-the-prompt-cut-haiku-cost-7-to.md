---
kind: entry
status: open
title: A box tool of a mod, named in the prompt, cut Haiku cost 7 to 38% on three box-metadata tasks and cost more on a grep task (n=5)
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:f86f7e50-b848-4a75-b974-11862c9f400e'
status_since: 2026-11-30
---

A mod tool box (find or list box entries as records with status, created, topics, lead) used in 15 of 15 runs when the prompt named it: scripts 3.4 to 3.0, 4.4 to 3.2, 4.8 to 2.6 and input tokens 181K to 168K, 243K to 184K, 247K to 153K on three tasks about status, created date, topics and title; on the plain text count (B4) it cost more: 86K to 127K, 3 of 5 runs used it and one ran 309 tool calls.

**Setup.** Mod cbox (dev-mods/f86f7e50-b848-4a75-b974-11862c9f400e/cbox, tool mcp__cbox__box over codescout box --json plus frontmatter reads). Tasks on frozen truths: B1 open bugs with 'companion mod' in the title (2), B2 entries of knowledge/codemode created before 2026-11-30 with topic mods (4), B3 open bugs created before 2026-11-29 (5), B4 files under docs/boxes that contain turn.step (1). Haiku, n=5 per cell, 40 runs in random order, all launched in one burst, control prompt names nothing, T prompt names tools.mcp__cbox__box.

**Per cell (mean scripts, mean nested calls, mean input tokens, runs that used the tool, correct of 5).**

| task | control | tool named |
|---|---|---|
| B1 | 3.4, 5.0, 181K, -, 5 | 3.0, 5.8, 168K, 5, 5 |
| B2 | 4.4, 71.4, 243K, -, 4 | 3.2, 17.4, 184K, 5, 5 |
| B3 | 4.8, 43.8, 247K, -, 5 | 2.6, 3.6, 153K, 5, 5 |
| B4 | 1.2, 1.6, 86K, -, 5 | 2.2, 63.8, 127K, 3, 5 |

**Reading.** Cost falls where the question is about entry fields (B3 cells do not overlap: control 213 to 361K, tool 122 to 181K; B1 and B2 overlap). The gain is the loop of nested calls that control runs make per entry (B2 71 and B3 44 per run, against 17 and 4). Where grep answers in one call (B4) the named tool costs more. Nothing was tested with the tool unnamed, so adoption without a prompt or hint is not measured here; the earlier arms of this box say it is low (2 of 18). Five of the 45 first launches returned no agent id and were rerun. n=5, one model, arms in one wave, tool and truths mine.
