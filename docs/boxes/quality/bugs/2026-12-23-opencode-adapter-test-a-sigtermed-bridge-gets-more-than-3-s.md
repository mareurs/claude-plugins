---
kind: entry
status: open
title: OpenCode adapter test 'a SIGTERMed bridge gets more than 3 s to remove its ask fork before SIGKILL' failed once under heavy load
created: 2026-12-23
entry_kind: bug
log:
- '2026-12-23 open created codescout:69df702e-0cc5-4950-be1c-572775e0e22b'
severity: low
status_since: 2026-12-23
---

**Symptom:** one full `CS_TEST_ALL=1 ./tests/run-all.sh` on 2026-12-23 ended with `harnesses/opencode/tests/test-session-bridge.mjs: 23 passed, 1 failed`, `FAIL: a SIGTERMed bridge gets more than 3 s to remove its ask fork before SIGKILL`.

**Evidence:** the full run about an hour earlier passed this suite. After the failure `test-opencode-adapter.sh` passed twice in a row (210 passed). The load average was about 50 around the failure and 17 at the reruns. The change under test did not touch `harnesses/opencode` or `session-bridge`.

**Cause:** not found. Load is a guess from the timing.

**Resume:** run the suite in a loop under load, and read which wait of the test runs out.
