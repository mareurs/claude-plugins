---
kind: entry
status: open
title: sdd 3.0.5 appears in the install records of .claude and .claude-albert, a version no commit of the repository holds
created: 2026-11-30
entry_kind: bug
log:
- '2026-11-30 open created codescout:65f4efc9-996a-49f3-9784-e26d6f6f0011'
status_since: 2026-11-30
---

**Summary:** the install records of ~/.claude and ~/.claude-albert (scope=local, projectPath=this repository) pinned sdd 3.0.5, while plugin.json at HEAD holds 3.0.4. check-profile-parity.sh failed with 2 STALE rows and pre-push-guard.sh would block a push.

**Symptom:** STALE: sdd in /home/marius/.claude — element [0] (scope=local, projectPath=/home/marius/work/claude/claude-plugins) records 3.0.5, canonical is 3.0.4 (same row for ~/.claude-albert). Seen 2026-12-03.

**Reproduction:** copy-pasteable steps, with the output of `git rev-parse HEAD`.

**Root cause:** NOT FOUND. Measured: cache dir sdd/3.0.5 in both profiles differs from sdd/3.0.4 only in .claude-plugin/plugin.json (the version string); sdd/3.0.4 carried an .orphaned_at marker, so Claude Code treated 3.0.5 as the live install. Which action created 3.0.5 is unknown; git log -- sdd/.claude-plugin/plugin.json shows 3.0.4 as the last bump (98c9ac47).

**Evidence:** check-profile-parity.sh, 2026-12-03, before and after the repair (after: no STALE sdd row). Backups: <profile>/plugins/installed_plugins.json.bak-sdd305.

**Fix:** Workaround, 2026-12-03: in both profiles, repointed the sdd record to version 3.0.4 and installPath .../sdd/3.0.4 with jq, and removed sdd/3.0.4/.orphaned_at. The cache dirs sdd/3.0.5 are still present. No code change.

**Tests added:** none: the cause of the 3.0.5 record is not found, so there is nothing to pin.

**Recurred 2026-12-06 in ~/.claude-kat:** record pinned sdd 3.0.5 (gitCommitSha 45dab23f, the HEAD); cache dir sdd/3.0.5 created 09:51:43 local, only plugin.json (version string) differs from 3.0.4. Marketplace refresh stamps were 09:42:51-54, so timing alone does not name the refresh as the writer. Cause still NOT FOUND. Repaired as before: backup installed_plugins.json.bak-sdd305-20261206, record repointed to 3.0.4; check-profile-parity.sh: OK sdd 3.0.4 across 6 profiles. Next: run inotifywait on installed_plugins.json to catch the writer at the next recurrence.

**Second recurrence 2026-12-06 (same day):** the repair of 10:00 was undone by 13:48. After release 1.26.5 and a /reload-plugins in this session the record read 3.0.5 again, with lastUpdated 14:01:39 and gitCommitSha 16dc3d0f (HEAD at that time), cache dir sdd/3.0.5 touched 14:05:43, installed_plugins.json rewritten 14:10:06 (mode 600). Measured: of the 13 live Claude processes, only this session (cwd = this repository, profile .claude-kat) has the project of the scope=local sdd record as its cwd; the record carries projectPath = this repository. So the likely writer is the session that works in this repository, at its plugin refresh or reload. NOT proven: no tool here names the writing pid. A test that would prove it: repair, then /reload-plugins in the one session whose cwd is this repository, and read the record.

**Resume:** Find what wrote 3.0.5 (a manual install or update in those two profiles, 2026-11-30 or later). If it recurs, run check-profile-parity.sh and keep the .bak-sdd305 files until then.

**2026-12-06, third recurrence in `.claude-kat`; the reload test proved nothing.** After the repair of 14:10 and a `/reload-plugins` in the session whose cwd is this repository, the record was 3.0.4 (file written 14:18:10). At 16:47:18 the file was written again with the old element (`version` 3.0.5, `lastUpdated` 2026-12-06T12:01:39.670Z, `gitCommitSha` 16dc3d0f, `scope` local, `projectPath` this repository). The 12:01Z stamp is the one the earlier reload wrote, so a process that kept that element in memory saved it back. A peer's buddy release (commit c409f82d at 16:21) is not the writer: it came 26 minutes earlier. Still open: which process holds the stale element.

**2026-12-08 check:** check-profile-parity.sh reports 5 STALE rows for sdd (3.0.5 against canonical 3.0.4): .claude (1), .claude-kat (1), .claude-stef (3 elements, two of them in the wt-companion-mod worktree paths). .claude-albert is clean now. Cause still NOT FOUND; the stale element is not limited to this repository's projectPath.
