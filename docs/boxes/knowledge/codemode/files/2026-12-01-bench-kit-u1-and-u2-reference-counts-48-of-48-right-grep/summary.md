# bench summary

repo /home/marius/work/claude/codescout at 8902a0b0a, tasks made 2026-12-01 15:32; 48 runs

In = input tokens summed over requests (fresh + cache read + cache write); req = distinct requests; turns = reported turns (claude -p) ;
tool = tool calls; nest = calls nested in REPL scripts; KB = tool result bytes; wall = seconds; wait = seconds spent in tools; err = tool errors;
ok = answer set equals the truth, shown as strict/lenient (lenient: all truth lines present, extra lines only long prose); rec = mean recall.

| task | cat | arm | model | n | ok s/l | rec | req | turns | in (mean, min-max) K | out | tool | nest | KB | wall | wait | err |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| U1 | uses | L1 | haiku | 3 | 3/3 | 1.00 | 4.7 | 4.7 | 210 (174-281) | 27 | 3.7 | 0.0 | 3 | 13 | 1 | 0 |
| U1 | uses | L1 | sonnet | 3 | 3/3 | 1.00 | 3.0 | 3.0 | 126 (126-127) | 11 | 2.0 | 0.0 | 1 | 10 | 1 | 0 |
| U1 | uses | L2 | haiku | 3 | 3/3 | 1.00 | 5.0 | 12.7 | 302 (232-368) | 32 | 11.7 | 0.0 | 25 | 19 | 6 | 0 |
| U1 | uses | L2 | sonnet | 3 | 3/3 | 1.00 | 3.0 | 3.3 | 166 (166-166) | 37 | 2.3 | 0.0 | 19 | 9 | 2 | 0 |
| U1 | uses | d | haiku | 3 | 3/3 | 1.00 | 5.3 | - | 240 (171-371) | 2741 | 33.7 | 4.3 | 19 | 51 | 31 | 0 |
| U1 | uses | d | sonnet | 3 | 3/3 | 1.00 | 4.0 | - | 168 (123-221) | 988 | 22.0 | 3.0 | 15 | 36 | 24 | 0 |
| U1 | uses | g | haiku | 3 | 3/3 | 1.00 | 7.7 | - | 346 (206-623) | 4221 | 20.3 | 8.7 | 12 | 44 | 15 | 1 |
| U1 | uses | g | sonnet | 3 | 3/3 | 1.00 | 3.0 | - | 116 (116-117) | 680 | 19.0 | 2.0 | 4 | 29 | 20 | 0 |
| U2 | uses | L1 | haiku | 3 | 3/3 | 1.00 | 4.7 | 4.7 | 213 (176-234) | 29 | 3.7 | 0.0 | 9 | 26 | 8 | 0 |
| U2 | uses | L1 | sonnet | 3 | 3/3 | 1.00 | 3.0 | 3.0 | 127 (127-127) | 20 | 2.0 | 0.0 | 2 | 18 | 9 | 0 |
| U2 | uses | L2 | haiku | 3 | 3/3 | 1.00 | 5.7 | 26.7 | 354 (229-527) | 41 | 25.7 | 0.0 | 36 | 52 | 252 | 0 |
| U2 | uses | L2 | sonnet | 3 | 3/3 | 1.00 | 6.7 | 7.0 | 385 (340-408) | 80 | 6.0 | 0.0 | 23 | 31 | 18 | 0 |
| U2 | uses | d | haiku | 3 | 3/3 | 1.00 | 11.3 | - | 533 (471-570) | 5595 | 51.3 | 12.0 | 26 | 76 | 38 | 8 |
| U2 | uses | d | sonnet | 3 | 3/3 | 1.00 | 8.7 | - | 373 (250-442) | 2281 | 47.0 | 9.3 | 15 | 65 | 41 | 2 |
| U2 | uses | g | haiku | 3 | 3/3 | 1.00 | 5.0 | - | 218 (168-278) | 3488 | 12.3 | 3.3 | 14 | 31 | 8 | 0 |
| U2 | uses | g | sonnet | 3 | 3/3 | 1.00 | 3.7 | - | 147 (120-163) | 997 | 32.7 | 3.0 | 7 | 41 | 29 | 0 |

## By category (all tasks of the category pooled)

| cat | arm | model | n | ok s/l | req | in K | out | wall s | KB | err |
|---|---|---|---|---|---|---|---|---|---|---|
| uses | L1 | haiku | 6 | 6/6 | 4.7 | 212 | 28 | 20 | 6 | 0 |
| uses | L1 | sonnet | 6 | 6/6 | 3.0 | 127 | 16 | 14 | 2 | 0 |
| uses | L2 | haiku | 6 | 6/6 | 5.3 | 328 | 37 | 36 | 31 | 0 |
| uses | L2 | sonnet | 6 | 6/6 | 4.8 | 275 | 58 | 20 | 21 | 0 |
| uses | d | haiku | 6 | 6/6 | 8.3 | 386 | 4168 | 63 | 23 | 8 |
| uses | d | sonnet | 6 | 6/6 | 6.3 | 271 | 1634 | 51 | 15 | 2 |
| uses | g | haiku | 6 | 6/6 | 6.3 | 282 | 3855 | 38 | 13 | 1 |
| uses | g | sonnet | 6 | 6/6 | 3.3 | 131 | 839 | 35 | 5 | 0 |

