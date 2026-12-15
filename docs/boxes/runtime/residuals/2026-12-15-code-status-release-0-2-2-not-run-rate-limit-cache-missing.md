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
- Profiles sdd, kat, codemode have no fresh statusline-usage-cache.json, so 5h and 7d are absent there. Option: the mod fetches /api/oauth/usage itself (needs the token and network; ask first).
- Not ported from the old status line: lines added/removed, agent name badge, worktree name and count, stale marker. The buddy pet was dropped by the user.
- Open question: the engine cost.usd is 0.73 USD above the sum of the transcript (cache is counted; the offset may be compaction calls). Not verified.

**Promoted from:** scratch box of session 256468e8-adf9-4e91-865c-6dead1ed734b, entry 2026-12-15-code-status-release-0-2-2-not-run-rate-limit-cache-missing (moved by the root view of a call with no session)
