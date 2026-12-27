---
kind: entry
status: open
title: 'Buddy: after a compaction, send the reconnaissance skill again, or leave it to Claude Code?'
created: 2026-12-27
entry_kind: question
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 edited:topics codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
status_since: 2026-12-27
topics:
- hooks
---

**Question for the operator.** buddy sends the body of the reconnaissance skill (8,403 characters) again after a compaction, when the session had loaded it (CLAUDE.md § buddy: "reconnaissance kept"). Options:
1. **Nothing in Claude Code (proposed, after one live check).** Claude Code re-attaches each invoked skill itself: first 5,000 tokens each, 25,000 in all, newest first (skills docs, read 2026-12-27). Of 71 compactions recorded in `buddy/tests/test_reload.py`, it was there in 41, complete each time; buddy's block is then a second copy and a forced first line.
2. **Keep.** Covers a skill that newer ones pushed out.
3. **A pointer.** Cheap, but it advises a skill, which [[2026-12-26-keep-only-the-hook-hints-that-report-state]] deletes.

**Why not at once:** 30 of the 71 lacked the skill and nobody knows why; the spec of `compact-skill-filter` says its probe did not find reconnaissance in `invoked_skills`. OpenCode and Codex are not checked: keep the block there.

**A yes starts:** a live compaction in a throwaway project (a few model calls); if the skill comes back, the block goes for Claude Code with its renderer and cap, and CLAUDE.md § buddy changes.

**Revisit when:** a session that loaded it lacks it after a compaction. **Confidence:** medium-high for the docs, medium for the 30.
