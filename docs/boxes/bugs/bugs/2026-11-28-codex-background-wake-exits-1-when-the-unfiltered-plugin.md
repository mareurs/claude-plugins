---
kind: entry
status: open
title: Codex background wake exits 1 when the unfiltered plugin list exceeds 15 seconds
created: 2026-11-28
entry_kind: bug
log:
- '2026-11-28 open created codescout:anonymous'
status_since: 2026-11-28
---

**Summary:** On the main Linux Codex 0.172.0 profile, the `codescout-wake.mjs` PostToolUse hook can spend 15 seconds querying the plugin registry and exit before launching background wake. The configured matcher is `mcp__codescout__run_command`.

**Symptom:** Codex displayed `Hook failed` and `hook exited with code 1`.

**Reproduction:** Checkout at `21199fe75ea98d2aca1d84aadd838654baaec3cb`. With the enabled local wake adapter, run `printf '%s' '{}' | node ~/.codex/hooks/codescout-wake.mjs` and check the exit status. Compare `timeout 17s codex plugin list --json` with `codex plugin list --marketplace sdd-misc-plugins --json`.

**Root cause:** `codescout-companion/background-wake/codex-hook.mjs:67` queries the unfiltered plugin registry synchronously with a 15-second timeout. The installed launcher has the same call. A timeout produces the registry error at line 71, then exits 1.

**Evidence:** Direct invocation exited 1 after 15.1 seconds with `codescout-wake: cannot query installed Codex plugins`. An independent unfiltered listing exceeded 17 seconds. In a subsequent comparison the unfiltered listing exceeded 16 seconds, while the filtered listing returned the enabled `codescout-companion` 1.23.15 in 0.16 seconds. The local runtime database and thread history provided no matching hook completion record for the original report, and the reason for the unfiltered command's delay remains unverified.

**Fix:** Pending.

**Tests added:** No code change. The reproduction uses the installed launcher.

**Resume:** Trace why unfiltered registry enumeration stalls, then evaluate scoped lookup while preserving installs from other marketplaces.
