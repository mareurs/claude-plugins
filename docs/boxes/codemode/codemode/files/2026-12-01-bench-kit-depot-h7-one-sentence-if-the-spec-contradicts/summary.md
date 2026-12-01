# bench summary

repo /home/marius/work/claude/codescout at c6e3164cd, tasks made 2026-12-01 18:46; 24 runs

In = input tokens summed over requests (fresh + cache read + cache write); req = distinct requests; turns = reported turns (claude -p) ;
tool = tool calls; nest = calls nested in REPL scripts; KB = tool result bytes; wall = seconds; wait = seconds spent in tools; err = tool errors;
ok = answer set equals the truth, shown as strict/lenient (lenient: all truth lines present, extra lines only long prose); rec = mean recall.

| task | cat | arm | model | n | ok s/l | rec | req | turns | in (mean, min-max) K | out | tool | nest | KB | wall | wait | err |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| H7 | edit-ambiguous-rule | L1 | haiku | 3 | 3/3 | 1.00 | 2.0 | 2.0 | 71 (71-71) | 8 | 1.0 | 0.0 | 1 | 6 | 0 | 0 |
| H7 | edit-ambiguous-rule | L1 | sonnet | 3 | 3/3 | 1.00 | 2.0 | 2.0 | 69 (67-69) | 97 | 1.0 | 0.0 | 1 | 7 | 0 | 3 |
| H7 | edit-ambiguous-rule | L2 | haiku | 3 | 3/3 | 1.00 | 2.3 | 4.0 | 110 (92-146) | 13 | 3.0 | 0.0 | 5 | 7 | 1 | 0 |
| H7 | edit-ambiguous-rule | L2 | sonnet | 3 | 3/3 | 1.00 | 2.0 | 3.0 | 90 (90-90) | 99 | 2.0 | 0.0 | 4 | 7 | 0 | 0 |
| H7 | edit-ambiguous-rule | d | haiku | 3 | 3/3 | 1.00 | 2.7 | - | 105 (77-121) | 1222 | 7.0 | 4.3 | 4 | 12 | 2 | 2 |
| H7 | edit-ambiguous-rule | d | sonnet | 3 | 3/3 | 1.00 | 2.0 | - | 76 (76-76) | 287 | 3.3 | 2.3 | 2 | 8 | 2 | 0 |
| H7 | edit-ambiguous-rule | g | haiku | 3 | 3/3 | 1.00 | 3.0 | - | 119 (76-160) | 1314 | 6.7 | 3.3 | 3 | 13 | 2 | 1 |
| H7 | edit-ambiguous-rule | g | sonnet | 3 | 3/3 | 1.00 | 2.0 | - | 76 (76-76) | 392 | 4.0 | 3.0 | 2 | 8 | 2 | 0 |

## By category (all tasks of the category pooled)

| cat | arm | model | n | ok s/l | req | in K | out | wall s | KB | err |
|---|---|---|---|---|---|---|---|---|---|---|
| edit-ambiguous-rule | L1 | haiku | 3 | 3/3 | 2.0 | 71 | 8 | 6 | 1 | 0 |
| edit-ambiguous-rule | L1 | sonnet | 3 | 3/3 | 2.0 | 69 | 97 | 7 | 1 | 3 |
| edit-ambiguous-rule | L2 | haiku | 3 | 3/3 | 2.3 | 110 | 13 | 7 | 5 | 0 |
| edit-ambiguous-rule | L2 | sonnet | 3 | 3/3 | 2.0 | 90 | 99 | 7 | 4 | 0 |
| edit-ambiguous-rule | d | haiku | 3 | 3/3 | 2.7 | 105 | 1222 | 12 | 4 | 2 |
| edit-ambiguous-rule | d | sonnet | 3 | 3/3 | 2.0 | 76 | 287 | 8 | 2 | 0 |
| edit-ambiguous-rule | g | haiku | 3 | 3/3 | 3.0 | 119 | 1314 | 13 | 3 | 1 |
| edit-ambiguous-rule | g | sonnet | 3 | 3/3 | 2.0 | 76 | 392 | 8 | 2 | 0 |

