---
kind: entry
status: fixed
title: 'session-bridge: repo_of gives git 2 seconds, so on a loaded machine a post can be refused as not in a git repository'
closed: 2026-12-25
created: 2026-12-25
entry_kind: bug
log:
- '2026-12-25 open created codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
- '2026-12-25 open -> fixed codescout:2883ec2a-3bbf-49e8-af65-5f1551f4196e'
severity: low
status_since: 2026-12-25
---

`repo_of` in `session-bridge/mcp-server/src/endpoints.rs` kills `git rev-parse` after 2 s and answers `None`, which its callers report as no repository.

Seen once, 2026-12-25, load average about 40: `many_messages_in_an_hour_stop_the_request_to_wait_again` (tests/agy_send.rs) failed on a send, after 2.25 s in all. The error text was not kept, so the cause is inferred from the time and the code. Not reproduced: 12 runs of the test file and 240 runs of the test, 40 at a time, all green.

**Fix idea:** tell a timeout from "not a repository" in the error, or read `.git` without a process.

## Closed

Fixed in 45ed698f 0f0246b6 , with tests (tests/endpoints.rs, lib-core.test.mjs, test-session-bridge-run-sh.sh).
