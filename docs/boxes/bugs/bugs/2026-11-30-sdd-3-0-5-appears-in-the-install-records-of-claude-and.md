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

**Resume:** Find what wrote 3.0.5 (a manual install or update in those two profiles, 2026-11-30 or later). If it recurs, run check-profile-parity.sh and keep the .bak-sdd305 files until then.
