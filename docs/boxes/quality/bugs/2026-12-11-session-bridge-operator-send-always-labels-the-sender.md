---
kind: entry
status: fixed
title: session-bridge operator send always labels the sender with a fixed default, so a caller cannot send under its own name
closed: 2026-12-13
created: 2026-12-11
entry_kind: bug
log:
- '2026-12-11 open created codescout:28f4a5e9-e8ad-4604-8c9b-f06ea61f1bd4'
- '2026-12-13 open -> fixed codescout:e78d3292-b153-4ec6-a489-15dc87be85ca'
severity: medium
status_since: 2026-12-13
---

**Summary:** `session-bridge operator send` takes no sender name. Every message it delivers is signed as the default operator. An external agent caller needs to send under its own name, so for now it cannot write to a Codex session under a distinct identity.

**Symptom:** a Codex session receives any `operator send` as a message from the fixed default operator label, whoever wrote it.

**Root cause:** `session-bridge/mcp-server/src/main.rs:151` passes a hardcoded default sender literal to `tools::send_target`. Read at e7654035, 2026-12-11; not run.

**Fix:** let the caller name the sender via an optional `sender` field in the JSON input of `operator send`.

**Resume:** add the option so external callers can pass a sender name when messaging Codex sessions.

## Closed

Fixed in 7621d3c5: the JSON input of operator send takes an optional sender. Unit tests cover absent, named and blank. Callers can now pass sender; it ships with the next session-bridge release. (Default label later neutralized to `operator` in `3234b9f1`.)
