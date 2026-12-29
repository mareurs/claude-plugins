---
kind: entry
status: open
title: 'Operator decides: a CI job for the Rust tests of session-bridge'
created: 2026-12-29
entry_kind: residual
log:
- '2026-12-29 open created codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
status_since: 2026-12-29
---

`cross-platform-hooks.yml` has no cargo step, so the tests of `session-bridge/mcp-server` run only on the workstation (Linux, in `session-bridge/scripts/build.sh` at a release). The signal and process code of 0.10.4 was never run on macOS.

Options: (a) a job with `cargo test` and clippy on ubuntu-latest; (b) the same on macos-latest too; (c) no job.
Recommended: (a) first. The tests read `/proc` (`tests/ask_cancel.rs`, `start_ticks`), so (b) needs work on the tests before it can pass.
A yes starts: one job in the workflow, a push to `experiments-micurs`, one run by hand.
