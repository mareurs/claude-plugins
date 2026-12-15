---
kind: entry
status: open
title: 'session-bridge store tests: under heavy load two_connections_post_concurrently fails (File exists, os error 17) and a racing test hangs past 60 s'
created: 2026-12-15
entry_kind: bug
log:
- '2026-12-15 open created codescout:02d13af3-f848-4eb0-b0c8-f880594cbccf'
- '2026-12-15 edited:severity codescout:f522a060-19ce-4dff-a28f-8b36c9246ed1'
severity: low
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

## Now

2026-12-15, reproduction attempt: 40 `yes` processes as load (load average 21.6 at the start, against 54 at the failure), then the `store` test binary 30 times with `timeout 90` each: 0 failures, 0 hangs. Not reproduced at that load.
Read of the code, not a finding: `state::update` takes an exclusive flock on `<path>.lock`, then writes `<path>.tmp` with `File::create` and renames it over the state file. None of these calls returns `EEXIST` by itself (`File::create` truncates, `rename` replaces a file). So the `File exists (os error 17)` of the failing run comes from somewhere else: `create_dir_all`, a rename onto a directory, or a different `update` than the one in `state.rs`. Next: grep every `create`, `create_new`, `rename` and `hard_link` call that the post path reaches (`server.rs` near line 170, `store.rs`), and look for one that can meet an existing name. Do not spend more time on load: the failure may need the 54-load machine or a specific interleaving.

## Fixed in part 2026-12-15 (commit 6fd2c53a)

- **The hang:** reproduced. With one injected `Store::open` failure before the `Barrier`, `two_connections_post_concurrently` ran past 60 s (`timeout 120` killed it, exit 124): the peer waits at the barrier and `join()` never returns. Fixed in `tests/store.rs` (two tests) and `tests/direct.rs` (`concurrent_takers_never_return_one_notice_twice`, same pattern, 8 threads): open and post results stay values until after the last barrier. The same injection now fails in 0.35 s with the SQLite error. Full `cargo test` of mcp-server is green.
- **`File exists (os error 17)`:** not a production race. A green, unloaded run prints it too. It comes from two tests that make the state unwritable on purpose: `post_notice_survives_an_unwritable_endpoint_state` (`could not record last_post_ms`) and `take_delivers_nothing_when_the_cursor_cannot_be_written` (`cursor for s1`). Hypothesis 1 above is wrong.
- **Still open:** why `two_connections_post_concurrently` failed at load 54. The panic message was not kept. The likely cause is a SQLite error (`DatabaseBusy` past the 5 s deadline of `Store::open`, or a post past `busy_timeout`), now visible in the failure text if it recurs. Not verified.
