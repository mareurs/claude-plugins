---
kind: entry
status: open
title: 'A hint that names the whole-file tool and the box CLI is ignored when the task has a cheap route: 1 of 18 and 0 of 6'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: measurement 2026-11-30
status_since: 2026-11-30
topics:
- codemode
- tools
---

**What:** <one line>

**Checked by:** <the read, the run or the version that backs it; for a question, the check that would settle it>

**Why it matters:** <one line>

A start hint that named the whole-file tool and the box CLI was ignored on three new tasks (tool called in 1 of 18 runs, box CLI in 0 of 6); the one large difference, Haiku on the unreferenced-functions task, did not come through the tool.

**Setup.** Tasks D3 (unreferenced functions of buddy/scripts), D5 (functions of one file with more than two parameters) and D8 (count and titles of box entries), Haiku and Sonnet, n=3 per cell, control against hint, same prompt (csa only). Script counts use the corrected counter (distinct ids). The tool now also returns each symbol's signature. The hint, added by a mod to every subagent prompt: file_overview returns each symbol's kind, span, signature and exact uses in one call as a JSON string; for the entries of a box run `codescout box <name> list` in run_command.

**Control, then hint (scripts, nested calls, input tokens).**

| task | model | control | hint |
|---|---|---|---|
| D3 | Haiku | 23.3, 192, 1355K | 14.3, 19, 751K |
| D3 | Sonnet | 4.7, 8.7, 251K | 5.3, 21.0, 283K |
| D5 | Haiku | 4.0, 9.0, 234K | 3.3, 7.3, 205K |
| D5 | Sonnet | 3.0, 3.7, 172K | 2.7, 4.0, 157K |
| D8 | Haiku | 3.3, 7.3, 196K | 4.0, 8.0, 231K |
| D8 | Sonnet | 2.3, 2.3, 136K | 2.0, 2.0, 121K |

**Adoption.** file_overview was called in 1 of 18 hint runs (Haiku, D5) and in none of the control runs. The box CLI was called in 0 of 6 D8 runs under the hint (and 0 of 6 in control): all runs used find and reads.

**D3 Haiku.** Control: 2 of 3 runs looped one grep or symbols call per function name (295 and 269 nested calls); hint: 0 of 3 (19, 23 and 16 calls, through Python scripts written to the shell). The hint did not lead them to the tool, so the difference is not shown to come from it; n=3 and a loop that 2 of 3 control runs entered and none of the hint runs.

**Other cells.** Sonnet cost is flat or within noise on every task (D3 hint 283K against 251K control, more nested calls: 21 against 8.7). D5 and D8 cost 2 to 4 scripts in control already, so they have nothing to save. D8's answer (56 files) was equal in all 12 runs, but a peer session adds files to this folder, so the count is not a stable truth.

**Reading.** The sentence that worked on the symbols tasks (18 of 18) does not work when the task already has a cheap route (D5, D8), or when the question is about a directory and the tool is per file (D3). The box CLI hint needs a different carrier than one more sentence. Not tested: a directory-level call, the hint worded per task, the box hint alone.
