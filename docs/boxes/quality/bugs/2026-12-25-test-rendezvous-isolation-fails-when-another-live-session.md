---
kind: entry
status: open
title: test-rendezvous-isolation fails when another live session starts or ends during the test
created: 2026-12-25
entry_kind: bug
log:
- '2026-12-25 open created codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
severity: low
status_since: 2026-12-25
---

Test 3 of `tests/test-rendezvous-isolation.sh` compares a fingerprint of every slot in the real `~/.local/state/codescout/servers`. That covers the slots of all live sessions, so a session that starts, ends or gets a new session id between the two readings changes it.

Seen 2026-12-25: failed inside `tests/run-all.sh` with "fingerprint changed", while Test 4 (no fixture id in the real state dir) passed; run alone twice, the suite passed 4 of 4. The cause is read from the code, not reproduced.

**Fix idea:** compare only the slots whose pid is in the test's own ancestry, or drop Test 3 for Test 4, which looks for this run's marker.
