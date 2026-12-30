---
kind: entry
status: open
title: No recorded payload pins CLAUDE_PROJECT_DIR in $.process.hookEnv()
created: 2026-12-30
entry_kind: residual
log:
- '2026-12-30 open created codescout:9bb52739-139c-415c-b94d-93334dcc2d2c'
status_since: 2026-12-30
---

`io-mod.mjs` (`793e766d`) reads `CLAUDE_PROJECT_DIR` from `$.process.hookEnv()`, confirmed live on `claude -p 2.1.358`, but no recorded fixture pins that key yet.

**Next step:** Record `CLAUDE_PROJECT_DIR` in `scripts/record-hook-payloads.py` (line 109), `tests/fixtures/claude-code-payloads/mod-host.json`, and `READ` in `codescout-companion/hooks/core/mod-input.test.mjs`.
