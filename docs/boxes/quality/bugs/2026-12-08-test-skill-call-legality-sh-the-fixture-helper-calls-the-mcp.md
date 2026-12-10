---
kind: entry
status: fixed
title: 'test-skill-call-legality.sh: the fixture helper calls the MCP tool doc, which codescout 0.15.0 no longer exposes; release.sh pre-flight fails'
closed: 2026-12-08
created: 2026-12-08
entry_kind: bug
log:
- '2026-12-08 open created codescout:b26e23b9-143f-4e24-b60c-11375f6f7ec9'
- '2026-12-08 open -> fixed codescout:b26e23b9-143f-4e24-b60c-11375f6f7ec9'
severity: high
status_since: 2026-12-08
---

tests/test-skill-call-legality.sh fails 3 checks ("fixture kind=spec artifact created", "spec-drift fixture spec created", "sdd fixture spec created") with {'code': -32602, 'message': "unknown tool: 'doc'"}. Cause: create() in tests/lib/skill_contract_calls.py (line ~162) calls cs.call("doc", action="create", ...) through the MCP server, and the codescout 0.15.0 on PATH answers "unknown tool: 'doc'". The CLI still has `codescout doc`. Seen 2026-12-08 with CS_TEST_ALL=1 ./tests/run-all.sh at HEAD 715a968c. release.sh sets CS_TEST_ALL=1, so the pre-flight of every release fails until the helper creates its fixtures through the CLI (or the suite skips when the MCP tool is gone). Not fixed in the session that found it. Not checked: whether the failure predates e5dcd09a, which renamed retired-tool forms in hook text.

## Closed

Fixed in ecc51db6: IsolatedCodescout.call sends doc and librarian through `codescout call <tool> <json> --project <repo>` when tools/list does not serve them, and run_catalog_examples reads the librarian schema from `codescout call librarian --schema`. tests/test-skill-call-legality.sh: 72 passed, 0 failed (codescout 0.15.0).
