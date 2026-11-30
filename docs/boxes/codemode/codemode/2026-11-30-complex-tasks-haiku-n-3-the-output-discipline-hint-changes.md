---
kind: entry
status: open
title: 'Complex tasks, Haiku n=3: the output-discipline hint changes nothing; the redirect fix holds, but a cut output a script does not check still gives a wrong count once in 18'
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

Haiku subagents, three tasks over a pinned commit, control arm and hint arm (the REPL output discipline paragraph), n=3 per cell, 2026-11-30, with the redirect fix 28210ed5 live. X2: git history of register.ts since 2026-11-24 (commit count, lines inserted, the two largest commits). X4: every .md under docs/boxes with "subagent" (files, the 3 boxes with most, matching lines). X6: both questions in one prompt.

| task, arm | scripts | input tokens, K | correct |
|---|---|---|---|
| X2 control | 2, 3, 1 (mean 2.0) | 127, 180, 79 (mean 129) | 2/3 |
| X2 hint | 3, 2, 2 (mean 2.3) | 171, 123, 125 (mean 140) | 2/3 |
| X4 control | 7, 7, 2 (mean 5.3) | 408, 333, 129 (mean 290) | 3/3 |
| X4 hint | 8, 3, 7 (mean 6.0) | 360, 179, 380 (mean 306) | 3/3 |
| X6 control | 4, 5, 5 (mean 4.7) | 247, 297, 306 (mean 283) | 3/3 |
| X6 hint | 3, 7, 5 (mean 5.0) | 197, 333, 285 (mean 272) | 2/3 |

- The hint changes nothing on the longer tasks either: the means differ by 5 to 8 percent in both directions, inside the spread of the cells.
- No script result carried the old envelope signature (lines: 7, total: 0) and no call was refused for pending_ack. The fix holds on tasks it was not tuned on.
- A result with the new "[output cut: ...]" note appeared in 12 of 18 runs (6 of 6 on X4, 6 of 6 on X6, 0 of 6 on X2): any task that reads many files or lists many paths through $ hits the cut.
- Of the 3 wrong answers, 2 come from the task: the history holds a merge commit (5bc39bf3) that git log --numstat prints no rows for, so one run counted 20 commits and another counted its 2 inserted lines (858). The third (X6 hint, run 1: files 6 where the truth is 44) is a cut that the script did not notice: its refused block lists the head of the docs/boxes file list, and the script went on with it. I did not read the script's variable, so "the cut list caused it" is inferred from the refused text, not measured.

Open: a script that calls $ with .nothrow() ignores the exit code, so the error of a cut output reaches it as one last line of text, and a script that splits and counts that text goes on with the head. Ways to close it: return the whole output to a script (page the buffer inside the redirect, or run the command for a script without codescout, which skips its dangerous-command check and is a policy choice), or leave it as the note.
