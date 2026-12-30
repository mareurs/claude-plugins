---
kind: entry
status: done
title: No recorded payload pins CLAUDE_PROJECT_DIR in $.process.hookEnv()
closed: 2026-12-30
created: 2026-12-30
entry_kind: residual
log:
- '2026-12-30 open created codescout:9bb52739-139c-415c-b94d-93334dcc2d2c'
- '2026-12-30 open -> done codescout:9bb52739-139c-415c-b94d-93334dcc2d2c'
status_since: 2026-12-30
---

`io-mod.mjs` (`793e766d`) reads `CLAUDE_PROJECT_DIR` from `$.process.hookEnv()`, confirmed live on `claude -p 2.1.358`, but no recorded fixture pins that key yet.

**Next step:** Record `CLAUDE_PROJECT_DIR` in `scripts/record-hook-payloads.py` (line 109), `tests/fixtures/claude-code-payloads/mod-host.json`, and `READ` in `codescout-companion/hooks/core/mod-input.test.mjs`.

## Closed

Fixed in 37928abc (merged into main at 3587283b). scripts/record-hook-payloads.py now records CLAUDE_PROJECT_DIR from $.process.hookEnv() while stripping the caller's CLAUDE_PROJECT_DIR, CLAUDE_PID, and CLAUDE_PLUGIN_* from child_env; tests/fixtures/claude-code-payloads/mod-host.json and codescout-companion/tests/fixtures.generated.ts hold the recorded key from a real run of Claude Code 2.1.358; and READ in codescout-companion/hooks/core/mod-input.test.mjs fails when the key is absent.
