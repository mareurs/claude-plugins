---
kind: entry
status: fixed
title: 'OSS boundary check fails on main: eval/scripts/matrix.py:279 holds a private token'
closed: 2026-12-23
created: 2026-12-23
entry_kind: bug
log:
- '2026-12-23 open created codescout:1dc07a26-147e-42aa-b3b1-9be0e2cfda7b'
- '2026-12-23 open -> fixed codescout:1dc07a26-147e-42aa-b3b1-9be0e2cfda7b'
severity: medium
status_since: 2026-12-23
---

**Symptom:** `python3 scripts/check-oss-boundary.py` on main fails with `content: eval/scripts/matrix.py:279`, so `tests/test-oss-boundary.sh` and `tests/run-all.sh` are red, and a release stops at its tests.

**Cause:** the line came in with fd4dc305 (2026-12-23), not pushed when this was filed. The token itself is not repeated here.

**Fix:** remove or neutralize the token on that line before main is pushed. The commit also holds it in history, so decide whether to amend while it is still local.

## Fix provenance

- **SHA:** ae5ed9f6160c7a9d2ef1678a97de09b80ca1c17c (main)
- **patch-id:** 2b181960e3aad51d88b659d305c87710cf65a5bb

## Closed

The default config dir now follows CLAUDE_CONFIG_DIR; `scripts/check-oss-boundary.py` and `tests/test-oss-boundary.sh` (10 passed) are green. fd4dc305 was not amended: the branch operator-ask-limit already contains it, and the word is a project name, not a credential, that 38 commits on side branches of origin hold already. It is not in the history of origin/main.
