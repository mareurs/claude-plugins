# bench summary

repo /home/marius/work/claude/codescout at 6843c9731, tasks made 2026-12-01 16:04; 168 runs

In = input tokens summed over requests (fresh + cache read + cache write); req = distinct requests; turns = reported turns (claude -p) ;
tool = tool calls; nest = calls nested in REPL scripts; KB = tool result bytes; wall = seconds; wait = seconds spent in tools; err = tool errors;
ok = answer set equals the truth, shown as strict/lenient (lenient: all truth lines present, extra lines only long prose); rec = mean recall.

| task | cat | arm | model | n | ok s/l | rec | req | turns | in (mean, min-max) K | out | tool | nest | KB | wall | wait | err |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| F1 | edit-fix | L1 | haiku | 3 | 3/3 | 1.00 | 4.7 | 6.0 | 181 (146-246) | 38 | 4.7 | 0.0 | 6 | 13 | 2 | 0 |
| F1 | edit-fix | L1 | sonnet | 3 | 3/3 | 1.00 | 3.0 | 4.0 | 107 (106-108) | 111 | 3.0 | 0.0 | 4 | 9 | 1 | 0 |
| F1 | edit-fix | L2 | haiku | 3 | 3/3 | 1.00 | 4.7 | 8.3 | 239 (196-270) | 32 | 7.0 | 0.0 | 14 | 17 | 3 | 0 |
| F1 | edit-fix | L2 | sonnet | 3 | 3/3 | 1.00 | 4.0 | 5.3 | 187 (185-189) | 156 | 4.3 | 0.0 | 10 | 14 | 1 | 0 |
| F1 | edit-fix | d | haiku | 3 | 3/3 | 1.00 | 7.7 | - | 330 (251-389) | 2266 | 17.7 | 8.3 | 11 | 24 | 6 | 3 |
| F1 | edit-fix | d | sonnet | 3 | 3/3 | 1.00 | 3.3 | - | 132 (118-159) | 677 | 5.7 | 3.3 | 4 | 14 | 3 | 0 |
| F1 | edit-fix | g | haiku | 3 | 3/3 | 1.00 | 6.0 | - | 263 (250-282) | 2073 | 14.3 | 8.7 | 15 | 21 | 5 | 0 |
| F1 | edit-fix | g | sonnet | 3 | 3/3 | 1.00 | 3.0 | - | 119 (118-119) | 660 | 5.3 | 2.7 | 4 | 12 | 2 | 0 |
| F2 | edit-feature | L1 | haiku | 3 | 3/3 | 1.00 | 3.0 | 4.0 | 109 (109-109) | 29 | 3.0 | 0.0 | 4 | 9 | 1 | 0 |
| F2 | edit-feature | L1 | sonnet | 3 | 3/3 | 1.00 | 3.0 | 4.0 | 106 (106-106) | 109 | 3.0 | 0.0 | 3 | 9 | 1 | 0 |
| F2 | edit-feature | L2 | haiku | 3 | 3/3 | 1.00 | 3.3 | 4.3 | 157 (141-190) | 14 | 3.3 | 0.0 | 9 | 11 | 2 | 0 |
| F2 | edit-feature | L2 | sonnet | 3 | 3/3 | 1.00 | 3.0 | 4.0 | 136 (136-136) | 134 | 3.0 | 0.0 | 5 | 12 | 1 | 0 |
| F2 | edit-feature | d | haiku | 3 | 3/3 | 1.00 | 7.7 | - | 326 (300-340) | 2285 | 17.7 | 8.7 | 10 | 28 | 6 | 4 |
| F2 | edit-feature | d | sonnet | 3 | 3/3 | 1.00 | 3.0 | - | 117 (117-117) | 587 | 5.0 | 1.7 | 3 | 12 | 2 | 0 |
| F2 | edit-feature | g | haiku | 3 | 3/3 | 1.00 | 5.0 | - | 213 (166-301) | 2359 | 15.7 | 7.3 | 11 | 22 | 5 | 1 |
| F2 | edit-feature | g | sonnet | 3 | 3/3 | 1.00 | 3.0 | - | 117 (117-118) | 607 | 5.0 | 3.0 | 3 | 10 | 2 | 0 |
| F3 | edit-refactor | L1 | haiku | 3 | 3/3 | 1.00 | 4.7 | 8.0 | 174 (149-221) | 23 | 7.0 | 0.0 | 5 | 17 | 2 | 1 |
| F3 | edit-refactor | L1 | sonnet | 3 | 3/3 | 1.00 | 3.3 | 3.3 | 116 (104-140) | 100 | 2.3 | 0.0 | 1 | 11 | 2 | 0 |
| F3 | edit-refactor | L2 | haiku | 3 | 3/3 | 1.00 | 5.3 | 8.0 | 271 (251-302) | 26 | 7.0 | 0.0 | 18 | 20 | 2 | 0 |
| F3 | edit-refactor | L2 | sonnet | 3 | 3/3 | 1.00 | 3.7 | 4.7 | 168 (135-184) | 114 | 3.7 | 0.0 | 5 | 13 | 2 | 0 |
| F3 | edit-refactor | d | haiku | 3 | 3/3 | 1.00 | 7.3 | - | 336 (298-356) | 3065 | 25.0 | 10.0 | 21 | 30 | 9 | 2 |
| F3 | edit-refactor | d | sonnet | 3 | 3/3 | 1.00 | 3.3 | - | 131 (116-159) | 767 | 7.7 | 3.7 | 2 | 15 | 3 | 0 |
| F3 | edit-refactor | g | haiku | 3 | 3/3 | 1.00 | 5.7 | - | 243 (210-307) | 2677 | 19.7 | 13.3 | 10 | 24 | 6 | 4 |
| F3 | edit-refactor | g | sonnet | 3 | 3/3 | 1.00 | 3.3 | - | 130 (116-157) | 668 | 5.0 | 2.3 | 2 | 13 | 2 | 0 |
| F4 | review | L1 | haiku | 3 | 3/3 | 1.00 | 2.7 | 2.7 | 98 (72-111) | 12 | 1.7 | 0.0 | 5 | 8 | 0 | 0 |
| F4 | review | L1 | sonnet | 3 | 3/3 | 1.00 | 2.7 | 2.7 | 94 (70-106) | 25 | 1.7 | 0.0 | 3 | 9 | 1 | 0 |
| F4 | review | L2 | haiku | 3 | 3/3 | 1.00 | 3.7 | 5.7 | 177 (145-194) | 23 | 4.7 | 0.0 | 12 | 11 | 2 | 0 |
| F4 | review | L2 | sonnet | 3 | 0/3 | 0.00 | 2.0 | 2.0 | 90 (90-90) | 113 | 1.0 | 0.0 | 5 | 6 | 0 | 0 |
| F4 | review | d | haiku | 3 | 2/3 | 0.67 | 4.7 | - | 196 (162-216) | 1997 | 10.7 | 0.3 | 9 | 20 | 5 | 0 |
| F4 | review | d | sonnet | 3 | 2/3 | 0.67 | 2.0 | - | 77 (77-77) | 225 | 2.0 | 1.0 | 4 | 7 | 1 | 0 |
| F4 | review | g | haiku | 3 | 2/3 | 0.67 | 5.0 | - | 204 (161-248) | 1647 | 9.3 | 4.3 | 7 | 17 | 3 | 0 |
| F4 | review | g | sonnet | 3 | 3/3 | 1.00 | 2.0 | - | 77 (77-77) | 193 | 2.0 | 1.0 | 4 | 7 | 1 | 0 |
| F5 | multi-hop | L1 | haiku | 3 | 3/3 | 1.00 | 3.7 | 3.7 | 134 (109-147) | 36 | 2.7 | 0.0 | 4 | 12 | 1 | 0 |
| F5 | multi-hop | L1 | sonnet | 3 | 3/3 | 1.00 | 3.7 | 3.7 | 130 (105-179) | 66 | 2.7 | 0.0 | 3 | 12 | 1 | 1 |
| F5 | multi-hop | L2 | haiku | 3 | 3/3 | 1.00 | 3.3 | 5.3 | 158 (142-191) | 22 | 4.3 | 0.0 | 9 | 11 | 1 | 0 |
| F5 | multi-hop | L2 | sonnet | 3 | 0/3 | 0.00 | 3.0 | 4.0 | 135 (135-136) | 101 | 3.0 | 0.0 | 5 | 10 | 1 | 0 |
| F5 | multi-hop | d | haiku | 3 | 3/3 | 1.00 | 5.3 | - | 223 (161-342) | 1824 | 14.0 | 7.7 | 8 | 19 | 5 | 3 |
| F5 | multi-hop | d | sonnet | 3 | 0/3 | 0.00 | 3.7 | - | 144 (117-159) | 594 | 7.3 | 4.7 | 3 | 12 | 3 | 0 |
| F5 | multi-hop | g | haiku | 3 | 3/3 | 1.00 | 4.0 | - | 161 (159-162) | 1171 | 9.7 | 4.0 | 5 | 13 | 3 | 1 |
| F5 | multi-hop | g | sonnet | 3 | 0/3 | 0.00 | 3.3 | - | 132 (118-159) | 544 | 6.7 | 4.3 | 4 | 12 | 2 | 0 |
| F6 | explain | L1 | haiku | 3 | 3/3 | 1.00 | 3.7 | 3.7 | 136 (112-148) | 22 | 2.7 | 0.0 | 7 | 15 | 1 | 0 |
| F6 | explain | L1 | sonnet | 3 | 3/3 | 1.00 | 3.0 | 3.0 | 107 (106-108) | 541 | 2.0 | 0.0 | 4 | 12 | 1 | 0 |
| F6 | explain | L2 | haiku | 3 | 3/3 | 1.00 | 4.7 | 8.0 | 232 (197-301) | 40 | 7.0 | 0.0 | 15 | 21 | 3 | 0 |
| F6 | explain | L2 | sonnet | 3 | 2/3 | 0.67 | 3.3 | 5.0 | 153 (137-184) | 599 | 4.0 | 0.0 | 6 | 15 | 1 | 0 |
| F6 | explain | d | haiku | 3 | 3/3 | 1.00 | 5.0 | - | 213 (173-255) | 2735 | 19.0 | 4.3 | 13 | 23 | 5 | 3 |
| F6 | explain | d | sonnet | 3 | 3/3 | 1.00 | 3.0 | - | 119 (118-120) | 1022 | 6.7 | 4.7 | 5 | 14 | 3 | 0 |
| F6 | explain | g | haiku | 3 | 3/3 | 1.00 | 4.7 | - | 197 (165-259) | 2678 | 14.0 | 5.0 | 11 | 21 | 4 | 1 |
| F6 | explain | g | sonnet | 3 | 3/3 | 1.00 | 3.0 | - | 121 (121-121) | 944 | 6.7 | 2.7 | 7 | 14 | 3 | 0 |
| F7 | edit-vague | L1 | haiku | 3 | 3/3 | 1.00 | 6.0 | 7.3 | 236 (229-239) | 44 | 6.3 | 0.0 | 10 | 21 | 3 | 0 |
| F7 | edit-vague | L1 | sonnet | 3 | 3/3 | 1.00 | 4.0 | 4.0 | 143 (142-143) | 171 | 3.0 | 0.0 | 4 | 14 | 2 | 0 |
| F7 | edit-vague | L2 | haiku | 3 | 3/3 | 1.00 | 5.3 | 10.0 | 274 (247-321) | 50 | 9.0 | 0.0 | 19 | 21 | 4 | 0 |
| F7 | edit-vague | L2 | sonnet | 3 | 3/3 | 1.00 | 5.0 | 7.0 | 233 (232-235) | 225 | 6.0 | 0.0 | 9 | 21 | 2 | 0 |
| F7 | edit-vague | d | haiku | 3 | 3/3 | 1.00 | 8.3 | - | 389 (262-505) | 3360 | 26.7 | 13.7 | 20 | 34 | 10 | 6 |
| F7 | edit-vague | d | sonnet | 3 | 3/3 | 1.00 | 5.0 | - | 206 (204-207) | 912 | 10.0 | 4.0 | 8 | 18 | 3 | 0 |
| F7 | edit-vague | g | haiku | 3 | 3/3 | 1.00 | 8.3 | - | 375 (258-458) | 3721 | 23.0 | 5.3 | 19 | 32 | 6 | 4 |
| F7 | edit-vague | g | sonnet | 3 | 3/3 | 1.00 | 5.0 | - | 206 (202-209) | 1021 | 10.0 | 5.7 | 11 | 18 | 3 | 0 |

## By category (all tasks of the category pooled)

| cat | arm | model | n | ok s/l | req | in K | out | wall s | KB | err |
|---|---|---|---|---|---|---|---|---|---|---|
| edit-feature | L1 | haiku | 3 | 3/3 | 3.0 | 109 | 29 | 9 | 4 | 0 |
| edit-feature | L1 | sonnet | 3 | 3/3 | 3.0 | 106 | 109 | 9 | 3 | 0 |
| edit-feature | L2 | haiku | 3 | 3/3 | 3.3 | 157 | 14 | 11 | 9 | 0 |
| edit-feature | L2 | sonnet | 3 | 3/3 | 3.0 | 136 | 134 | 12 | 5 | 0 |
| edit-feature | d | haiku | 3 | 3/3 | 7.7 | 326 | 2285 | 28 | 10 | 4 |
| edit-feature | d | sonnet | 3 | 3/3 | 3.0 | 117 | 587 | 12 | 3 | 0 |
| edit-feature | g | haiku | 3 | 3/3 | 5.0 | 213 | 2359 | 22 | 11 | 1 |
| edit-feature | g | sonnet | 3 | 3/3 | 3.0 | 117 | 607 | 10 | 3 | 0 |
| edit-fix | L1 | haiku | 3 | 3/3 | 4.7 | 181 | 38 | 13 | 6 | 0 |
| edit-fix | L1 | sonnet | 3 | 3/3 | 3.0 | 107 | 111 | 9 | 4 | 0 |
| edit-fix | L2 | haiku | 3 | 3/3 | 4.7 | 239 | 32 | 17 | 14 | 0 |
| edit-fix | L2 | sonnet | 3 | 3/3 | 4.0 | 187 | 156 | 14 | 10 | 0 |
| edit-fix | d | haiku | 3 | 3/3 | 7.7 | 330 | 2266 | 24 | 11 | 3 |
| edit-fix | d | sonnet | 3 | 3/3 | 3.3 | 132 | 677 | 14 | 4 | 0 |
| edit-fix | g | haiku | 3 | 3/3 | 6.0 | 263 | 2073 | 21 | 15 | 0 |
| edit-fix | g | sonnet | 3 | 3/3 | 3.0 | 119 | 660 | 12 | 4 | 0 |
| edit-refactor | L1 | haiku | 3 | 3/3 | 4.7 | 174 | 23 | 17 | 5 | 1 |
| edit-refactor | L1 | sonnet | 3 | 3/3 | 3.3 | 116 | 100 | 11 | 1 | 0 |
| edit-refactor | L2 | haiku | 3 | 3/3 | 5.3 | 271 | 26 | 20 | 18 | 0 |
| edit-refactor | L2 | sonnet | 3 | 3/3 | 3.7 | 168 | 114 | 13 | 5 | 0 |
| edit-refactor | d | haiku | 3 | 3/3 | 7.3 | 336 | 3065 | 30 | 21 | 2 |
| edit-refactor | d | sonnet | 3 | 3/3 | 3.3 | 131 | 767 | 15 | 2 | 0 |
| edit-refactor | g | haiku | 3 | 3/3 | 5.7 | 243 | 2677 | 24 | 10 | 4 |
| edit-refactor | g | sonnet | 3 | 3/3 | 3.3 | 130 | 668 | 13 | 2 | 0 |
| edit-vague | L1 | haiku | 3 | 3/3 | 6.0 | 236 | 44 | 21 | 10 | 0 |
| edit-vague | L1 | sonnet | 3 | 3/3 | 4.0 | 143 | 171 | 14 | 4 | 0 |
| edit-vague | L2 | haiku | 3 | 3/3 | 5.3 | 274 | 50 | 21 | 19 | 0 |
| edit-vague | L2 | sonnet | 3 | 3/3 | 5.0 | 233 | 225 | 21 | 9 | 0 |
| edit-vague | d | haiku | 3 | 3/3 | 8.3 | 389 | 3360 | 34 | 20 | 6 |
| edit-vague | d | sonnet | 3 | 3/3 | 5.0 | 206 | 912 | 18 | 8 | 0 |
| edit-vague | g | haiku | 3 | 3/3 | 8.3 | 375 | 3721 | 32 | 19 | 4 |
| edit-vague | g | sonnet | 3 | 3/3 | 5.0 | 206 | 1021 | 18 | 11 | 0 |
| explain | L1 | haiku | 3 | 3/3 | 3.7 | 136 | 22 | 15 | 7 | 0 |
| explain | L1 | sonnet | 3 | 3/3 | 3.0 | 107 | 541 | 12 | 4 | 0 |
| explain | L2 | haiku | 3 | 3/3 | 4.7 | 232 | 40 | 21 | 15 | 0 |
| explain | L2 | sonnet | 3 | 2/3 | 3.3 | 153 | 599 | 15 | 6 | 0 |
| explain | d | haiku | 3 | 3/3 | 5.0 | 213 | 2735 | 23 | 13 | 3 |
| explain | d | sonnet | 3 | 3/3 | 3.0 | 119 | 1022 | 14 | 5 | 0 |
| explain | g | haiku | 3 | 3/3 | 4.7 | 197 | 2678 | 21 | 11 | 1 |
| explain | g | sonnet | 3 | 3/3 | 3.0 | 121 | 944 | 14 | 7 | 0 |
| multi-hop | L1 | haiku | 3 | 3/3 | 3.7 | 134 | 36 | 12 | 4 | 0 |
| multi-hop | L1 | sonnet | 3 | 3/3 | 3.7 | 130 | 66 | 12 | 3 | 1 |
| multi-hop | L2 | haiku | 3 | 3/3 | 3.3 | 158 | 22 | 11 | 9 | 0 |
| multi-hop | L2 | sonnet | 3 | 0/3 | 3.0 | 135 | 101 | 10 | 5 | 0 |
| multi-hop | d | haiku | 3 | 3/3 | 5.3 | 223 | 1824 | 19 | 8 | 3 |
| multi-hop | d | sonnet | 3 | 0/3 | 3.7 | 144 | 594 | 12 | 3 | 0 |
| multi-hop | g | haiku | 3 | 3/3 | 4.0 | 161 | 1171 | 13 | 5 | 1 |
| multi-hop | g | sonnet | 3 | 0/3 | 3.3 | 132 | 544 | 12 | 4 | 0 |
| review | L1 | haiku | 3 | 3/3 | 2.7 | 98 | 12 | 8 | 5 | 0 |
| review | L1 | sonnet | 3 | 3/3 | 2.7 | 94 | 25 | 9 | 3 | 0 |
| review | L2 | haiku | 3 | 3/3 | 3.7 | 177 | 23 | 11 | 12 | 0 |
| review | L2 | sonnet | 3 | 0/3 | 2.0 | 90 | 113 | 6 | 5 | 0 |
| review | d | haiku | 3 | 2/3 | 4.7 | 196 | 1997 | 20 | 9 | 0 |
| review | d | sonnet | 3 | 2/3 | 2.0 | 77 | 225 | 7 | 4 | 0 |
| review | g | haiku | 3 | 2/3 | 5.0 | 204 | 1647 | 17 | 7 | 0 |
| review | g | sonnet | 3 | 3/3 | 2.0 | 77 | 193 | 7 | 4 | 0 |

