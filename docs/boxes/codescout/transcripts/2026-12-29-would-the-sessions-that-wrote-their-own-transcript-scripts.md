---
kind: entry
status: open
title: Would the sessions that wrote their own transcript scripts have done better with transcripts-miner? Not with session as it is; yes for counts over two weeks or more
created: 2026-12-29
entry_kind: run
log:
- '2026-12-29 open created codescout:f0c65e78-2121-4078-ae91-2c891d4c5fc0'
status_since: 2026-12-29
---

**Question:** 2026-12-26 to 2026-12-29, sessions that parsed transcripts with a script of their own: what did they ask, and would the skill have answered better?

**Command:** `tx.tool_calls(since="2026-12-26")` over all projects, calls that name a transcript path and parse it (282). Each was read by hand and put in a class. 44 were false hits.

**Numbers:** 224 scripts in 35 sessions without the skill (22 of the 35 in one other repository, 2 here), about 336,000 characters of script. One further session loaded the skill, because its brief named it: 14 scripts over `tx`.

| What they asked | Scripts |
|---|---|
| what one known session said or did, often between two times | 96 |
| events of the harness: attachments, hooks, compactions, wakes | 88 |
| how often a tool or a skill was used | 22 |
| where a phrase stands | 12 |
| tokens | 6 |

- **`session` does not answer the largest class.** It prints no text of the agent, has no time window and cuts at 160 characters. Of 68 scripts whose printed text could be compared, its text holds half or more of the lines for 14; with the agent's text, uncut, for 38. The median read of one session by file name took 0.1 s.
- **Copies are a real trap, by period.** 30% of the user and assistant records since 2026-11-17 are copies (669,000 of 2.2 million), nearly all the same session in a second profile. Since 2026-12-20 it is under 3% on every day.
- **18 of their counts, run again as written and with each record once:** 5 the same, 8 slightly off (main numbers up to 6%), 5 off by 17 to 20% (one row 28 for 17). Whether a conclusion changed was not checked.
- **Failures:** 8 of the 224 calls. The skill has little to win there.
- 11 of the 100 sessions they named have copies in two or more profiles, of different length; many scripts took the first file found.

**Scope:** Claude Code, all profiles, all projects, since 2026-12-26. Scripts of `grep` alone were not read.

**Trap:** the first count of this question (34 sessions, 0 loaded) came from a script that did not remove copies and did not read its hits. The skill's session used the private `tx._read` and `tx._agent`: `records()` gives no path and no agent, and no reader function gives the records without a `uuid` (queue events), which 7 of the scripts named.

## After the change (2026-12-29, commits 7a3104c4, ee9fd5e2, 74f58b61)

The same 68 scripts against the new `session.py`, with `--last 0`:

| Call | Half or more of the lines | Seconds, median and largest |
|---|---|---|
| the old `session` | 14 | not measured |
| default | 21 | 0.9 and 2.9 |
| `--chars 0` | 28 | 0.9 and 3.0 |
| `--chars 0 --calls` | 38 | 0.9 and 3.0 |
| `--chars 0 --results --agents` | 47 | 1.0 and 6.1 |

The output of the whole session was compared, without the window of the script, so a covered line can stand in a long output. The default prints the last 100 lines only.

**Two more traps, found in the review:** Claude Code copies a prompt into each subagent that runs (794 of 8,211 prompts of 6 days), and made-up transcripts with spaced JSON hid searches that gave a false 0 on real, compact files.
