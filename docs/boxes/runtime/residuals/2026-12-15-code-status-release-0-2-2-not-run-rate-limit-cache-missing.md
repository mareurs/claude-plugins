---
kind: entry
status: open
title: 'code-status: release 0.2.2 not run; rate-limit cache missing in sdd, kat, codemode; items from the old status line not ported'
created: 2026-12-15
entry_kind: residual
log:
- '2026-12-15 open created codescout:anonymous'
status_since: 2026-12-15
---

- Release done: code-status 0.3.0 (commit cd93098e); check-profile-parity.sh 2026-12-15: parity across 6 profiles, caches present. Not pushed.
- Profiles sdd, kat, codemode have no fresh statusline-usage-cache.json, so 5h and 7d are absent there. Measured 2026-12-16: sdd (enterprise) and codemode (team) are normal logins with the user:profile scope, not setup tokens; codemode has no shell statusLine, sdd was idle, so nobody wrote their cache. kat has an empty accessToken and refreshToken in .credentials.json and runs through the proxy on localhost:8082, so no usage can be fetched there. Fixed in acf3150b: the mod fetches /api/oauth/usage itself when the cache is missing or older than 10 minutes (kat stays without 5h and 7d). Not released (release.sh) and not yet seen in a live codemode or sdd session.
- Not ported from the old status line: lines added/removed, agent name badge, worktree name and count, stale marker. The buddy pet was dropped by the user.
- Open question: the engine cost.usd is 0.73 USD above the sum of the transcript (cache is counted; the offset may be compaction calls). Not verified.

**Promoted from:** scratch box of session 256468e8-adf9-4e91-865c-6dead1ed734b, entry 2026-12-15-code-status-release-0-2-2-not-run-rate-limit-cache-missing (moved by the root view of a call with no session)

## Now

2026-12-28: released; code-status 0.3.7 is in all six profiles and holds acf3150b. The usage cache of sdd is followed in [[2026-12-16-code-status-acf3150b-release-and-live-check-in-codemode-and]]. Open here: only the engine cost that was 0.73 USD above the sum of the transcript, not verified.
