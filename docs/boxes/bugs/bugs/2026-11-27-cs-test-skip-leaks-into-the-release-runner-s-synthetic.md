---
kind: entry
status: fixed
title: CS_TEST_SKIP leaks into the release runner's synthetic fixtures
closed: 2026-11-28
created: 2026-11-27
entry_kind: bug
log:
- '2026-11-27 open created codescout:anonymous'
- '2026-11-28 open -> fixed codescout:anonymous'
status_since: 2026-11-28
---

**Summary:** A skip for a real suite is inherited by nested runners in synthetic test repositories. The outer suite is absent from those repositories, so the nested runs fail before running their own suites.

**Reproduction:** At `8c8a231`, run `CS_TEST_SKIP=test-skill-call-legality.sh ./tests/run-all.sh`. The nested dependency notice, effort discovery and runtime notice tests report exit 1 and missing ordinary suite execution.

**Root cause:** Each nested invocation validates the inherited skip list against its own discovered suites.

**Fix:** `tests/run-all.sh` removes the export flag from `CS_TEST_SKIP` before running suites. The outer runner still applies and validates its skip list. Nested runners receive only skip lists passed to their own invocation.

**Tests added:** `tests/test-run-all-effort-discovery.sh` checks that an outer-only suite is skipped and the inner synthetic suite still runs.

## Fix provenance

- **SHA:** `0f28c71b5c927934ac41283f2516381b8b292ed5` (`main`)
- **patch-id:** `0bddf53e2cf51bed244632240323f88f64eec4b8`

## Closed

Verified on main with `CS_TEST_SKIP=test-skill-call-legality.sh ./tests/run-all.sh`. The named suite was skipped and all suites that ran passed, including the dependency notice, effort discovery and runtime notice suites. The nested-runner regression passed with the outer skip set.
