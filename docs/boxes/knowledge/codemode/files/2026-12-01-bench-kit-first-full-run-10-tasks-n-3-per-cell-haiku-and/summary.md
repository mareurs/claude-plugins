# bench summary

repo /home/marius/work/claude/codescout at d4f5b6809, tasks made 2026-12-01 14:02; 240 runs

In = input tokens summed over requests (fresh + cache read + cache write); req = distinct requests; turns = reported turns (claude -p) ;
tool = tool calls; nest = calls nested in REPL scripts; KB = tool result bytes; wall = seconds; wait = seconds spent in tools; err = tool errors;
ok = answer set equals the truth, shown as strict/lenient (lenient: all truth lines present, extra lines only long prose); rec = mean recall.

| task | cat | arm | model | n | ok s/l | rec | req | turns | in (mean, min-max) K | out | tool | nest | KB | wall | wait | err |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| B1 | batch | L1 | haiku | 3 | 3/3 | 1.00 | 5.3 | 5.3 | 246 (228-279) | 22 | 4.3 | 0.0 | 14 | 25 | 2 | 0 |
| B1 | batch | L1 | sonnet | 3 | 1/1 | 0.95 | 4.0 | 4.0 | 169 (125-258) | 33 | 3.0 | 0.0 | 2 | 16 | 1 | 0 |
| B1 | batch | L2 | haiku | 3 | 3/3 | 1.00 | 6.0 | 14.7 | 372 (171-502) | 32 | 13.7 | 0.0 | 31 | 28 | 6 | 0 |
| B1 | batch | L2 | sonnet | 3 | 0/0 | 0.92 | 2.7 | 2.7 | 137 (102-154) | 102 | 1.7 | 0.0 | 2 | 10 | 1 | 0 |
| B1 | batch | d | haiku | 3 | 3/3 | 1.00 | 7.3 | - | 325 (270-372) | 4271 | 34.3 | 2.3 | 20 | 49 | 22 | 2 |
| B1 | batch | d | sonnet | 3 | 2/2 | 0.90 | 5.0 | - | 203 (197-209) | 1729 | 17.0 | 3.7 | 11 | 25 | 6 | 2 |
| B1 | batch | g | haiku | 3 | 2/2 | 0.90 | 5.3 | - | 232 (210-266) | 4828 | 14.3 | 4.0 | 12 | 30 | 3 | 0 |
| B1 | batch | g | sonnet | 3 | 0/0 | 0.92 | 2.3 | - | 88 (74-114) | 662 | 2.7 | 1.3 | 1 | 8 | 1 | 0 |
| B2 | batch | L1 | haiku | 3 | 3/3 | 1.00 | 5.3 | 5.3 | 230 (214-258) | 45 | 4.3 | 0.0 | 6 | 14 | 1 | 0 |
| B2 | batch | L1 | sonnet | 3 | 3/3 | 1.00 | 3.3 | 3.3 | 139 (125-168) | 80 | 2.3 | 0.0 | 1 | 10 | 1 | 0 |
| B2 | batch | L2 | haiku | 3 | 3/3 | 1.00 | 2.7 | 5.7 | 150 (110-174) | 18 | 4.7 | 0.0 | 21 | 9 | 2 | 0 |
| B2 | batch | L2 | sonnet | 3 | 3/3 | 1.00 | 3.7 | 4.3 | 205 (166-283) | 99 | 3.3 | 0.0 | 21 | 11 | 1 | 0 |
| B2 | batch | d | haiku | 3 | 3/3 | 1.00 | 3.0 | - | 122 (119-123) | 1367 | 12.3 | 2.3 | 11 | 15 | 5 | 1 |
| B2 | batch | d | sonnet | 3 | 3/3 | 1.00 | 2.3 | - | 89 (76-114) | 301 | 2.7 | 1.3 | 4 | 9 | 3 | 0 |
| B2 | batch | g | haiku | 3 | 3/3 | 1.00 | 6.7 | - | 296 (166-404) | 4348 | 14.3 | 6.3 | 15 | 30 | 3 | 1 |
| B2 | batch | g | sonnet | 3 | 3/3 | 1.00 | 5.7 | - | 236 (199-300) | 1571 | 12.7 | 4.7 | 11 | 18 | 3 | 1 |
| E1 | complex | L1 | haiku | 3 | 2/2 | 0.78 | 5.3 | 5.3 | 255 (225-314) | 30 | 4.3 | 0.0 | 7 | 28 | 1 | 0 |
| E1 | complex | L1 | sonnet | 3 | 3/3 | 1.00 | 3.0 | 3.0 | 126 (126-127) | 31 | 2.0 | 0.0 | 3 | 10 | 1 | 0 |
| E1 | complex | L2 | haiku | 3 | 3/3 | 1.00 | 7.0 | 16.3 | 449 (236-591) | 45 | 15.3 | 0.0 | 37 | 33 | 10 | 0 |
| E1 | complex | L2 | sonnet | 3 | 3/3 | 1.00 | 3.3 | 3.3 | 183 (106-221) | 137 | 2.3 | 0.0 | 14 | 12 | 1 | 0 |
| E1 | complex | d | haiku | 3 | 3/3 | 1.00 | 6.0 | - | 291 (277-306) | 4670 | 25.0 | 12.0 | 29 | 37 | 11 | 3 |
| E1 | complex | d | sonnet | 3 | 3/3 | 1.00 | 3.3 | - | 135 (75-167) | 1086 | 7.3 | 3.0 | 8 | 14 | 2 | 0 |
| E1 | complex | g | haiku | 3 | 3/3 | 1.00 | 5.3 | - | 253 (176-295) | 5419 | 25.7 | 4.0 | 27 | 33 | 4 | 0 |
| E1 | complex | g | sonnet | 3 | 3/3 | 1.00 | 4.0 | - | 163 (124-205) | 1212 | 9.7 | 4.3 | 10 | 14 | 2 | 0 |
| E2 | complex | L1 | haiku | 3 | 2/3 | 1.00 | 7.0 | 7.0 | 330 (236-457) | 41 | 6.0 | 0.0 | 11 | 30 | 2 | 0 |
| E2 | complex | L1 | sonnet | 3 | 3/3 | 1.00 | 4.0 | 4.0 | 170 (168-171) | 78 | 3.0 | 0.0 | 2 | 14 | 1 | 0 |
| E2 | complex | L2 | haiku | 3 | 3/3 | 1.00 | 11.3 | 18.0 | 804 (519-1374) | 63 | 17.0 | 0.0 | 49 | 55 | 6 | 0 |
| E2 | complex | L2 | sonnet | 3 | 3/3 | 1.00 | 7.0 | 7.7 | 418 (354-474) | 118 | 6.7 | 0.0 | 32 | 25 | 2 | 0 |
| E2 | complex | d | haiku | 3 | 3/3 | 1.00 | 18.3 | - | 954 (625-1259) | 10511 | 158.3 | 5.0 | 30 | 96 | 30 | 5 |
| E2 | complex | d | sonnet | 3 | 3/3 | 1.00 | 6.0 | - | 252 (162-427) | 1848 | 12.3 | 5.0 | 11 | 24 | 5 | 0 |
| E2 | complex | g | haiku | 3 | 2/3 | 1.00 | 10.3 | - | 571 (173-1216) | 12093 | 29.0 | 9.7 | 19 | 132 | 67 | 8 |
| E2 | complex | g | sonnet | 3 | 1/1 | 0.73 | 7.0 | - | 329 (253-479) | 2778 | 13.0 | 3.7 | 18 | 33 | 5 | 2 |
| S1 | small | L1 | haiku | 3 | 3/3 | 1.00 | 3.7 | 3.7 | 157 (129-215) | 30 | 2.7 | 0.0 | 3 | 8 | 1 | 0 |
| S1 | small | L1 | sonnet | 3 | 2/3 | 1.00 | 3.0 | 3.0 | 125 (125-125) | 52 | 2.0 | 0.0 | 2 | 7 | 1 | 0 |
| S1 | small | L2 | haiku | 3 | 3/3 | 1.00 | 2.0 | 2.3 | 108 (107-109) | 7 | 1.3 | 0.0 | 12 | 5 | 1 | 0 |
| S1 | small | L2 | sonnet | 3 | 3/3 | 1.00 | 2.0 | 2.0 | 106 (106-106) | 35 | 1.0 | 0.0 | 10 | 5 | 1 | 0 |
| S1 | small | d | haiku | 3 | 3/3 | 1.00 | 3.3 | - | 136 (120-168) | 1753 | 8.0 | 2.3 | 10 | 17 | 5 | 0 |
| S1 | small | d | sonnet | 3 | 3/3 | 1.00 | 2.0 | - | 74 (74-74) | 144 | 2.0 | 1.0 | 1 | 6 | 1 | 0 |
| S1 | small | g | haiku | 3 | 2/2 | 0.67 | 4.0 | - | 161 (161-162) | 1730 | 8.3 | 5.3 | 7 | 17 | 4 | 0 |
| S1 | small | g | sonnet | 3 | 1/3 | 1.00 | 3.0 | - | 115 (114-115) | 419 | 4.0 | 2.0 | 3 | 10 | 2 | 0 |
| S2 | small | L1 | haiku | 3 | 3/3 | 1.00 | 2.0 | 2.0 | 85 (85-85) | 10 | 1.0 | 0.0 | 1 | 7 | 0 | 0 |
| S2 | small | L1 | sonnet | 3 | 3/3 | 1.00 | 3.3 | 3.3 | 140 (83-212) | 14 | 2.3 | 0.0 | 1 | 14 | 1 | 0 |
| S2 | small | L2 | haiku | 3 | 3/3 | 1.00 | 3.7 | 4.7 | 207 (165-285) | 23 | 3.7 | 0.0 | 20 | 11 | 3 | 0 |
| S2 | small | L2 | sonnet | 3 | 2/3 | 1.00 | 2.0 | 3.0 | 108 (108-108) | 44 | 2.0 | 0.0 | 16 | 8 | 1 | 0 |
| S2 | small | d | haiku | 3 | 1/2 | 1.00 | 3.3 | - | 138 (119-172) | 1222 | 6.0 | 4.0 | 13 | 13 | 3 | 0 |
| S2 | small | d | sonnet | 3 | 3/3 | 1.00 | 4.0 | - | 157 (115-199) | 768 | 6.0 | 3.0 | 3 | 14 | 2 | 2 |
| S2 | small | g | haiku | 3 | 1/2 | 1.00 | 3.7 | - | 157 (78-228) | 2215 | 8.7 | 3.3 | 12 | 19 | 3 | 0 |
| S2 | small | g | sonnet | 3 | 3/3 | 1.00 | 3.3 | - | 129 (116-156) | 755 | 4.7 | 2.3 | 3 | 12 | 2 | 2 |
| S3 | small | L1 | haiku | 3 | 3/3 | 1.00 | 2.0 | 2.0 | 84 (84-85) | 7 | 1.0 | 0.0 | 0 | 5 | 0 | 0 |
| S3 | small | L1 | sonnet | 3 | 3/3 | 1.00 | 2.0 | 2.0 | 83 (82-83) | 27 | 1.0 | 0.0 | 0 | 4 | 0 | 0 |
| S3 | small | L2 | haiku | 3 | 3/3 | 1.00 | 2.0 | 2.3 | 109 (108-110) | 7 | 1.3 | 0.0 | 14 | 8 | 4 | 0 |
| S3 | small | L2 | sonnet | 3 | 3/3 | 1.00 | 2.0 | 2.0 | 106 (106-106) | 36 | 1.0 | 0.0 | 13 | 7 | 3 | 0 |
| S3 | small | d | haiku | 3 | 3/3 | 1.00 | 2.0 | - | 76 (75-76) | 533 | 3.3 | 2.0 | 4 | 16 | 10 | 0 |
| S3 | small | d | sonnet | 3 | 3/3 | 1.00 | 2.0 | - | 76 (75-76) | 110 | 2.0 | 1.0 | 5 | 13 | 9 | 0 |
| S3 | small | g | haiku | 3 | 3/3 | 1.00 | 3.0 | - | 115 (115-116) | 740 | 5.3 | 2.7 | 2 | 13 | 4 | 0 |
| S3 | small | g | sonnet | 3 | 3/3 | 1.00 | 2.0 | - | 74 (74-74) | 116 | 2.0 | 1.0 | 1 | 11 | 4 | 0 |
| T1 | trap | L1 | haiku | 3 | 3/3 | 1.00 | 3.3 | 3.3 | 142 (84-171) | 20 | 2.3 | 0.0 | 1 | 7 | 1 | 0 |
| T1 | trap | L1 | sonnet | 3 | 3/3 | 1.00 | 4.3 | 4.3 | 180 (166-208) | 154 | 3.3 | 0.0 | 1 | 10 | 1 | 0 |
| T1 | trap | L2 | haiku | 3 | 3/3 | 1.00 | 3.0 | 4.0 | 166 (108-223) | 13 | 3.0 | 0.0 | 12 | 16 | 8 | 0 |
| T1 | trap | L2 | sonnet | 3 | 3/3 | 1.00 | 3.0 | 4.0 | 162 (161-162) | 41 | 3.0 | 0.0 | 12 | 12 | 6 | 0 |
| T1 | trap | d | haiku | 3 | 3/3 | 1.00 | 6.7 | - | 288 (261-302) | 2816 | 19.7 | 13.3 | 13 | 69 | 47 | 2 |
| T1 | trap | d | sonnet | 3 | 3/3 | 1.00 | 3.0 | - | 114 (114-114) | 365 | 5.7 | 3.7 | 1 | 18 | 9 | 0 |
| T1 | trap | g | haiku | 3 | 3/3 | 1.00 | 5.3 | - | 219 (117-295) | 2103 | 13.3 | 9.7 | 7 | 22 | 5 | 5 |
| T1 | trap | g | sonnet | 3 | 3/3 | 1.00 | 3.0 | - | 115 (115-115) | 527 | 5.3 | 3.3 | 3 | 12 | 3 | 0 |
| T2 | trap | L1 | haiku | 3 | 3/3 | 1.00 | 3.3 | 3.3 | 163 (84-277) | 24 | 2.3 | 0.0 | 0 | 9 | 1 | 0 |
| T2 | trap | L1 | sonnet | 3 | 3/3 | 1.00 | 2.0 | 2.0 | 82 (82-82) | 80 | 1.0 | 0.0 | 0 | 5 | 0 | 0 |
| T2 | trap | L2 | haiku | 3 | 3/3 | 1.00 | 2.3 | 3.3 | 126 (107-165) | 19 | 2.3 | 0.0 | 12 | 8 | 2 | 0 |
| T2 | trap | L2 | sonnet | 3 | 3/3 | 1.00 | 2.3 | 2.3 | 123 (105-160) | 43 | 1.3 | 0.0 | 9 | 7 | 0 | 0 |
| T2 | trap | d | haiku | 3 | 3/3 | 1.00 | 5.3 | - | 223 (162-305) | 2151 | 13.3 | 8.3 | 12 | 22 | 6 | 2 |
| T2 | trap | d | sonnet | 3 | 3/3 | 1.00 | 2.7 | - | 101 (74-114) | 322 | 3.3 | 1.7 | 1 | 7 | 1 | 0 |
| T2 | trap | g | haiku | 3 | 3/3 | 1.00 | 3.3 | - | 133 (115-167) | 1211 | 7.0 | 4.7 | 5 | 12 | 2 | 0 |
| T2 | trap | g | sonnet | 3 | 3/3 | 1.00 | 3.0 | - | 114 (114-115) | 394 | 4.0 | 2.0 | 1 | 7 | 1 | 0 |
| T3 | trap | L1 | haiku | 3 | 3/3 | 1.00 | 4.3 | 4.3 | 198 (128-240) | 28 | 3.3 | 0.0 | 3 | 11 | 1 | 0 |
| T3 | trap | L1 | sonnet | 3 | 1/3 | 1.00 | 3.3 | 3.3 | 139 (125-168) | 118 | 2.3 | 0.0 | 3 | 7 | 1 | 0 |
| T3 | trap | L2 | haiku | 3 | 3/3 | 1.00 | 3.3 | 4.7 | 185 (166-221) | 17 | 3.7 | 0.0 | 18 | 12 | 5 | 0 |
| T3 | trap | L2 | sonnet | 3 | 3/3 | 1.00 | 3.0 | 3.3 | 162 (161-162) | 47 | 2.3 | 0.0 | 15 | 13 | 3 | 0 |
| T3 | trap | d | haiku | 3 | 3/3 | 1.00 | 4.7 | - | 196 (168-210) | 1716 | 11.7 | 2.0 | 11 | 21 | 7 | 0 |
| T3 | trap | d | sonnet | 3 | 3/3 | 1.00 | 3.3 | - | 129 (114-158) | 728 | 4.7 | 2.3 | 5 | 14 | 3 | 0 |
| T3 | trap | g | haiku | 3 | 3/3 | 1.00 | 5.0 | - | 206 (204-208) | 2375 | 9.0 | 5.0 | 9 | 20 | 3 | 0 |
| T3 | trap | g | sonnet | 3 | 2/2 | 0.67 | 3.0 | - | 115 (115-115) | 765 | 4.0 | 2.0 | 5 | 11 | 1 | 0 |

## By category (all tasks of the category pooled)

| cat | arm | model | n | ok s/l | req | in K | out | wall s | KB | err |
|---|---|---|---|---|---|---|---|---|---|---|
| batch | L1 | haiku | 6 | 6/6 | 5.3 | 238 | 34 | 20 | 10 | 0 |
| batch | L1 | sonnet | 6 | 4/4 | 3.7 | 154 | 56 | 13 | 2 | 0 |
| batch | L2 | haiku | 6 | 6/6 | 4.3 | 261 | 25 | 19 | 26 | 0 |
| batch | L2 | sonnet | 6 | 3/3 | 3.2 | 171 | 101 | 10 | 12 | 0 |
| batch | d | haiku | 6 | 6/6 | 5.2 | 224 | 2819 | 32 | 16 | 3 |
| batch | d | sonnet | 6 | 5/5 | 3.7 | 146 | 1015 | 17 | 7 | 2 |
| batch | g | haiku | 6 | 5/5 | 6.0 | 264 | 4588 | 30 | 14 | 1 |
| batch | g | sonnet | 6 | 3/3 | 4.0 | 162 | 1116 | 13 | 6 | 1 |
| complex | L1 | haiku | 6 | 4/5 | 6.2 | 293 | 36 | 29 | 9 | 0 |
| complex | L1 | sonnet | 6 | 6/6 | 3.5 | 148 | 54 | 12 | 2 | 0 |
| complex | L2 | haiku | 6 | 6/6 | 9.2 | 627 | 54 | 44 | 43 | 0 |
| complex | L2 | sonnet | 6 | 6/6 | 5.2 | 300 | 128 | 19 | 23 | 0 |
| complex | d | haiku | 6 | 6/6 | 12.2 | 623 | 7591 | 66 | 30 | 8 |
| complex | d | sonnet | 6 | 6/6 | 4.7 | 193 | 1467 | 19 | 9 | 0 |
| complex | g | haiku | 6 | 5/6 | 7.8 | 412 | 8756 | 82 | 23 | 8 |
| complex | g | sonnet | 6 | 4/4 | 5.5 | 246 | 1995 | 23 | 14 | 2 |
| small | L1 | haiku | 9 | 9/9 | 2.6 | 109 | 16 | 7 | 1 | 0 |
| small | L1 | sonnet | 9 | 8/9 | 2.8 | 116 | 31 | 8 | 1 | 0 |
| small | L2 | haiku | 9 | 9/9 | 2.6 | 141 | 12 | 8 | 15 | 0 |
| small | L2 | sonnet | 9 | 8/9 | 2.0 | 106 | 38 | 7 | 13 | 0 |
| small | d | haiku | 9 | 7/8 | 2.9 | 117 | 1169 | 16 | 9 | 0 |
| small | d | sonnet | 9 | 9/9 | 2.7 | 102 | 341 | 11 | 3 | 2 |
| small | g | haiku | 9 | 6/7 | 3.6 | 145 | 1562 | 16 | 7 | 0 |
| small | g | sonnet | 9 | 7/9 | 2.8 | 106 | 430 | 11 | 2 | 2 |
| trap | L1 | haiku | 9 | 9/9 | 3.7 | 168 | 24 | 9 | 2 | 0 |
| trap | L1 | sonnet | 9 | 7/9 | 3.2 | 134 | 118 | 7 | 1 | 0 |
| trap | L2 | haiku | 9 | 9/9 | 2.9 | 159 | 16 | 12 | 14 | 0 |
| trap | L2 | sonnet | 9 | 9/9 | 2.8 | 149 | 44 | 11 | 12 | 0 |
| trap | d | haiku | 9 | 9/9 | 5.6 | 236 | 2228 | 37 | 12 | 4 |
| trap | d | sonnet | 9 | 9/9 | 3.0 | 114 | 471 | 13 | 2 | 0 |
| trap | g | haiku | 9 | 9/9 | 4.6 | 186 | 1896 | 18 | 7 | 5 |
| trap | g | sonnet | 9 | 8/8 | 3.0 | 115 | 562 | 10 | 3 | 0 |

## Runs that fail even the lenient score (a wrong or missing answer line)

- B1 L1 sonnet 2: missing ['src/lsp/client.rs 13']; extra ['src/lsp/client.rs 14']
- B1 L1 sonnet 3: missing ['src/lsp/client.rs 13']; extra ['src/lsp/client.rs 14']
- B1 L2 sonnet 1: missing ['src/lsp/client.rs 13']; extra ['src/lsp/client.rs 14']
- B1 L2 sonnet 2: missing ['src/lsp/client.rs 13']; extra ['src/lsp/client.rs 14']
- B1 L2 sonnet 3: missing ['src/lsp/client.rs 13']; extra ['src/lsp/client.rs 14']
- E1 L1 haiku 1: missing ['existing_project_dir src/agent/mod.rs:1040 new', 'existing_project_dir src/agent/mod.rs:1180 activate', 'existing_project_dir src/agent/mod.rs:1252 ensure_resident']; extra ['pin_resolution_refusal src/agent/mod.rs:1040 new', 'pin_resolution_refusal src/agent/mod.rs:1180 activate', 'pin_resolution_refusal src/agent/mod.rs:1252 ensure_resident']
- S2 d haiku 3: missing []; extra ['A grep for top-level fn declarations returns 16 lines, from existing_project_dir at line 596 through project_security_config_with at line 991.', 'The answer is 16.', 'The symbols outline lists 16 entries of kind Function at the top indentation level.']
- S1 g haiku 1: missing ['bounded_for_message 16']; extra ['bounded_for_message 15']
- S2 g haiku 3: missing []; extra ['I counted lines at column 0 in src/agent/mod.rs (5848 lines) with grep, and cross-checked against every non-indented line in the file. The top-level fn declarations are at lines 596, 680, 687, 705, 728, 754, 803, 818, 824, 840, 863, 901, 937, 946, 972 and 991. The fns inside impl Agent blocks and mod tests are indented and excluded. I did not edit anything.', 'The answer is 16.']
- T3 g sonnet 1: missing ['src/agent/mod.rs 36']; extra ['src/agent/mod.rs 37']
- E2 g sonnet 3: missing []; extra ['(a) Largest impl Agent block: the block starting at line 1029 has 31 functions at the first nesting level. The other impl Agent blocks have 15, 15, 7, 4 and 4.', '(b) Spans: a span runs from the fn line to the closing } in column 0. Of the 16 top-level free functions, these four exceed 25 lines. The next longest, workspace_member_id, spans 21.', 'File counts: each is the number of src/ files other than src/agent/mod.rs that mention the name as a whole word (grep -rlw).']
- E2 g sonnet 2: missing ['existing_project_dir 44 3', 'pin_resolution_refusal 36 3', 'project_security_config_with 34 0']; extra ['File counts: Each count is the number of .rs files under src/, other than src/agent/mod.rs, with a whole-word match of the name.', 'I measured these by running a script over src/agent/mod.rs. I did not use the symbols tools.', 'Impl blocks: There are six impl Agent blocks. The one at line 1029 (lines 1029–2054) has the most functions, 31. The others have 15, 7, 4, 4 and 15.']
- B1 g sonnet 1: missing ['src/lsp/client.rs 13']; extra ['src/lsp/client.rs 14']
- B1 g sonnet 2: missing ['src/lsp/client.rs 13']; extra ['src/lsp/client.rs 14']
- B1 g sonnet 3: missing ['src/lsp/client.rs 13']; extra ['src/lsp/client.rs 14']
- B1 d sonnet 3: missing ['src/lsp/client.rs 13', 'src/lsp/init_options.rs 8', 'src/lsp/manager.rs 24']; extra ['src/lsp/client.rs 4', 'src/lsp/init_options.rs 5', 'src/lsp/manager.rs 10']
- B1 g haiku 2: missing ['src/lsp/client.rs 13', 'src/lsp/init_options.rs 8', 'src/lsp/manager.rs 24']; extra ['src/lsp/client.rs 4', 'src/lsp/init_options.rs 5', 'src/lsp/manager.rs 10']
