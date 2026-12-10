---
kind: entry
status: mitigated
title: 'code-status: the effort shows only after the first request and lags /effort (turn.step is its only source)'
closed: 2026-12-08
created: 2026-11-30
entry_kind: bug
log:
- '2026-11-30 open created codescout:f86f7e50-b848-4a75-b974-11862c9f400e'
- '2026-12-08 edited:severity codescout:7e1e8036-5985-4b9b-8ddd-1812f9cf971c'
- '2026-12-08 open -> mitigated codescout:anonymous'
severity: low
status_since: 2026-12-08
---

code-status draws the effort beside the model (Sonnet 5.5 (high)), but the mod API has no accessor for it. The only source is the effort field of the turn.step event, so the badge has no effort from session start or /reload-plugins until the first model request, and after /effort it keeps the old level until the next request. $.session has model() but no effort(). No test covers it: no way found to fire turn.step in the claude-code/testing harness. Fix when the API exposes the session effort, or when a test route for turn.step is known. Code: code-status/hooks/register.tsx (effortAtom, turn.step hook). Commit 28bf42cf.

## Resolution

The badge now observes confirmed `/effort` replies and main-loop `turn.step` events. It clears an automatic selection and keys each concrete reading to the model ID, so a subagent or a model switch cannot overwrite or reuse the main model's reading.

On Claude Code 2.1.340, an isolated local `/effort status` with `--effort low` and `effortLevel: high` reported `low`; the module's settings read showed `high` and its config list had no effort row. The shipped mod API documents that programmatic slash commands add transcript lines and reject during session start. Automatic startup display still needs an authoritative session accessor.

The test harness can call `$.turn.step` as a stream. `claude plugin test code-status` passes with the command, subagent and model-ID cases, and local plugin validation succeeds.

## Fix provenance

- **SHA:** 148f96a6fd94fd6e36185ee876679f3369e9e5d8 (main)
- **patch-id:** ca53a93cc2f5f7a2e3bd4e5b3e1c5b0fc1891291

## Closed

A confirmed /effort reply updates the active model's badge without another request. Main-loop steps still supply the observed request level. Startup remains blank until one of these signals arrives.
