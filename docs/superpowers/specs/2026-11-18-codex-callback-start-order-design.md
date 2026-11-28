---
id: '1e4f8ea57dbb90e2'
kind: spec
status: done
title: Codex callback probe waits for actual turn start
tags:
- codex
- background-wake
- callback
---

# Codex callback probe start ordering

## Scope and decision

The user authorized continuing systematic runtime debugging and delivery. This is the selected minimal bug repair within that authorization; event-based synchronization is an implementation choice. A fixed delay has no readiness guarantee and retrying arbitrary resume failures could conceal real incompatibility. Retain the single actual thread/turn and all callback/profile/version safeguards.

## Root cause evidence

Actual installed0.169 diagnostic: with a preliminary codescout_background_wake initialize, turn/start accepted at597ms, secondary thread/resume rejected list_turns at606ms, turn/started arrived at613ms. Empty-rollout errors occurred in the same premature attach window on the direct runner. Holding only thread/resume until the own turn/started notification gave a successful native callback probe with one original permission callback, one original dynamic tool callback and no secondary callbacks. Raw sanitized traces are in /tmp/codex-runtime-callbacks-20261118.

## Acceptance criteria

- Wait for the primary's turn/started notification matching both owned threadId and the turnId returned by turn/start, before opening/attaching the secondary.
- Handle a matching notification arriving before the turn/start response. Unrelated thread/turn notifications never unblock the wait.
- Keep one shared bounded timeout for startup and completion. A missing start times out and cleanup interrupts/archives only the owned turn/thread; timers and sockets are cleaned.
- Preserve early-callback rejection, original approval decline, secondary-callback rejection, profile/version validation, and one-thread/one-turn accounting. A server-returned error is never retried or converted to supported.
- Update synthetic fixtures to emit native-style turn/started. Tests deterministically reproduce response-before-start ordering and pin correlation, missing start, completion timeout and early callbacks.
- Run focused/full wake and repo checks. Re-run direct stock0.169 native probe without a proxy, including preflight first-originator initialization. No native automatic-wake claim without a separate test.

## Events

### verdict — 2026-11-18T16:28:30Z — unknown
<!-- event {"id":"01M7QQT1DP0Q3B367N17S3E5KN","kind":"verdict","created_at_ms":1795019310518,"author":null} -->

```event-payload
{
  "outcome": "confirmed",
  "gate": "go",
  "implemented": 29,
  "missing": 0,
  "divergent": 0,
  "criteria": [
    {
      "text": "Wait for the primary's turn/started notification matching both owned threadId and the turnId returned by turn/start, before opening/attaching the secondary.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-callbacks.mjs:62; tools/probe-codex-wake-callbacks.mjs:87; tools/probe-codex-wake-callbacks.mjs:90"
    },
    {
      "text": "Handle a matching notification arriving before the turn/start response.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-callbacks.mjs:63; tools/probe-codex-wake-callbacks.mjs:89; tools/probe-codex-wake-start-order.test.mjs:63"
    },
    {
      "text": "Unrelated thread notifications never unblock the wait.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-callbacks.mjs:62; tools/probe-codex-wake-start-order.test.mjs:67"
    },
    {
      "text": "Unrelated turn notifications never unblock the wait.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-callbacks.mjs:64; tools/probe-codex-wake-start-order.test.mjs:111"
    },
    {
      "text": "Keep one shared bounded timeout for startup and completion.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-callbacks.mjs:82; tools/probe-codex-wake-callbacks.mjs:90; tools/probe-codex-wake-callbacks.mjs:99; tools/probe-codex-wake-start-order.test.mjs:138"
    },
    {
      "text": "A missing start times out.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-callbacks.mjs:90; tools/probe-codex-wake-start-order.test.mjs:67; fresh focused35/35"
    },
    {
      "text": "Cleanup interrupts only the owned turn.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-callbacks.mjs:106; tools/probe-codex-wake-start-order.test.mjs:83"
    },
    {
      "text": "Cleanup archives only the owned thread.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-callbacks.mjs:107; tools/probe-codex-wake-start-order.test.mjs:103"
    },
    {
      "text": "Timers are cleaned.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-callbacks.mjs:103; tools/probe-codex-wake-start-order.test.mjs:117"
    },
    {
      "text": "Sockets are cleaned.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-callbacks.mjs:104; tools/probe-codex-wake-callbacks.mjs:109"
    },
    {
      "text": "Preserve early-callback rejection.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-callbacks.mjs:61; tools/probe-codex-wake-start-order.test.mjs:76"
    },
    {
      "text": "Preserve original approval decline.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-callbacks.mjs:60; tools/probe-codex-wake-start-order.test.mjs:38"
    },
    {
      "text": "Preserve secondary-callback rejection.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-callbacks.mjs:93; tools/probe-codex-wake-callbacks.mjs:13"
    },
    {
      "text": "Preserve profile validation.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-callbacks.mjs:71"
    },
    {
      "text": "Preserve version validation.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-callbacks.mjs:70"
    },
    {
      "text": "Preserve one-thread/one-turn accounting.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-callbacks.mjs:73; tools/probe-codex-wake-callbacks.mjs:86; tools/probe-codex-wake-start-order.test.mjs:53"
    },
    {
      "text": "A server-returned error is never retried.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-callbacks.mjs:101; tools/probe-codex-wake-start-order.test.mjs:91"
    },
    {
      "text": "A server-returned error is never converted to supported.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-callbacks.mjs:101; tools/probe-codex-wake-start-order.test.mjs:91"
    },
    {
      "text": "Update synthetic fixtures to emit native-style turn/started.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-start-order.test.mjs:16; docs/evidence/2026-11-18-codex-callback-start-order.md:1; focused35/35"
    },
    {
      "text": "Tests deterministically reproduce response-before-start ordering.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-start-order.test.mjs:26; tools/probe-codex-wake-start-order.test.mjs:53"
    },
    {
      "text": "Tests pin correlation.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-start-order.test.mjs:67; tools/probe-codex-wake-start-order.test.mjs:111"
    },
    {
      "text": "Tests pin missing start.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-start-order.test.mjs:67"
    },
    {
      "text": "Tests pin completion timeout.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-start-order.test.mjs:83; tools/probe-codex-wake-start-order.test.mjs:138"
    },
    {
      "text": "Tests pin early callbacks.",
      "status": "implemented",
      "evidence": "tools/probe-codex-wake-start-order.test.mjs:76"
    },
    {
      "text": "Run focused wake checks.",
      "status": "implemented",
      "evidence": "fresh node --test --test-concurrency=1 tools/probe-codex-wake*.test.mjs:35pass/0fail; docs/evidence/2026-11-18-codex-callback-start-order.json:1"
    },
    {
      "text": "Run full wake checks.",
      "status": "implemented",
      "evidence": "docs/evidence/2026-11-18-codex-callback-start-order.json:1 — final sequential244/244"
    },
    {
      "text": "Run repo checks.",
      "status": "implemented",
      "evidence": "docs/evidence/2026-11-18-codex-callback-start-order.md:1 — full run-all at ab6befc, later test-only buddy579/579+ancestor containment; fresh versions and all-profile parity exit0"
    },
    {
      "text": "Re-run direct stock0.169 native probe without a proxy, including preflight first-originator initialization.",
      "status": "implemented",
      "evidence": "docs/evidence/2026-11-18-installed-cache-native.json:1 — actual installed1.22.4 stock0.169 first originator issue14_first_originator, primary callbacks1+1, secondary0"
    },
    {
      "text": "No native automatic-wake claim without a separate test.",
      "status": "implemented",
      "evidence": "docs/evidence/2026-11-18-installed-cache-native.json:33; docs/evidence/2026-11-18-codex-callback-start-order.md:1 — limitation retained"
    }
  ]
}
```
