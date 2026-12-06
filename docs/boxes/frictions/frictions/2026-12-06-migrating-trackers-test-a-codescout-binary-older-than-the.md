---
kind: entry
status: inbox
title: 'migrating-trackers test: a codescout binary older than the PATH expects fails 10 runtime checks, and the output names a flag instead of the binary age'
created: 2026-12-06
entry_kind: friction
friction_kind: discoverability
log:
- '2026-12-06 inbox created codescout:81b55c99-6853-481f-a071-f246045f293e'
session: 81b55c99-6853-481f-a071-f246045f293e
severity: low
status_since: 2026-12-06
tool: migrating-trackers.test.sh
---

**What happened (2026-12-06):** `migrating-trackers.test.sh` takes `codescout` from PATH (symlink to the codescout checkout's `target/release/codescout`). That binary was built before merge f2b415a9a and still refused `apply` with "No old catalog is on this machine ... run this again with --no-old-catalog". Result: 185 passed, 10 failed. Every FAIL line shows the refusal JSON, none says the binary is stale.

**Recovery:** three steps: read how the test picks BIN, run `git merge-base --is-ancestor f2b415a9a HEAD` in the codescout checkout, rebuild with `cargo build --release` (1m19s). After the rebuild: 195 passed, 0 failed.

**Worth keeping:** the test could print the `codescout --version` and binary path it uses, and the Part 2 header could say which codescout commit it needs. Not verified: whether `release.sh` runs this suite with the same PATH binary.
