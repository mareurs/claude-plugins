---
kind: entry
status: done
title: 'Stock Codex hooks: effect inventory, formatter exclusivity and dispatch overlap'
closed: 2026-11-28
created: 2026-11-24
entry_kind: residual
log:
- '2026-11-24 open created codescout:9b880af2-23db-4b95-9e16-ebb0c6f8d466'
- '2026-11-28 open -> done codescout:anonymous'
status_since: 2026-11-28
---

**What is open:** Stock Codex hooks: a timeout or exit 1 permits the write, an interrupted MCP call leaves its start marker without a post hook, and an App Server client call writes with no model hooks. Two `Promise.all` calls showed non-overlapping hook intervals, so concurrent execution is unestablished. Missing coverage stays UNKNOWN, so formatting writes need established ownership or an explicit exclusive-checkout contract.

**Done when:** each case is measured on a real host, or the UNKNOWN path is pinned by a test.

**From:** the same issue; evidence in docs/evidence/2026-11-08-stock-codex-hooks-spike.json.

**Promoted from:** [[2026-11-24-identity-effect-inventory-exclusive-formatter-authorization]]

## Closed

Verified the recorded host observations and the formatter's conservative path on 2026-11-28.

- The [stock Codex 0.167.0 spike](../../../evidence/2026-11-08-stock-codex-hooks-spike.json) recorded writes after timeout and exit 1, an interrupted MCP call with a start marker and no post hook, and a direct App Server write with zero per-tool hooks. The two observed parallel dispatch attempts had non-overlapping hook intervals. That observation does not establish a general scheduling guarantee.
- The captured opaque Codex call is exercised by `test_codex_captured_opaque_wrapper_is_not_inferred_execution` in Codescout. It produces a coverage gap without inventing an operation. `test_unknown_coverage_refuses_known_own_without_writing` asserts exit 1, an `UNKNOWN` diagnostic, and byte-for-byte preservation even with a known writer. The same formatter suite checks the explicit matching-root exclusive checkout contract.
- A fresh run of `tests/test_harness_formatter.py` and `tests/test_harness_history.py` against the Codescout checkout passed 80 tests. Git signing was disabled for the temporary fixture commits during this run.

This closes the stated measurement-or-refusal criterion. Full effect inventory and general dispatch overlap remain unestablished.
