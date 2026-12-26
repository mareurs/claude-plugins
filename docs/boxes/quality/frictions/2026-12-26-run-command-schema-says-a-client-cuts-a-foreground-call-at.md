---
kind: entry
status: inbox
title: run_command schema says a client cuts a foreground call at ~250-300 s; Claude Code moved a 220 s call to the background at 120 s
created: 2026-12-26
entry_kind: friction
log:
- '2026-12-26 inbox created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: med
status_since: 2026-12-26
---

Dogfood 2026-12-25, Claude Code, profile ~/.claude-stef. `run_command(timeout_secs=220)` with a `timeout 200 sh -c 'until grep ...; do sleep 5; done'` wait. The schema of `timeout_secs` says: "A client may cut a foreground call earlier (Codex: 300 s): over ~250 s use run_in_background". Claude Code answered at 120 s: "MCP tool codescout/run_command is still running after 120s. It was moved to the background as task ...". Nothing was lost, but the limit the schema teaches (250 s) is not the one this client applies (120 s), so the agent picks foreground for a wait the client will not hold. Expected: the schema names the Claude Code figure, or says "over ~100 s use run_in_background".

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-25-run-command-schema-says-a-client-cuts-a-foreground-call-at
