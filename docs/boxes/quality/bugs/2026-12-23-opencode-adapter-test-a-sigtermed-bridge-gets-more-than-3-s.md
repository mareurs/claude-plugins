---
kind: entry
status: fixed
title: OpenCode adapter test 'a SIGTERMed bridge gets more than 3 s to remove its ask fork before SIGKILL' failed once under heavy load
closed: 2026-12-26
created: 2026-12-23
entry_kind: bug
log:
- '2026-12-23 open created codescout:69df702e-0cc5-4950-be1c-572775e0e22b'
- '2026-12-26 open -> fixed codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
severity: low
status_since: 2026-12-26
---

**Symptom:** one full `CS_TEST_ALL=1 ./tests/run-all.sh` on 2026-12-23 ended with `harnesses/opencode/tests/test-session-bridge.mjs: 23 passed, 1 failed`, `FAIL: a SIGTERMed bridge gets more than 3 s to remove its ask fork before SIGKILL`.

**Evidence:** the full run about an hour earlier passed this suite. After the failure `test-opencode-adapter.sh` passed twice in a row (210 passed). The load average was about 50 around the failure and 17 at the reruns. The change under test did not touch `harnesses/opencode` or `session-bridge`.

**Cause:** not found. Load is a guess from the timing.

**Resume:** run the suite in a loop under load, and read which wait of the test runs out.

## Closed

Cause: the test sent SIGTERM after a fixed 200 ms. A fake bridge (a node process) that had not installed its handler by then died at once, so no cleanup file appeared. Reproduced with a signal after 5 ms: the same failure text. Fixed in b68d0707: the fake writes `.ready` when its handler is installed, the test signals after that and waits for the exit instead of 4.2 s. With KILL_GRACE_MS set to 1000 the test still fails, as it must.
