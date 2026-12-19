---
kind: entry
status: done
title: 'socket delivery: only agy was tested as a sender, Codex not run'
closed: 2026-12-19
created: 2026-12-19
entry_kind: residual
log:
- '2026-12-19 open created codescout:anonymous'
- '2026-12-19 open -> done codescout:anonymous'
status_since: 2026-12-19
---

Only agy was tested as a sender of post_notice(to=) by socket; a Codex sender has not been run, though it takes the same code path (any non-Claude caller).

**Promoted from:** scratch box of session 20871b4a-2d99-4824-9cc9-df21314702e7, entry 2026-12-18-socket-delivery-only-agy-was-tested-as-a-sender-codex-not (moved by the root view of session _codex-01a28ab4-4331-75b3-a8c1-7db67618295c)

## Closed

cceb102e runs post_notice with a Codex endpoint and a temporary Claude Unix socket. It verifies the user message, Codex thread identity and reply UUID, absence of the profile name, and no queued notice. All eight socket tests passed. This is an isolated integration run, not a live installed-profile smoke test.
