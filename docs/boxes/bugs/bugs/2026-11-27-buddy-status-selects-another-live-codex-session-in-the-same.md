---
kind: entry
status: fixed
title: Buddy status selects another live Codex session in the same checkout
closed: 2026-11-27
created: 2026-11-27
entry_kind: bug
log:
- '2026-11-27 open created codescout:anonymous'
- '2026-11-27 open -> fixed codescout:anonymous'
severity: medium
status_since: 2026-11-27
---

## Summary

Buddy 0.12.6 can read another live session's state when two Codex processes share a checkout. The same resolver is used by multiple Buddy commands.

## Reproduction

Run two Codex CLI 0.172.0 sessions with Buddy enabled in a disposable checkout. Pause the first session after SessionStart, start the second in the same directory, and run `$buddy:source-command-status` in the first. A local scripted Responses API staged both real sessions so the second remained active while the first ran the diagnostic. The first tool shell contained its own correct `CODEX_THREAD_ID` and `CODEX_SESSION_ID`. The command selected the second session's ID and state. Two PID-index entries existed.

## Root cause

`buddy/scripts/state.py` checked the OpenCode environment and verified process ancestry, then fell back to the checkout's last-writer pointer. The native Codex tool shell in the replay did not resolve a PID mapping. The resolver had no step for the Codex IDs available in that shell.

## Fix and verification

Keep the verified ancestry lookup, then consult the Codex thread ID and root session ID before the shared pointer. Accept only IDs naming local Buddy state. The two positive regression cases failed before the fix. All 590 Buddy tests passed afterward. The two-session replay with the fixed source resolver selected the calling session while the shared pointer still named its peer. The installed release supplied the actual hooks during the replay.

## Fix provenance

- **SHA:** 7277d991ade5f16c23f1e13676525689e69c237e (main)
- **patch-id:** 8e9d6b99dab9e5d2c20051ce3307f14567015350

## Closed

The Codex command resolver now selects native session state before the shared pointer. Verified against two simultaneously active Codex CLI sessions and the full Buddy pytest suite. The fix is committed in source and awaits a Buddy release.
