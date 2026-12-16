---
kind: entry
status: open
title: 'code-status: show code mode when on; waits for codemode:669973 ping'
created: 2026-12-16
entry_kind: residual
log:
- '2026-12-16 open created codescout:cebf5401-8975-42c1-bc0e-814375671972'
status_since: 2026-12-16
---

Operator chose (2026-12-16): a `mode` segment only when `$.env.get('CLAUDE_CODE_EXPERIMENTAL_CODE_MODE') === '1'`; no segment means off. Read once per turn in `gather`, drawn in `segments` before the profile badge (code-status/hooks/register.tsx). TDD: a red test with a fake `$.env` in code-status/tests/code-status.test.tsx first; README row. Wait: register.tsx holds the TEMP-DEBUG lines of codemode:669973 until it pings. Then: commit, `NO_PUSH=1 ./scripts/release.sh code-status patch`, and `NO_PUSH=1 ./scripts/release.sh codescout-companion patch` (blocked by the same dirty file). Do not write the red test before the ping: it would fail the peer's own test runs.

**Promoted from:** scratch box of session 93de7225-b702-4933-9a84-469870b3b1e9, entry 2026-12-16-code-status-show-code-mode-when-on-waits-for-codemode-669973 (moved by the root view of session cebf5401-8975-42c1-bc0e-814375671972)
