---
kind: entry
status: done
title: 'Buddy: after a compaction, send the reconnaissance skill again, or leave it to Claude Code?'
closed: 2026-12-27
created: 2026-12-27
entry_kind: question
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 edited:topics codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 open -> done codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
status_since: 2026-12-27
topics:
- hooks
---

**Question for the operator.** buddy sends the body of the reconnaissance skill (8,403 characters) again after a compaction, when the session had loaded it (CLAUDE.md § buddy: "reconnaissance kept"). Options:
1. **Nothing in Claude Code (proposed).** Claude Code re-attaches each invoked skill itself: first 5,000 tokens each, 25,000 in all, newest first (skills docs, read 2026-12-27). Of 71 compactions recorded in `buddy/tests/test_reload.py`, it was there in 41, complete each time; buddy's block is then a second copy and a forced first line.
2. **Keep.** Covers a skill that newer ones pushed out.
3. **A pointer.** Cheap, but it advises a skill, which [[2026-12-26-keep-only-the-hook-hints-that-report-state]] deletes.

**Measured, 2026-12-27.** The doubt is settled: Claude Code brings the skill back; our own `compact-skill-filter` loses it.
- Local transcripts, 349 compactions after a load of the skill: it was back in 316. The 22 losses since 2026-12-13 all follow the same course: list rewritten by the filter, then a new process (restart or fork), skill gone (bug `compact-skill-filter: a skill it keeps is lost at the first compaction after the session restarts`). The 11 before that are not all explained: 6 had 89,000 characters or more of newer skills in the list.
- Whenever the list held the skill, its text reached the model (163 of 163 lists since 2026-12-13).
- Live, no buddy, no filter (haiku, bar 9 of 9 set before the run): back in 9 of 9 compactions, 3 of them after a restart; the model quoted its headings each time.
- Newer skills did not push it out: with 14 more skills loaded (298,000 characters in the list) it was still there. When Claude Code does leave a text out, it names the skill and asks for a reload (25 such notices since 2.1.347). So the eviction arm of the bar, "named in the notice", was never reached.

**A yes starts, in this order:** (1) the filter passes a list with an allowed skill through unchanged; (2) buddy's block goes for Claude Code, with its renderer and cap; CLAUDE.md § buddy changes. Without (1), (2) loses the skill after a restart. OpenCode and Codex keep the block: not checked.

**Revisit when:** a session that loaded it lacks it after a compaction. **Confidence:** high for Claude Code 2.1.346 to 2.1.358.

## Closed

**Answer (given for the operator, 2026-12-27: "da, în ordinea propusă"): option 1.** The filter was repaired first (`9e0ab422`), then buddy stopped sending the text in Claude Code (`d049e038`). It still sends it in Codex and OpenCode, so the renderer and the cap stay. Checked live with buddy as shipped: 3 of 3 compactions with one copy, from Claude Code. **Revisit when:** a session that loaded the skill lacks it after a compaction.
