---
kind: entry
status: open
title: Neither release.sh nor run-all.sh runs the 33 pika-box tests of buddy
created: 2026-12-29
entry_kind: bug
log:
- '2026-12-29 open created codescout:dae61ebc-0c81-40a8-a64a-c6b3c8db99f0'
severity: medium
status_since: 2026-12-29
---

**What:** `scripts/lib-buddy-pytest.sh` runs `pytest tests -q` inside `buddy/`, and `tests/test-python.sh` runs `tests/test_*.py` of the root. `buddy/skills/codescout-pika/pika-box/scripts/tests/` (test_check.py, test_hookify.py) is in neither, so a release can ship with them red.

**Measured 2026-12-29:** release preflight 604 passed; `cd buddy && pytest -q` 637 passed; the 33 tests of pika-box alone pass. The log of two releases never names `pika-box`.

**Fix idea:** drop the `tests` argument in both branches of `run_buddy_pytest`; check tests/test-release-buddy-pytest.sh, which may pin the command.
