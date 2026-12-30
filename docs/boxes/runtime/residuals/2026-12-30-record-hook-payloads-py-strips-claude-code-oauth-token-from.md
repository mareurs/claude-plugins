---
kind: entry
status: done
title: record-hook-payloads.py strips CLAUDE_CODE_OAUTH_TOKEN from child_env
closed: 2026-12-30
created: 2026-12-30
entry_kind: residual
log:
- '2026-12-30 open created codescout:9bb52739-139c-415c-b94d-93334dcc2d2c'
- '2026-12-30 open -> done codescout:9bb52739-139c-415c-b94d-93334dcc2d2c'
source: 37928abc
status_since: 2026-12-30
topics:
- hooks
- recording
---

`child_env` in `scripts/record-hook-payloads.py` strips every `CLAUDE_CODE*` variable, including `CLAUDE_CODE_OAUTH_TOKEN`. A profile that authenticates solely through `CLAUDE_CODE_OAUTH_TOKEN` cannot record live Claude Code payloads without falling back to another profile.

**Next step:** Confirm with the operator before exempting `CLAUDE_CODE_OAUTH_TOKEN` (since that forwards a login token into the recorded subprocess), then pin in `tests/test_hook_payloads.py`.

## Closed

Fixed in 67a54a68 (merged into main). child_env in scripts/record-hook-payloads.py forwards CLAUDE_CODE_OAUTH_TOKEN so token-only profiles can record live Claude Code payloads, refuses any payload containing the token without printing it, and scrubs the token from stderr/stdout tails before slicing error messages; verified by 47 tests in tests/test_hook_payloads.py and a live recording of 33 payloads on Claude Code 2.1.358.
