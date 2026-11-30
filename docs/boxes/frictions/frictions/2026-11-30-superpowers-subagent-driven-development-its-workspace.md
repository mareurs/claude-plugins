---
kind: entry
status: inbox
title: 'superpowers subagent-driven-development: its workspace .superpowers/ is not gitignored in this repository'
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

**Evidence:** 2026-11-30. `bash <superpowers>/scripts/sdd-workspace <plan>` printed <project>/.superpowers/sdd/<plan>; `git check-ignore -q .superpowers` said it is NOT ignored and the folder showed in `git status`. The scratch folder holds briefs, reports, review diffs and a ledger; a peer session's `git add` or a sweep commit could take it.

**What I did:** `echo /.superpowers/ >> .git/info/exclude`, which holds for this clone only. Older plan folders under `.superpowers/sdd/` (for example 2026-10-13-effort-routing-first-rule) already sit in the working tree, so they were handled some other way or never ignored.

**What would have helped:** a committed line `/.superpowers/` in this repository's `.gitignore`: the skill calls the workspace "git-ignored scratch", which is true only where the repository already ignores it.

**Cost:** one extra step and a local-only fix; a clone without the exclude line can commit the workspace.
