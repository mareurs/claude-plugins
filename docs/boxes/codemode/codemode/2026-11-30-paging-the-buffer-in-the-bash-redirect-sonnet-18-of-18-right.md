---
kind: entry
status: open
title: 'Paging the buffer in the Bash redirect: Sonnet 18 of 18 right, cut notes in 1 run of 18 instead of 4, but the mean stays 119K against 124K because the cost is the number of scripts'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: claude-plugins-b9 2026-11-30
status_since: 2026-11-30
topics:
- repl
- redirect
- measurement
---

**What:** With the buffer paged inside the Bash redirect (pageBuffer), Sonnet answers 18 of 18 right again and no compound command meets a cut note any more, but the mean cost is 119K against 124K before: the cost is now the number of scripts a run writes, 38 in both batches, at about 33K each.

**Checked by:** 18 Sonnet runs of the same prompts as [[2026-11-30-sonnet-n-3-with-the-script-shell-call-run-for-the-script-18]] (X2, X4, X6, control and hint, n=3), prefix R, 2026-11-30 after the redirect paged the buffer (58270418 holds pageBuffer, 4c87cc30 its tests, 104 pass) and after /reload-plugins. Per-run numbers from the subagent transcripts: scripts, input tokens (sum of the distinct assistant usages), nested Bash calls, results with a cut note.

**Why it matters:** the harness no longer cuts a script's output except for one line wider than the inline budget; to go below about 76K a run must write one script, and that is the model's choice, not the harness's.

| task, arm | scripts | input tokens, K | cut notes | correct | before (K) |
|---|---|---|---|---|---|
| X2 control | 2, 1, 1 | 121, 76, 77 (91) | 0, 0, 0 | 3/3 | 139 |
| X2 hint | 3, 2, 2 | 164, 119, 119 (134) | 0, 0, 0 | 3/3 | 78 |
| X4 control | 1, 2, 1 | 76, 119, 76 (90) | 0, 0, 0 | 3/3 | 78 |
| X4 hint | 2, 5, 3 | 120, 219, 127 (155) | 0, 2, 0 | 3/3 | 109 |
| X6 control | 1, 5, 3 | 77, 210, 171 (153) | 0, 0, 0 | 3/3 | 234 |
| X6 hint | 1, 2, 1 | 77, 121, 78 (92) | 0, 0, 0 | 3/3 | 109 |

- Runs with a cut note: 1 of 18 now (RT X4 r2, 2 notes), 4 of 18 before. The one left is git ls-tree -z: one line of about 15 KB with NUL separators. read_file shows a line wider than about 9.5 KB cut, so a page cannot recover it, and the redirect keeps the cut note for it.
- The worst runs fall: X6 control 299 and 278K before, 210 and 171K now. Compound commands (pipe, semicolon, cd and) are sent in 241 to 244 of 244 nested calls in RT X4 r2 and r3 and in 6 of 8 in RC X6 r3, with whole output.
- The totals do not move: mean 119K against 124K, 38 scripts in each batch. X2 hint (134 against 78) and X4 hint (155 against 109) are dearer; a run with one script costs 76 to 78K, two about 120K, three about 165K, five 210 to 219K. n=3 per cell, and a script count that differs by one is the whole gap, so I read none of the cell differences as an effect of the harness or of the hint.
- Not controlled: the colleague's box tool (70fffcff) was loaded in this batch and not in the one before.
