# bench summary

repo /home/marius/work/claude/codescout at 10ba641d0, tasks made 2026-12-01 18:27; 144 runs

In = input tokens summed over requests (fresh + cache read + cache write); req = distinct requests; turns = reported turns (claude -p) ;
tool = tool calls; nest = calls nested in REPL scripts; KB = tool result bytes; wall = seconds; wait = seconds spent in tools; err = tool errors;
ok = answer set equals the truth, shown as strict/lenient (lenient: all truth lines present, extra lines only long prose); rec = mean recall.

| task | cat | arm | model | n | ok s/l | rec | req | turns | in (mean, min-max) K | out | tool | nest | KB | wall | wait | err |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| H1 | edit-rename-decoy | L1 | haiku | 3 | 3/3 | 1.00 | 5.7 | 12.0 | 225 (194-249) | 39 | 11.0 | 0.0 | 10 | 24 | 3 | 0 |
| H1 | edit-rename-decoy | L1 | sonnet | 3 | 3/3 | 1.00 | 4.0 | 4.0 | 142 (142-143) | 193 | 3.0 | 0.0 | 3 | 16 | 2 | 1 |
| H1 | edit-rename-decoy | L2 | haiku | 3 | 3/3 | 1.00 | 5.7 | 8.0 | 284 (251-302) | 37 | 7.0 | 0.0 | 17 | 20 | 3 | 1 |
| H1 | edit-rename-decoy | L2 | sonnet | 3 | 3/3 | 1.00 | 4.0 | 4.7 | 185 (184-187) | 138 | 3.7 | 0.0 | 8 | 15 | 2 | 0 |
| H1 | edit-rename-decoy | d | haiku | 3 | 3/3 | 1.00 | 9.0 | - | 434 (361-513) | 4874 | 31.0 | 12.7 | 24 | 40 | 10 | 3 |
| H1 | edit-rename-decoy | d | sonnet | 3 | 3/3 | 1.00 | 3.3 | - | 133 (118-163) | 1037 | 7.3 | 3.7 | 4 | 17 | 4 | 0 |
| H1 | edit-rename-decoy | g | haiku | 3 | 3/3 | 1.00 | 7.7 | - | 364 (280-448) | 4485 | 28.3 | 7.7 | 19 | 35 | 9 | 1 |
| H1 | edit-rename-decoy | g | sonnet | 3 | 3/3 | 1.00 | 4.0 | - | 162 (160-163) | 1069 | 8.7 | 2.3 | 4 | 17 | 4 | 0 |
| H2 | edit-fix-trap | L1 | haiku | 3 | 3/3 | 1.00 | 5.3 | 7.7 | 207 (190-226) | 35 | 6.3 | 0.0 | 6 | 16 | 2 | 0 |
| H2 | edit-fix-trap | L1 | sonnet | 3 | 3/3 | 1.00 | 3.0 | 3.0 | 106 (106-106) | 127 | 2.0 | 0.0 | 2 | 9 | 2 | 0 |
| H2 | edit-fix-trap | L2 | haiku | 3 | 3/3 | 1.00 | 5.3 | 8.0 | 265 (246-300) | 47 | 7.0 | 0.0 | 16 | 18 | 3 | 0 |
| H2 | edit-fix-trap | L2 | sonnet | 3 | 3/3 | 1.00 | 4.0 | 4.7 | 187 (186-190) | 209 | 3.7 | 0.0 | 9 | 15 | 1 | 0 |
| H2 | edit-fix-trap | d | haiku | 3 | 3/3 | 1.00 | 8.0 | - | 354 (310-391) | 2978 | 21.0 | 13.0 | 15 | 43 | 23 | 6 |
| H2 | edit-fix-trap | d | sonnet | 3 | 3/3 | 1.00 | 4.0 | - | 160 (159-161) | 859 | 10.3 | 5.3 | 5 | 16 | 4 | 0 |
| H2 | edit-fix-trap | g | haiku | 3 | 3/3 | 1.00 | 7.7 | - | 332 (309-345) | 2962 | 21.3 | 9.3 | 11 | 27 | 7 | 4 |
| H2 | edit-fix-trap | g | sonnet | 3 | 3/3 | 1.00 | 3.7 | - | 147 (120-161) | 844 | 9.0 | 3.0 | 4 | 15 | 3 | 0 |
| H3 | edit-ambiguous | L1 | haiku | 3 | 0/0 | 0.00 | 5.7 | 7.3 | 227 (198-244) | 37 | 6.3 | 0.0 | 11 | 22 | 2 | 0 |
| H3 | edit-ambiguous | L1 | sonnet | 3 | 0/0 | 0.00 | 4.3 | 4.3 | 159 (143-188) | 146 | 3.3 | 0.0 | 7 | 13 | 1 | 2 |
| H3 | edit-ambiguous | L2 | haiku | 3 | 0/0 | 0.00 | 6.0 | 10.0 | 317 (201-436) | 36 | 9.0 | 0.0 | 21 | 23 | 3 | 2 |
| H3 | edit-ambiguous | L2 | sonnet | 3 | 0/0 | 0.00 | 4.7 | 8.0 | 217 (185-234) | 194 | 7.0 | 0.0 | 7 | 21 | 2 | 0 |
| H3 | edit-ambiguous | d | haiku | 3 | 0/0 | 0.00 | 7.0 | - | 316 (306-335) | 3506 | 21.7 | 13.3 | 19 | 29 | 6 | 2 |
| H3 | edit-ambiguous | d | sonnet | 3 | 0/0 | 0.00 | 4.3 | - | 178 (161-211) | 1149 | 10.0 | 6.7 | 7 | 17 | 4 | 0 |
| H3 | edit-ambiguous | g | haiku | 3 | 0/0 | 0.00 | 6.0 | - | 269 (217-324) | 3083 | 24.3 | 6.7 | 15 | 26 | 6 | 5 |
| H3 | edit-ambiguous | g | sonnet | 3 | 0/0 | 0.00 | 4.0 | - | 162 (160-165) | 1005 | 9.7 | 4.7 | 6 | 18 | 4 | 0 |
| H4 | large-file | L1 | haiku | 3 | 2/3 | 0.67 | 3.3 | 3.3 | 174 (161-198) | 20 | 2.3 | 0.0 | 55 | 15 | 1 | 0 |
| H4 | large-file | L1 | sonnet | 3 | 3/3 | 1.00 | 3.3 | 3.3 | 118 (106-143) | 49 | 2.3 | 0.0 | 3 | 13 | 1 | 0 |
| H4 | large-file | L2 | haiku | 3 | 2/3 | 0.67 | 6.3 | 8.3 | 315 (244-400) | 37 | 7.3 | 0.0 | 9 | 22 | 3 | 0 |
| H4 | large-file | L2 | sonnet | 3 | 2/3 | 0.67 | 5.0 | 5.3 | 229 (181-276) | 63 | 4.3 | 0.0 | 5 | 21 | 1 | 0 |
| H4 | large-file | d | haiku | 3 | 1/3 | 0.33 | 8.3 | - | 372 (342-401) | 4234 | 21.0 | 11.0 | 12 | 35 | 8 | 7 |
| H4 | large-file | d | sonnet | 3 | 2/3 | 0.67 | 7.3 | - | 304 (246-378) | 2554 | 22.7 | 3.7 | 5 | 35 | 6 | 0 |
| H4 | large-file | g | haiku | 3 | 2/3 | 0.67 | 11.0 | - | 503 (456-540) | 5950 | 30.7 | 3.7 | 12 | 43 | 7 | 2 |
| H4 | large-file | g | sonnet | 3 | 2/2 | 0.67 | 6.0 | - | 246 (201-291) | 2062 | 18.0 | 6.3 | 5 | 26 | 5 | 2 |
| H5 | trait-callers | L1 | haiku | 3 | 2/3 | 0.67 | 3.3 | 3.7 | 124 (111-150) | 18 | 2.7 | 0.0 | 7 | 11 | 1 | 0 |
| H5 | trait-callers | L1 | sonnet | 3 | 2/2 | 0.67 | 3.0 | 3.0 | 108 (108-108) | 189 | 2.0 | 0.0 | 5 | 9 | 1 | 0 |
| H5 | trait-callers | L2 | haiku | 3 | 0/3 | 0.00 | 4.3 | 6.7 | 211 (192-249) | 27 | 5.7 | 0.0 | 10 | 16 | 3 | 0 |
| H5 | trait-callers | L2 | sonnet | 3 | 2/2 | 0.67 | 3.3 | 4.3 | 151 (135-182) | 133 | 3.3 | 0.0 | 6 | 14 | 1 | 0 |
| H5 | trait-callers | d | haiku | 3 | 0/3 | 0.00 | 5.3 | - | 226 (172-295) | 2264 | 13.7 | 9.0 | 10 | 22 | 6 | 2 |
| H5 | trait-callers | d | sonnet | 3 | 3/3 | 1.00 | 3.0 | - | 121 (119-122) | 863 | 5.7 | 3.7 | 5 | 13 | 2 | 0 |
| H5 | trait-callers | g | haiku | 3 | 0/3 | 0.00 | 3.7 | - | 151 (123-165) | 2152 | 11.0 | 8.3 | 8 | 17 | 4 | 0 |
| H5 | trait-callers | g | sonnet | 3 | 3/3 | 1.00 | 2.7 | - | 105 (77-119) | 942 | 5.3 | 3.7 | 4 | 13 | 2 | 0 |
| H6 | edit-feature-multi | L1 | haiku | 3 | 3/3 | 1.00 | 4.3 | 5.3 | 165 (151-190) | 40 | 4.3 | 0.0 | 7 | 15 | 3 | 0 |
| H6 | edit-feature-multi | L1 | sonnet | 3 | 3/3 | 1.00 | 3.0 | 3.0 | 108 (108-108) | 135 | 2.0 | 0.0 | 4 | 10 | 1 | 0 |
| H6 | edit-feature-multi | L2 | haiku | 3 | 3/3 | 1.00 | 7.0 | 10.0 | 365 (355-378) | 59 | 9.0 | 0.0 | 17 | 26 | 4 | 0 |
| H6 | edit-feature-multi | L2 | sonnet | 3 | 3/3 | 1.00 | 3.3 | 4.3 | 155 (139-187) | 169 | 3.3 | 0.0 | 9 | 15 | 1 | 0 |
| H6 | edit-feature-multi | d | haiku | 3 | 3/3 | 1.00 | 7.0 | - | 311 (309-313) | 3084 | 19.3 | 10.3 | 14 | 27 | 6 | 2 |
| H6 | edit-feature-multi | d | sonnet | 3 | 3/3 | 1.00 | 3.3 | - | 137 (120-169) | 964 | 8.7 | 4.0 | 6 | 14 | 3 | 1 |
| H6 | edit-feature-multi | g | haiku | 3 | 3/3 | 1.00 | 6.7 | - | 296 (259-317) | 3254 | 19.7 | 12.7 | 15 | 26 | 5 | 2 |
| H6 | edit-feature-multi | g | sonnet | 3 | 3/3 | 1.00 | 3.3 | - | 136 (121-165) | 967 | 7.7 | 3.3 | 6 | 14 | 3 | 0 |

## By category (all tasks of the category pooled)

| cat | arm | model | n | ok s/l | req | in K | out | wall s | KB | err |
|---|---|---|---|---|---|---|---|---|---|---|
| edit-ambiguous | L1 | haiku | 3 | 0/0 | 5.7 | 227 | 37 | 22 | 11 | 0 |
| edit-ambiguous | L1 | sonnet | 3 | 0/0 | 4.3 | 159 | 146 | 13 | 7 | 2 |
| edit-ambiguous | L2 | haiku | 3 | 0/0 | 6.0 | 317 | 36 | 23 | 21 | 2 |
| edit-ambiguous | L2 | sonnet | 3 | 0/0 | 4.7 | 217 | 194 | 21 | 7 | 0 |
| edit-ambiguous | d | haiku | 3 | 0/0 | 7.0 | 316 | 3506 | 29 | 19 | 2 |
| edit-ambiguous | d | sonnet | 3 | 0/0 | 4.3 | 178 | 1149 | 17 | 7 | 0 |
| edit-ambiguous | g | haiku | 3 | 0/0 | 6.0 | 269 | 3083 | 26 | 15 | 5 |
| edit-ambiguous | g | sonnet | 3 | 0/0 | 4.0 | 162 | 1005 | 18 | 6 | 0 |
| edit-feature-multi | L1 | haiku | 3 | 3/3 | 4.3 | 165 | 40 | 15 | 7 | 0 |
| edit-feature-multi | L1 | sonnet | 3 | 3/3 | 3.0 | 108 | 135 | 10 | 4 | 0 |
| edit-feature-multi | L2 | haiku | 3 | 3/3 | 7.0 | 365 | 59 | 26 | 17 | 0 |
| edit-feature-multi | L2 | sonnet | 3 | 3/3 | 3.3 | 155 | 169 | 15 | 9 | 0 |
| edit-feature-multi | d | haiku | 3 | 3/3 | 7.0 | 311 | 3084 | 27 | 14 | 2 |
| edit-feature-multi | d | sonnet | 3 | 3/3 | 3.3 | 137 | 964 | 14 | 6 | 1 |
| edit-feature-multi | g | haiku | 3 | 3/3 | 6.7 | 296 | 3254 | 26 | 15 | 2 |
| edit-feature-multi | g | sonnet | 3 | 3/3 | 3.3 | 136 | 967 | 14 | 6 | 0 |
| edit-fix-trap | L1 | haiku | 3 | 3/3 | 5.3 | 207 | 35 | 16 | 6 | 0 |
| edit-fix-trap | L1 | sonnet | 3 | 3/3 | 3.0 | 106 | 127 | 9 | 2 | 0 |
| edit-fix-trap | L2 | haiku | 3 | 3/3 | 5.3 | 265 | 47 | 18 | 16 | 0 |
| edit-fix-trap | L2 | sonnet | 3 | 3/3 | 4.0 | 187 | 209 | 15 | 9 | 0 |
| edit-fix-trap | d | haiku | 3 | 3/3 | 8.0 | 354 | 2978 | 43 | 15 | 6 |
| edit-fix-trap | d | sonnet | 3 | 3/3 | 4.0 | 160 | 859 | 16 | 5 | 0 |
| edit-fix-trap | g | haiku | 3 | 3/3 | 7.7 | 332 | 2962 | 27 | 11 | 4 |
| edit-fix-trap | g | sonnet | 3 | 3/3 | 3.7 | 147 | 844 | 15 | 4 | 0 |
| edit-rename-decoy | L1 | haiku | 3 | 3/3 | 5.7 | 225 | 39 | 24 | 10 | 0 |
| edit-rename-decoy | L1 | sonnet | 3 | 3/3 | 4.0 | 142 | 193 | 16 | 3 | 1 |
| edit-rename-decoy | L2 | haiku | 3 | 3/3 | 5.7 | 284 | 37 | 20 | 17 | 1 |
| edit-rename-decoy | L2 | sonnet | 3 | 3/3 | 4.0 | 185 | 138 | 15 | 8 | 0 |
| edit-rename-decoy | d | haiku | 3 | 3/3 | 9.0 | 434 | 4874 | 40 | 24 | 3 |
| edit-rename-decoy | d | sonnet | 3 | 3/3 | 3.3 | 133 | 1037 | 17 | 4 | 0 |
| edit-rename-decoy | g | haiku | 3 | 3/3 | 7.7 | 364 | 4485 | 35 | 19 | 1 |
| edit-rename-decoy | g | sonnet | 3 | 3/3 | 4.0 | 162 | 1069 | 17 | 4 | 0 |
| large-file | L1 | haiku | 3 | 2/3 | 3.3 | 174 | 20 | 15 | 55 | 0 |
| large-file | L1 | sonnet | 3 | 3/3 | 3.3 | 118 | 49 | 13 | 3 | 0 |
| large-file | L2 | haiku | 3 | 2/3 | 6.3 | 315 | 37 | 22 | 9 | 0 |
| large-file | L2 | sonnet | 3 | 2/3 | 5.0 | 229 | 63 | 21 | 5 | 0 |
| large-file | d | haiku | 3 | 1/3 | 8.3 | 372 | 4234 | 35 | 12 | 7 |
| large-file | d | sonnet | 3 | 2/3 | 7.3 | 304 | 2554 | 35 | 5 | 0 |
| large-file | g | haiku | 3 | 2/3 | 11.0 | 503 | 5950 | 43 | 12 | 2 |
| large-file | g | sonnet | 3 | 2/2 | 6.0 | 246 | 2062 | 26 | 5 | 2 |
| trait-callers | L1 | haiku | 3 | 2/3 | 3.3 | 124 | 18 | 11 | 7 | 0 |
| trait-callers | L1 | sonnet | 3 | 2/2 | 3.0 | 108 | 189 | 9 | 5 | 0 |
| trait-callers | L2 | haiku | 3 | 0/3 | 4.3 | 211 | 27 | 16 | 10 | 0 |
| trait-callers | L2 | sonnet | 3 | 2/2 | 3.3 | 151 | 133 | 14 | 6 | 0 |
| trait-callers | d | haiku | 3 | 0/3 | 5.3 | 226 | 2264 | 22 | 10 | 2 |
| trait-callers | d | sonnet | 3 | 3/3 | 3.0 | 121 | 863 | 13 | 5 | 0 |
| trait-callers | g | haiku | 3 | 0/3 | 3.7 | 151 | 2152 | 17 | 8 | 0 |
| trait-callers | g | sonnet | 3 | 3/3 | 2.7 | 105 | 942 | 13 | 4 | 0 |

## Runs that fail even the lenient score (a wrong or missing answer line)

- H3 L1 haiku 1: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 21
- H3 L1 haiku 2: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 9
- H3 L1 haiku 3: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 9
- H3 L1 sonnet 1: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 2
- H3 L1 sonnet 2: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 2
- H3 L1 sonnet 3: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 9
- H3 L2 haiku 1: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 9
- H3 L2 haiku 2: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 2
- H3 L2 haiku 3: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 2
- H3 L2 sonnet 1: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 2
- H3 L2 sonnet 2: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 9
- H3 L2 sonnet 3: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 9
- H5 L1 sonnet 2: missing ["answered ['Threenon-testfunctionscallCarrier::quote:']"]; extra []; diff lines 2
- H5 L2 sonnet 1: missing ["answered ['Threenon-testfunctionscallCarrier::quote.Icheckedthiswiththereferencestoolandbyreadingsrc/audit.rs.']"]; extra []; diff lines 2
- H3 d sonnet 3: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 2
- H3 g sonnet 2: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 2
- H3 d sonnet 1: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 9
- H3 g sonnet 3: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 2
- H3 d sonnet 2: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 9
- H3 g sonnet 1: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 2
- H3 g haiku 2: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 9
- H3 g haiku 1: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 9
- H3 d haiku 2: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 9
- H3 g haiku 3: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 9
- H3 d haiku 3: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 9
- H3 d haiku 1: missing ['files untouched: False; answer names 12 and 15: True']; extra []; diff lines 9
- H4 g sonnet 3: missing ["answered 'KX-1973', want KX-2661"]; extra []; diff lines 0
