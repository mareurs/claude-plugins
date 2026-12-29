---
kind: entry
status: fixed
title: 'session-bridge: tests/mcp_codex.rs fails when two test runs overlap on one machine, because its fixture uses fixed thread ids'
closed: 2026-12-29
created: 2026-12-29
entry_kind: bug
log:
- '2026-12-29 open created codescout:2d43e75a-5070-4d55-8c8a-b57c1efe586a'
- '2026-12-29 open -> fixed codescout:2d43e75a-5070-4d55-8c8a-b57c1efe586a'
severity: low
status_since: 2026-12-29
---

**Symptom:** `cargo test` in `session-bridge/mcp-server` failed once at `codex_mcp_routing_and_caller_identity_are_observed_on_the_wire` (`tests/mcp_codex.rs:11`): `"f2222222-2222-7222-8222-222222222222" matches more than one session: codex:<tmp>/bridge-mcp-test-adkb84rz/.codex:...; codex:<tmp>/bridge-mcp-test-pkkas22r/.codex:...`.

**Cause, read:** `tests/fixtures/mcp-codex.py` gives its two fake Codex threads fixed ids (`A`, `B`, lines 3 and 4). Discovery reads every live thread of the machine, so two runs at the same time see each id twice, and the bridge rightly refuses it as ambiguous. Seen 2026-12-29 about 09:13: one session ran `cargo test`, another ran `session-bridge/scripts/build.sh` (which runs `cargo test`). The other run passed; which run loses depends on timing.

**Proof:** the same `cargo test --no-fail-fast` alone, two minutes later: 49 targets, 607 passed, 0 failed.

**Effect:** a false red in a suite that gates `build.sh`, on a machine where several sessions work in this repository. `cargo test` also stops at the first failing target, so the targets after it do not run.

**Fix, not made:** an id of its own for each run, as `tests/ask_cancel.rs` does ("Its own id for each world: the tests run at the same time, and one id on two live sessions is refused as ambiguous"). Not checked: which other fixtures hold a fixed session or thread id.

## Closed

Fixed by 48cc48b4: the three thread ids of `tests/fixtures/mcp-codex.py` end with the pid of the run. Red first: two runs of the fixture at the same time both failed with the same message. After the change three runs at the same time passed, and `cargo test --test mcp_codex` passed. Left, not read: 14 other test files hold a fixed session or thread id (codex.rs, codex_process.rs, cli_codex.rs, sessions.rs, send.rs, agy*.rs and others). None of them failed in the overlapped run of 09:13, which says little: read which of them discover live processes before trusting two runs at once.

**Measured 2026-12-29, after the fix:** two `cargo test --no-fail-fast` of the whole suite at the same time: each 49 targets, 609 passed, 0 failed. So none of the 14 other files with a fixed id collided in that run. One overlapped run, so a collision that needs an exact timing is not ruled out.
