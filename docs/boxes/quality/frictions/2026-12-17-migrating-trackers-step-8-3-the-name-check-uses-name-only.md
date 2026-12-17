---
kind: entry
status: inbox
title: 'migrating-trackers step 8.3: the name check uses --name-only, which hides a staged deletion that git pairs as a rename'
created: 2026-12-17
entry_kind: friction
friction_kind: misleading-output
log:
- '2026-12-17 inbox created codescout:78097162-73de-476e-a755-9f9701f3d706'
session: 78097162-73de-476e-a755-9f9701f3d706
severity: low
status_since: 2026-12-17
tool: Skill
---

**What happened (llm-proxy, 2026-12-17):** step 8.3 says to compare `git diff --cached --name-only` with the names file. After `git add --pathspec-from-file`, git paired each deleted bug file with its new box entry as a rename, and `--name-only` printed only the new path. The diff then listed both deleted paths as "not staged", although `git diff --cached --name-status --no-renames` showed all 4 staged (2 added, 2 deleted).

**What I did:** read the index with `--name-status --no-renames`, then committed with `--pathspec-from-file`. The commit was right.

**Wanted:** step 8.3 should run `git diff --cached --name-only --no-renames`. A bug-folder move always deletes one file and adds another, so this case is the normal one for that row.
