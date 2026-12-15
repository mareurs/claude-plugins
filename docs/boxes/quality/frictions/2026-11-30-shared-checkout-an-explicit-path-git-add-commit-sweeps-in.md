---
kind: entry
status: fixed-verified
title: 'shared checkout: an explicit-path git add/commit sweeps in the uncommitted edits of a peer session in the same file'
closed: 2026-12-15
created: 2026-11-30
entry_kind: friction
friction_kind: other
log:
- '2026-11-30 inbox created codescout:3a1a894d-c9a1-4b30-8b14-d4ffdf87ea08'
- '2026-12-15 inbox -> fixed-verified codescout:02d13af3-f848-4eb0-b0c8-f880594cbccf'
session: 3a1a894d-c9a1-4b30-8b14-d4ffdf87ea08
severity: low
status_since: 2026-12-15
tool: git
---

**Evidence:** 2026-11-30, session claude-plugins-40 (box tool). The implementer staged codescout-companion/hooks/register.ts by explicit path for commit 58270418; the file held another session's uncommitted pageBuffer change (register.ts about lines 110-133 and 727-735). The peer then committed only its tests (4c87cc30). HEAD carried the peer's implementation inside the box-tool commit, with no tests at that commit; a revert or bisect of 58270418 undoes the peer's fix. Found only because the task reviewer ran `git log -S pageBuffer`.

**What the rule says:** CLAUDE.md, Git Workflow: "git add explicit paths, never -A". A path guards against other FILES, not against another session's edits of the SAME file, so the rule gives false assurance for a file that two sessions edit.

**What would have helped:** before a commit of a shared file, `git diff <path>` to see hunks the committing session did not write (the implementer prompt of the review loop has no such step), or `git add -p`. The review package caught it only after the fact.

**Cost:** one extra review finding, a notice to the peer (session-bridge notice 456), and a standing note that 58270418 cannot be reverted alone.

## Closed

CLAUDE.md, Git Workflow, now says: an explicit path does not guard against a peer edit of the same file; run git diff <path> before you commit a file a peer may touch, and use git add -p for hunks you did not write. Not measured: whether sessions follow it.
