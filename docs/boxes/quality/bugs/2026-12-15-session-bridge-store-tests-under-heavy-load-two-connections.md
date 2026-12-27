---
kind: entry
status: mitigated
title: 'session-bridge store tests: two_connections_post_concurrently failed once at load 54, cause unknown'
closed: 2026-12-27
created: 2026-12-15
entry_kind: bug
log:
- '2026-12-15 open created codescout:02d13af3-f848-4eb0-b0c8-f880594cbccf'
- '2026-12-15 edited:severity codescout:f522a060-19ce-4dff-a28f-8b36c9246ed1'
- '2026-12-27 open -> mitigated codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: low
status_since: 2026-12-27
---

Seen once, 2026-12-15, in the pre-flight `cargo test --quiet` of `NO_PUSH=1 ./scripts/release.sh session-bridge patch` (test binary `store`), while the machine ran at load average 54. `two_connections_post_concurrently` failed. The panic message was not kept.

## Open

Why it failed. Likely cause, not verified: a SQLite error, either `DatabaseBusy` past the 5 s deadline of `Store::open` or a post past `busy_timeout`. The failure text now shows the error if it recurs.

Not reproduced: 10 runs of `cargo test --test store` with no load, and 30 runs with 40 `yes` processes (load average 21.6), all green. The failure may need load near 54 or one interleaving.

Resume: if it recurs, read the failure text first. Do not spend time on load simulation again.

## Fixed (commit 6fd2c53a, 2026-12-15)

The hang. A failed `Store::open` before the `Barrier` left the peer waiting forever, so a stuck run held a release for as long as the machine allowed (one run: 47 minutes). Open and post results now stay values until after the last barrier, in `tests/store.rs` (two tests) and `tests/direct.rs` (`concurrent_takers_never_return_one_notice_twice`). The same injected failure now fails in 0.35 s with the SQLite error.

## Not a bug

`could not record last_post_ms: io: File exists (os error 17)` in the output. Two tests make the state unwritable on purpose and print it: `post_notice_survives_an_unwritable_endpoint_state` and `take_delivers_nothing_when_the_cursor_cannot_be_written`. A green, unloaded run prints it too. It is not a production race.

## Fix provenance

- **SHA:** 6fd2c53a (main)
- **patch-id:** 1fae5ad8fe937f04e6af7e63677eef375d1e06bb

## Closed

Cause not found, not seen again. What was fixed is the hang (6fd2c53a), and a failure now prints its SQLite error. Tried on 2026-12-27, all green: the one test 600 times with 120 processes on one core, and the whole `store` binary 240 times with 80 processes on two cores. Read and ruled out: a slow fsync (`/tmp` is tmpfs) and the race on `ALTER TABLE` (`add_to_session` takes `duplicate column name`). The tests also passed in the release of 0.10.2. If it fails again, open a new entry with the printed error.
