---
kind: entry
status: open
title: 'OSS boundary check fails on main: eval/scripts/matrix.py:279 holds a private token'
created: 2026-12-23
entry_kind: bug
log:
- '2026-12-23 open created codescout:1dc07a26-147e-42aa-b3b1-9be0e2cfda7b'
severity: medium
status_since: 2026-12-23
---

**Symptom:** `python3 scripts/check-oss-boundary.py` on main fails with `content: eval/scripts/matrix.py:279`, so `tests/test-oss-boundary.sh` and `tests/run-all.sh` are red, and a release stops at its tests.

**Cause:** the line came in with fd4dc305 (2026-12-23), not pushed when this was filed. The token itself is not repeated here.

**Fix:** remove or neutralize the token on that line before main is pushed. The commit also holds it in history, so decide whether to amend while it is still local.
