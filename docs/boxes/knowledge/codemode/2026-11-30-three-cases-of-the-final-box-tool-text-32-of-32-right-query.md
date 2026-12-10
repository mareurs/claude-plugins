---
kind: entry
status: open
title: 'Three cases of the final box tool text: 32 of 32 right, query and status filters used, but no run read the note field because the result shape of the brief does not list it'
created: 2026-11-30
entry_kind: fact
log:
- '2026-11-30 open created codescout:4aeeff76-6307-4a32-9bea-c0cf4ee12151'
source: claude-plugins-b9 2026-11-30
status_since: 2026-11-30
topics:
- codemode
- box-tool
- measurement
---

**What:** On the final text of the box tool (07530665) three questions that the B2 and B3 runs did not reach, 32 neutral-prompt runs on Haiku and Sonnet: 32 of 32 right, the tool used in 30 of 30 runs on the three questions and in 0 of 2 on the grep count; but no run read the note field of an unknown status, because the result shape of the brief does not list it.

**Checked by:** 32 subagent runs, 2026-11-30 13:55 to 13:57, after /reload-plugins with HEAD 07530665 live (an unknown status returned total 0 and a note naming the present statuses when checked first). Neutral prompt, brief only from the agent.spawn hook (present in every run), Haiku 5.5 and Sonnet 5.5, random order, one question per run, descriptions W<question><h|s><i>. Questions: C1 "How many open entries does the box bugs hold?"; C2 "Which entries of the box knowledge/codemode mention the phrase agent.spawn in their body? Give the number."; C3 "How many entries of the box bugs have the status closed?"; B4 the grep count of the spec. n=5 per cell for C1 to C3, n=1 per model for B4, as asked by the session that built the tool. Truth computed from the entry files at the start and at the end (unchanged): C1 11, C2 4 (the files and codescout box find agree), C3 0, B4 3. Same counting as [[2026-11-30-the-final-text-of-the-box-tool-07530665-b2-and-b3-19-of-20]]. This entry itself mentions the phrase, so a later C2 has a larger truth.

**Why it matters:** these were the three cases the earlier waves could not test (counting one status without a default limit, query, a status that does not exist).

| question | Haiku | Sonnet |
|---|---|---|
| C1 open entries of bugs | 2.6 req, 101K, 5/5 right | 2.0 req, 75K, 5/5 |
| C2 phrase search with query | 4.4 req, 187K, 5/5 | 3.0 req, 120K, 5/5 |
| C3 status that does not exist | 3.0 req, 118K, 5/5 | 3.0 req, 117K, 5/5 |
| B4 grep count (n=1) | 2.0 req, 76K, right, tool not used | 2.0 req, 76K, right, tool not used |

- **C1.** No run relied on the default limit of 20: all 10 passed a limit (1, 100, 200 or 500) or a status. Four of the 5 Haiku runs asked for status open with limit 1 and read total (11, the count of that status); 3 of them checked with a second call over the whole box and 1 trusted the total alone (76K). All 5 Sonnet runs fetched the whole box with limit 500 and counted in JavaScript (75K). Total counting every status did not mislead anyone, because each run either passed status or a large limit.
- **C2.** query was used in 10 of 10 runs with the exact phrase and returned the 4 entries (9 runs with box knowledge/codemode, 1 with box codemode). The cost is in the checks after it: WC2h1 probed 7 status names one call at a time (121K), WC2h3 searched the word spawn as well (260K, 5 scripts), WC2h2 read the entry files one by one after the first call (313K, 7 scripts, 103 nested calls). Without such a check the run costs 120K.
- **C3.** All 10 runs first called the tool with status closed and limit 1 and logged total, shown, error, failed and cut, then took a second script to fetch the whole box and count the statuses themselves, and answered 0 (10 of 10 right). None logged the note field, and none reported 0 without the second script. So the note, which names the present statuses, never led to an answer: the result shape that the brief and the description list is {total, shown, entries, cut?, failed?, error?}, without note, and the runs log the fields they were told about. The second script costs about 42K a run (76K against 118K).
- B4: the tool was not used in either run; the grep count stays with grep.
- Nothing in the tool misled a run: every answer equals the truth.

**Change the result calls for (through the implementer of the tool, not done here):** add note? to the result shape in BOX_BRIEF and in the description, with a few words on when it appears (total 0 with a status that no entry has), so that a run reads it instead of re-fetching the box.

Not covered: n=1 per model on B4, one family of questions, no control in this wave, the main agent.
