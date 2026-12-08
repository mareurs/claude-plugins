---
kind: entry
status: open
title: 'code-status: the effort shows only after the first request and lags /effort (turn.step is its only source)'
created: 2026-11-30
entry_kind: bug
log:
- '2026-11-30 open created codescout:f86f7e50-b848-4a75-b974-11862c9f400e'
- '2026-12-08 edited:severity codescout:7e1e8036-5985-4b9b-8ddd-1812f9cf971c'
severity: low
status_since: 2026-11-30
---

code-status draws the effort beside the model (Sonnet 5.5 (high)), but the mod API has no accessor for it. The only source is the effort field of the turn.step event, so the badge has no effort from session start or /reload-plugins until the first model request, and after /effort it keeps the old level until the next request. $.session has model() but no effort(). No test covers it: no way found to fire turn.step in the claude-code/testing harness. Fix when the API exposes the session effort, or when a test route for turn.step is known. Code: code-status/hooks/register.tsx (effortAtom, turn.step hook). Commit 28bf42cf.
