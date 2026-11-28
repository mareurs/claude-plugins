---
kind: entry
status: fixed
title: Codex background wake exits 1 when the unfiltered plugin list exceeds 15 seconds
closed: 2026-11-28
created: 2026-11-28
entry_kind: bug
log:
- '2026-11-28 open created codescout:anonymous'
- '2026-11-28 open -> fixed codescout:anonymous'
status_since: 2026-11-28
---

**Summary:** On the main Linux Codex 0.172.0 profile, the `codescout-wake.mjs` PostToolUse hook can spend 15 seconds querying the plugin registry and exit before launching background wake. The configured matcher is `mcp__codescout__run_command`.

**Symptom:** Codex displayed `Hook failed` and `hook exited with code 1`.

**Reproduction:** Checkout at `21199fe75ea98d2aca1d84aadd838654baaec3cb`. With the enabled local wake adapter, run `printf '%s' '{}' | node ~/.codex/hooks/codescout-wake.mjs` and check the exit status. Compare `timeout 17s codex plugin list --json` with `codex plugin list --marketplace sdd-misc-plugins --json`.

**Root cause:** `codescout-companion/background-wake/codex-hook.mjs:67` queries the unfiltered plugin registry synchronously with a 15-second timeout. The installed launcher has the same call. A timeout produces the registry error at line 71, then exits 1.

**Evidence:** Direct invocation exited 1 after 15.1 seconds with `codescout-wake: cannot query installed Codex plugins`. An independent unfiltered listing exceeded 17 seconds. In a subsequent comparison the unfiltered listing exceeded 16 seconds, while the filtered listing returned the enabled `codescout-companion` 1.23.15 in 0.16 seconds. The local runtime database and thread history provided no matching hook completion record for the original report, and the reason for the unfiltered command's delay remains unverified.

**Fix:** The launcher passes `--disable remote_plugin` for its internal registry query. Codex still selects the enabled installed version across local marketplaces. The profile's launcher was updated with its installer.

**Tests:** The existing launcher fixture now requires the remote catalog opt-out. The independent-profile launch test failed before the fix and passed after it. The background wake suite passed 210 tests. The installed launcher matched the source byte for byte and returned 0 without output on three direct invocations with an empty job payload (0.55, 0.48, and 0.37 seconds).

## Fix provenance

- **SHA:** c94b7430b821f881e41ab43eec44d6a70e77caea (main)
- **patch-id:** d34ea77c5baf25438c0f3f5934ca7939906b05b0

## Closed

The installed launcher now bypasses the remote catalog and passed the direct reproduction three times. Verification covers the reproduced plugin-lookup timeout.
