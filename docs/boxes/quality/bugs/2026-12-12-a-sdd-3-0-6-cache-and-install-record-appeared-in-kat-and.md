---
kind: entry
status: fixed
title: A sdd 3.0.6 cache and install record appeared in kat and albert with no commit or release behind it
closed: 2026-12-12
created: 2026-12-12
entry_kind: bug
log:
- '2026-12-12 open created codescout:110b3d92-050d-4f06-b188-c6ffaf526042'
- '2026-12-12 open -> fixed codescout:110b3d92-050d-4f06-b188-c6ffaf526042'
severity: low
status_since: 2026-12-12
---

**Summary:** what is broken, and who is affected.

**Symptom:** the exact observed behavior, verbatim.

**Reproduction:** copy-pasteable steps, with the output of `git rev-parse HEAD`.

**Root cause:** the mechanism, with `path:line`. Add one line for what measured it.

**Evidence:** quoted output, with its source.

**Fix:** where the change lives. A workaround stays `mitigated`.

**Tests added:** the regression test and its `path:line`, or why there is none.

**Resume:** the next concrete action.

## Now

Found 2026-12-12 by check-profile-parity.sh (VERSION SKEW: sdd 3.0.5 vs 3.0.6). Profiles kat and albert held a cache dir sdd/3.0.6 created 2026-12-11 20:34 local, during the companion, buddy and session-bridge releases; kat's install record (scope=local, projectPath = this repository) pointed at it, lastUpdated 2026-12-11T18:06Z. Its only difference from 3.0.5 is the version string in plugin.json. No commit, branch or worktree has sdd 3.0.6, and sdd had no release. The 3.0.5 cache in kat carried an .orphaned_at marker. Not established: who wrote it. A release.sh sdd that was started and abandoned by another session fits, but is unverified. Repaired by repoint-install-records.sh sdd 3.0.5 (backup: ~/.claude-kat/plugins/installed_plugins.json.bak-sdd-3.0.6-20261212). The two 3.0.6 cache dirs are left in place. Open question: can an abandoned release.sh leave a seeded cache without a commit, and should bump-cache.sh refuse to seed a version that plugin.json at HEAD does not hold?

## Closed

Root cause, verified by reproduction: tests/test-release-guard.sh runs release.sh sdd patch in a scratch clone with a fake HOME. The clone has no .env (git ignores it) and CLAUDE_PROFILES is unset, so scripts/profile_paths.py falls back to CLAUDE_CONFIG_DIR, which is the real profile of the Claude Code session that runs the suite. The test therefore bumped sdd to the next patch (3.0.5 to 3.0.6) in the clone, seeded that version into the real profile's cache and repointed its install record. That is why the phantom is always real version + 1, appears only in the profile that ran run-all.sh (kat 2026-12-11 20:34, albert 2026-12-11 07:31) and goes away when the real release of that version overwrites the same directory. Reproduced with a fake CLAUDE_CONFIG_DIR: before 3.0.5, after 3.0.5 and 3.0.6, record 3.0.6. Sweep: each of the 77 tests/test-*.sh run against a fresh fake profile; only test-release-guard.sh changed release state. Four others (codescout-display, session-toast, companion-mod, marketplace-validate) only let the real claude CLI write .claude.json, which is the CLI initialising its own config, not a release script. Fixed in the commit that adds a sentinel profile to the test and runs the release with a fixture CLAUDE_CONFIG_DIR and CODEX_HOME. The earlier guess in this entry (an abandoned release.sh sdd) was wrong. Left: the two stale 3.0.6 cache dirs in kat and albert, now known to be test artifacts.
