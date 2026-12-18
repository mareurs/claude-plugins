---
kind: entry
status: fixed-verified
title: 'migrating-trackers step 8.3: the name check uses --name-only, which hides a staged deletion that git pairs as a rename'
closed: 2026-12-18
created: 2026-12-17
entry_kind: friction
friction_kind: misleading-output
log:
- '2026-12-17 inbox created codescout:78097162-73de-476e-a755-9f9701f3d706'
- '2026-12-18 inbox -> fixed-verified codescout:anonymous'
session: 78097162-73de-476e-a755-9f9701f3d706
severity: low
status_since: 2026-12-18
tool: Skill
---

**What happened (llm-proxy, 2026-12-17):** step 8.3 says to compare `git diff --cached --name-only` with the names file. After `git add --pathspec-from-file`, git paired each deleted bug file with its new box entry as a rename, and `--name-only` printed only the new path. The diff then listed both deleted paths as "not staged", although `git diff --cached --name-status --no-renames` showed all 4 staged (2 added, 2 deleted).

**What I did:** read the index with `--name-status --no-renames`, then committed with `--pathspec-from-file`. The commit was right.

**Wanted:** step 8.3 should run `git diff --cached --name-only --no-renames`. A bug-folder move always deletes one file and adds another, so this case is the normal one for that row.

## Closed

Fixed in 3f3159c098e7f8a4ec14eaf4475f8006cfe057d5. Step 8.3 uses `--no-renames` when listing staged paths.

Verified on 2026-12-18 in an isolated Git repository via `bash codescout-companion/skills/migrating-trackers/migrating-trackers.test.sh`. With rename detection enabled, Git identified the staged deletion and addition as one `R100` rename. The old Step 8.3 command omitted `old.md`; the new command reports both paths and matches the names file. The suite finished with 218 passing checks and zero failures.
