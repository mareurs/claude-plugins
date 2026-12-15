---
kind: entry
status: open
title: 'session-bridge store tests: under heavy load two_connections_post_concurrently fails (File exists, os error 17) and a racing test hangs past 60 s'
created: 2026-12-15
entry_kind: bug
log:
- '2026-12-15 open created codescout:02d13af3-f848-4eb0-b0c8-f880594cbccf'
severity: medium
status_since: 2026-12-15
---

Seen 2026-12-15 during `NO_PUSH=1 ./scripts/release.sh session-bridge patch` (the pre-flight `cargo test --quiet`, test binary `store`). The machine was loaded (load average 54 from another session's gate run). Output of the failed run:

```
session-bridge: could not record last_post_ms: io: File exists (os error 17)
two_connections_post_concurrently --- FAILED
test post_commit_once_posts_one_row_per_repo_and_patch_even_when_racing has been running for over 60 seconds
```

The binary stayed alive more than 47 minutes at 1% CPU: every thread of the process waited on a futex (`/proc/<pid>/task/*/wchan` = `__futex_wait`; threads `store-…` and two `post_commit_onc…`). The release ran 60 minutes with no output until I killed the test process with SIGTERM; release.sh then aborted before any bump ("session-bridge build failed — nothing bumped").

Not reproduced: 10 consecutive runs of `cargo test --test store` right afterwards, with the load gone, all green (40 passed, 2.8 to 3.4 s each).

Two separate things may be in it:
1. `server.rs` (post path, near line 176) calls `update(&endpoint_path(...), ...)` to record `last_post_ms` and logs `could not record last_post_ms: {e}` when it fails. `File exists` means two writers collided on a create-without-replace (a temp file or a lock file). In production this loses a `last_post_ms` write and goes to the diagnostic log only.
2. A test that waits forever has no deadline, so a stuck run holds a release for as long as the machine lets it.

Resume: run `cargo test --test store` in a loop while a CPU hog runs (for example `stress-ng --cpu 64`, or the codescout gate), with `CARGO_TARGET_DIR=$HOME/.cache/session-bridge/target`. Then find the `File exists` writer in `update` (the temp-file or lock name it creates). A test with a timeout around the racing threads would turn a hang into a failure. Write the failing test first.
