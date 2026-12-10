---
kind: entry
status: inbox
title: 'shared checkout: an explicit-path git add/commit sweeps in the uncommitted edits of a peer session in the same file'
created: 2026-11-30
entry_kind: friction
friction_kind: other
log:
- '2026-11-30 inbox created codescout:3a1a894d-c9a1-4b30-8b14-d4ffdf87ea08'
session: 3a1a894d-c9a1-4b30-8b14-d4ffdf87ea08
severity: low
status_since: 2026-11-30
tool: git
---

**Evidence:** 2026-11-30, session claude-plugins-40 (box tool). The implementer staged codescout-companion/hooks/register.ts by explicit path for commit 58270418; the file held another session's uncommitted pageBuffer change (register.ts about lines 110-133 and 727-735). The peer then committed only its tests (4c87cc30). HEAD carried the peer's implementation inside the box-tool commit, with no tests at that commit; a revert or bisect of 58270418 undoes the peer's fix. Found only because the task reviewer ran `git log -S pageBuffer`.

**What the rule says:** CLAUDE.md, Git Workflow: "git add explicit paths, never -A". A path guards against other FILES, not against another session's edits of the SAME file, so the rule gives false assurance for a file that two sessions edit.

**What would have helped:** before a commit of a shared file, `git diff <path>` to see hunks the committing session did not write (the implementer prompt of the review loop has no such step), or `git add -p`. The review package caught it only after the fact.

**Cost:** one extra review finding, a notice to the peer (session-bridge notice 456), and a standing note that 58270418 cannot be reverted alone.
