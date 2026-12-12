---
kind: entry
status: done
title: 'Release 1.23.13 on 2026-11-27: albert joins the roster; sdd 3.0.3 in albert is unexplained; sync-codex.py session-bridge copied 1.1 MB'
closed: 2026-12-12
created: 2026-11-27
entry_kind: note
log:
- '2026-11-27 open created codescout:9b367a15-845a-4d4b-ad6a-87d67ffdcf36'
- '2026-12-12 open -> done codescout:6a1812b9-9030-4cc7-b643-d3635ab5af6c'
status_since: 2026-12-12
topics:
- plugin-release
---

Measured 2026-11-27 after release.sh codescout-companion patch (NO_PUSH=1, 6d744e8).

1. ~/.claude-albert was not in CLAUDE_PROFILES of .env, so release.sh left it at 1.23.12 and the parity check never looked at it. .env now lists it (the file is git-ignored). bump-cache.sh and repoint-install-records.sh, run by hand with codescout-companion 1.23.13, brought albert to parity (check-profile-parity.sh: OK for codescout-companion across 5 profiles).

2. With albert in the roster, check-profile-parity.sh reports sdd in ~/.claude-albert: element [0] (scope=local, projectPath=claude-plugins) records 3.0.3, canonical is 3.0.2. 3.0.3 never appears in the git history of sdd/.claude-plugin/plugin.json. Its cache dir differs from 3.0.2 only in the version string of plugin.json. Claude Code marked the 3.0.2 cache .orphaned_at at 21:06:04, and 3.0.3/.claude-plugin/plugin.json was written at 21:49:48. Who wrote it is not known. The install record was left as is during that release.

   **2026-11-28 follow-up.** Compared all 28 tracked SDD files against Albert's 3.0.3 cache. The manifest version was the only difference. Refreshed Albert's 3.0.2 cache with `bump-cache.sh` and repointed its local install with `repoint-install-records.sh`, using an Albert-only roster. The active cache has no orphan marker and matches the canonical files byte for byte. The 3.0.3 cache was retained. Both `check-versions.sh` and the global `check-profile-parity.sh` passed.

3. scripts/sync-codex.py session-bridge 0.4.4 (not a direct codex plugin add) ended with a 1.1 MB cache in ~/.codex/plugins/cache/sdd-misc-plugins/session-bridge, and ~/.codex/plugins is 471 MB in all. The entry 2026-11-26-codex-on-this-machine-codex-plugin-add-session-bridge-copies reports 22 GB for a direct plugin add. So the 22 GB case did not occur through sync-codex.py. Only this one run is measured.

## Closed

All three points are settled or owned elsewhere. (1) albert is in the .env roster and was brought to parity. (2) The unexplained sdd 3.0.3 cache was compared file by file and repaired on 2026-11-28 (see the follow-up above); the recurring pattern of phantom sdd versions, with no commit behind them, is tracked in the bugs box: 2026-11-30-sdd-3-0-5-appears-in-the-install-records-of-claude-and (mitigated) and 2026-12-12-a-sdd-3-0-6-cache-and-install-record-appeared-in-kat-and (open). (3) The sync-codex.py measurement is a one-off record and needs no action. Checked 2026-12-12 with codescout box find "sdd 3.0" --all.
