---
kind: entry
status: fixed
title: 'buddy: hooks that overlap lose each other''s update of state.json'
closed: 2026-12-27
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 open -> fixed codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: low
status_since: 2026-12-27
---

**Seen:** two buddy hooks of one session that overlap each load `state.json`, change it and save it; the later save drops the other's update. Calls that end together lost counts: 9 of 96 on OpenCode 2.6.7 (six sessions, two rounds of 8 reads each). A summon recorded at the same moment could be lost the same way.

**Fix:** each load and save runs under a lock file of the session (`session_lock` in `buddy/scripts/state.py`). After it: 96 of 96. The test starts 25 updates at once; it failed 3 of 3 times before the fix.

## Closed

Fixed in 3e0bee76; pinned by `buddy/tests/test_state_lock.py`.
