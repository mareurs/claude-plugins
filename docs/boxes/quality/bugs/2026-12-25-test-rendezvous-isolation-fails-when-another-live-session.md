---
kind: entry
status: fixed
title: test-rendezvous-isolation fails when another live session starts or ends during the test
closed: 2026-12-26
created: 2026-12-25
entry_kind: bug
log:
- '2026-12-25 open created codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
- '2026-12-26 open -> fixed codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
severity: low
status_since: 2026-12-26
---

Test 3 of `tests/test-rendezvous-isolation.sh` compares a fingerprint of every slot in the real `~/.local/state/codescout/servers`. That covers the slots of all live sessions, so a session that starts, ends or gets a new session id between the two readings changes it.

Seen 2026-12-25: failed inside `tests/run-all.sh` with "fingerprint changed", while Test 4 (no fixture id in the real state dir) passed; run alone twice, the suite passed 4 of 4. The cause is read from the code, not reproduced.

**Fix idea:** compare only the slots whose pid is in the test's own ancestry, or drop Test 3 for Test 4, which looks for this run's marker.

## Closed

Fixed in b68d0707: the fingerprint of Test 3 holds only the slots whose ppid is an ancestor of the test, the only slots the hook can stamp. A new check proves that it sees a stamp in our own slot and ignores another session's slot. The failure inside the full suite was not reproduced; the cause is read from the code.
