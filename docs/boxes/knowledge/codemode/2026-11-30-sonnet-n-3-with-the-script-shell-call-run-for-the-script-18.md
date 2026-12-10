---
kind: entry
status: open
title: 'Sonnet n=3 with the script shell call run for the script: 18 of 18 right, 78K when the commands are plain; compound commands fall back to run_command and cost 234-299K; the hint is not an effect'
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

**What:** <one line>

**Checked by:** <the read, the run or the version that backs it; for a question, the check that would settle it>

**Why it matters:** <one line>

Sonnet subagents, tasks X2 (git history of register.ts), X4 (docs/boxes grep) and X6 (both), control arm and hint arm, n=3 per cell, 2026-11-30 03:45, with the script shell call run for the script (64549bed, 630e0397) live. There is no "before" for Sonnet: the earlier batches were Haiku.

| task, arm | scripts | input tokens, K | nested Bash calls | results with a cut note | correct |
|---|---|---|---|---|---|
| X2 control | 2, 3, 2 (2.3) | 122, 171, 124 (139) | 4, 3, 2 | 0, 0, 0 | 3/3 |
| X2 hint | 1, 1, 1 (1.0) | 78, 78, 78 (78) | 1, 1, 1 | 0, 0, 0 | 3/3 |
| X4 control | 1, 1, 1 (1.0) | 77, 78, 78 (78) | 242, 242, 243 | 0, 0, 0 | 3/3 |
| X4 hint | 3, 1, 2 (2.0) | 125, 78, 124 (109) | 15, 242, 29 | 1, 0, 1 | 3/3 |
| X6 control | 2, 6, 6 (4.7) | 124, 299, 278 (234) | 244, 521, 17 | 0, 4, 1 | 3/3 |
| X6 hint | 1, 3, 1 (1.7) | 79, 169, 79 (109) | 243, 249, 243 | 0, 0, 0 | 3/3 |

- Sonnet answers 18 of 18 right, including the merge commit that cost Haiku two answers; it names the merge in a note.
- Where the commands are plain (git log ..., git show ..., git ls-tree ...), a run reads the 241 files in one script of about 242 nested calls and costs 78K: 11 of the 18 runs.
- The costly runs are those whose commands are compound: SC X6 r2 sent 274 of 275 commands with a pipe, a semicolon or cd && (299K, 6 scripts, 132 s, 4 cut notes); SC X6 r3 sent 8 of 10 (278K). The engine replays only a Bash call that its rules allow, and a compound command is not one, so those calls went through run_command and a long output was the error with the cut note. The three hint runs with cut notes (X4 r1, X4 r3) used a pipe to grep in 2 and 6 commands.
- The hint arm is cheaper on X2 (78 against 139) and X6 (109 against 234) and dearer on X4 (109 against 78), but the X6 gap is two control runs that wrote compound commands; with n=3 I do not read it as an effect of the hint.

Open: a script whose commands the rules do not allow still meets the cut. Paging the buffer inside the redirect would give those calls the whole output as well.
