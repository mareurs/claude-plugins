---
kind: entry
status: fixed
title: session-bridge operator send always labels the sender overseer (operator), so an overseer agent cannot send under its own name
closed: 2026-12-13
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 open created codescout:28f4a5e9-e8ad-4604-8c9b-f06ea61f1bd4'
- '2026-12-13 open -> fixed codescout:e78d3292-b153-4ec6-a489-15dc87be85ca'
severity: medium
status_since: 2026-12-13
---

**Summary:** `session-bridge operator send` takes no sender name. Every message it delivers is signed as the operator. The overseer's session investigator needs to send under its own name, so for now it cannot write to a Codex session at all.

**Symptom:** a Codex session receives any `operator send` as a message from `overseer (operator)`, whoever wrote it.

**Root cause:** `session-bridge/mcp-server/src/main.rs:151` passes the literal `"overseer (operator)"` to `tools::send_target`. Read at e7654035, 2026-12-11; not run.

**Fix:** let the caller name the sender, for example an option of `operator send` whose default stays `overseer (operator)`.

**Resume:** add the option, then let the overseer send the investigator's messages to Codex sessions. Design in the overseer repository: `docs/boxes/overseer/design/2026-12-11-investigator-v2-the-whole-agent-runs-in-the-sandbox-with.md`.

## Closed

Fixed in 7621d3c5: the JSON input of operator send takes an optional sender, default overseer (operator). Unit tests cover absent, named and blank. The overseer repository must now pass sender; it ships with the next session-bridge release.
