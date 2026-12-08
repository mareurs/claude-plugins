---
kind: entry
status: open
title: sdd 3.0.5 appears in the install records of .claude and .claude-albert, a version no commit of the repository holds
created: 2026-11-30
entry_kind: bug
log:
- '2026-11-30 open created codescout:65f4efc9-996a-49f3-9784-e26d6f6f0011'
- '2026-12-08 edited:severity codescout:7e1e8036-5985-4b9b-8ddd-1812f9cf971c'
severity: medium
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

**2026-12-08 narrowing (cause still NOT FOUND; eliminated and measured):**
- No commit on any branch holds 3.0.5 (`git log --all -S'3.0.5' -- sdd/.claude-plugin/plugin.json` is empty) and no worktree's sdd says 3.0.5. Claude Code writes the version itself: `sdd/3.0.5` in .claude-kat was created in one second (15:30:40 local, every file), and `sdd/3.0.4/.orphaned_at` appeared at 15:45:29 (value 1796737529924 ms), with no command of ours touching sdd. Our scripts (bump-cache.sh, sync-profiles.sh, repoint-install-records.sh, lib-profiles.sh) name no sdd, no orphan and no 3.0.5.
- The scope=local records carry `gitCommitSha` of the HEAD at their write and `lastUpdated` at that moment: .claude-kat 12:18:30Z with 22abf517 (HEAD at the start of this session), .claude 2026-12-07T08:47:44Z with f933cc42, .claude-stef 2026-12-07T18:34:39Z with 3361e9ae. So a session whose cwd is this repository writes the element, at or near its start. In .claude-stef two more 3.0.5 elements (projectPath wt-companion-mod and wt-companion-mod/scripts/mod-probe, written 2026-11-28 13:29-13:30) predate sdd 3.0.4 on main, so 3.0.5 is older than the first bump to 3.0.4.
- This repository enables sdd per project: `.claude/settings.local.json` has `enabledPlugins: {sdd@sdd-misc-plugins: true}` (`.claude/settings.json` has none). A debug log shows sdd is loaded from `/home/marius/work/claude/claude-plugins/sdd/hooks/hooks.json`, the working tree, not from the cache.
- NOT the cause, on a copy of the clean .claude-codemode profile (paths repointed; real profile verified unchanged by md5): (1) `claude -p` started in this repository with `--debug-file`: record stays 3.0.4, no 3.0.5 dir; (2) `claude plugin update sdd@sdd-misc-plugins --scope local`: "sdd is read from its folder ... nothing to update ... already at the latest version (3.0.4)". The debug logs of the real profiles are from September, so no past event can be read.
- Still open: an interactive session start or `/reload-plugins` in this repository is the remaining candidate; print mode and the update command are cleared. A discriminating test needs a repaired record, one interactive start, and a process-level tracer (no inotifywait or fatrace on this machine; auditd not checked).
- Not repaired now: records in .claude, .claude-kat and .claude-stef are still 3.0.5, so check-profile-parity.sh still fails for sdd.

**2026-12-08 16:26 reload test, .claude-kat:** repaired the .claude-kat record only (backup installed_plugins.json.bak-sdd305-<date>, record 3.0.4, .orphaned_at removed from sdd/3.0.4; .claude and .claude-stef left stale). One `/reload-plugins` in the session whose cwd is this repository, 14 minutes later: record still 3.0.4 (file mtime is the repair, 16:12:00), no new cache dir, no .orphaned_at. So a reload alone does not write 3.0.5 (a reload from the stale state was also a no-op). Remaining candidate: a fresh interactive session start in this repository. Next: one new session start in .claude-kat, then read the record.

**2026-12-08 repair of .claude and .claude-stef:** both records repointed to 3.0.4 (installPath .../sdd/3.0.4) with jq: 1 element in .claude, 3 in .claude-stef (two in the wt-companion-mod paths). Removed sdd/3.0.4/.orphaned_at in both. Backups: <profile>/plugins/installed_plugins.json.bak-sdd305-20261208. The cache dirs sdd/3.0.5 are still present. check-profile-parity.sh: OK sdd 3.0.4 across 6 profiles. With .claude-kat repaired earlier, no profile is stale now, so the fresh-interactive-start test can run in any of them. Cause still NOT FOUND.

**2026-12-08 17:06 recurrence in .claude, about 90 minutes after the repair (new evidence):** the record of ~/.claude read 3.0.5 again. Measured: installed_plugins.json was rewritten at 17:06:51.68 with the OLD element (version 3.0.5, lastUpdated 2026-12-07T08:47:44Z, gitCommitSha f933cc42, installPath .../sdd/3.0.5), and sdd/3.0.4/.orphaned_at was re-created at 17:06:56.35. So a live process kept the old element in memory across the repair and saved it back, then marked 3.0.4 orphaned. The writer is NOT a session whose cwd is this repository: no live ~/.claude process has that cwd (cwd values are codescout, overseer, MRV-poc and scratchpad directories; the only process in this repository runs under .claude-kat). That weakens the earlier cwd hypothesis. Candidates: the 7 ~/.claude processes started before the repair (pids 294741, 1073642, 1250535, 1697561, 2233638, 3232771, 4127225). The stef records (3 elements) and kat stayed 3.0.4 at 17:07. Re-repaired .claude (backup installed_plugins.json.bak-sdd305-20261208b, .orphaned_at removed); parity OK. Not done: tracing the writer. strace is installed and ptrace_scope is 1, so attaching to the other sessions needs the owner to agree. Next: attach strace -f -e trace=rename,renameat2,openat to those pids and wait for the next write, or restart those sessions so none holds the old element.
