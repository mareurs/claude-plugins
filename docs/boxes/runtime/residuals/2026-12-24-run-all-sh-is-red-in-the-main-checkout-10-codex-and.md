---
kind: entry
status: done
title: 'run-all.sh is red in the main checkout: 10 codex and background-wake suites need npm ci in codescout-companion'
closed: 2026-12-25
created: 2026-12-24
entry_kind: residual
log:
- '2026-12-24 open created codescout:44a1b50e-5682-4681-a977-79c1a33126e5'
- '2026-12-25 open -> done codescout:f89fb351-d513-4860-a36f-08913d1233cd'
status_since: 2026-12-25
---

2026-12-23: codescout-companion/node_modules/ws is missing ("Cannot find package 'ws'"). Run `npm ci` there, then run the suites; whether they pass afterwards is not known. The pre-commit hook (OSS boundary guard) is not installed either: ./scripts/install-hooks.sh.

**Promoted from:** scratch box of session 1dc07a26-147e-42aa-b3b1-9be0e2cfda7b, entry 2026-12-23-run-all-sh-is-red-in-the-main-checkout-10-codex-and (moved by the root view of session 44a1b50e-5682-4681-a977-79c1a33126e5)

## Closed

`codescout-companion/node_modules/ws` is present and `CS_TEST_ALL=1 ./tests/run-all.sh` ended with rc 0 in the main checkout on 2026-12-25. The missing `pre-commit` hook is an entry of its own.
