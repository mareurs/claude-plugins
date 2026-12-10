---
kind: entry
status: fixed
title: 'companion mod: the Windows session.start sweep passes every expired marker to one cmd /c del and fails past ~65 markers'
closed: 2026-12-06
created: 2026-11-28
entry_kind: bug
log:
- '2026-11-28 open created codescout:9cdd7e7e-6106-4e24-ae0b-afe592be19bb'
- '2026-12-06 open -> fixed codescout:2994b226-b5de-45f4-9333-f65d525eed7e'
status_since: 2026-12-06
---

**Found by the scoped re-review of the final fix wave of the tool-call-mods branch (feat/companion-tool-call-mod, head d835e58f), not yet fixed.** `sweepAlive` in `codescout-companion/hooks/register.ts` (about lines 318-337) removes expired `mod-alive/<sid>` and `<sid>.warned` markers with ONE process: `cmd /c del /q <every expired path>` on Windows. cmd.exe takes at most 8191 characters per command line; a marker path on the target machine is about 110-120 characters, so more than about 65 expired markers make `del` fail. Every later sweep contains the same files plus new ones, so it never succeeds again: the folder grows without limit and every session.start also waits for a failing `cmd` (0.2-0.5 s there). How it happens: a burst of headless `claude -p` sessions (each loads the plugin and writes a marker), then a gap of more than 7 days. POSIX `rm -f --` is not affected (ARG_MAX ~2 MB).

**Fix:** cap the expired list at about 50 paths per sweep (oldest first), one process per session.start, the rest at the next one; add a test with more expired markers than the cap (the fake `$.process.run` sees at most 50 paths, a second sweep takes the rest).

## Closed

Already fixed in 09fbd08b: sweepAlive caps the Windows del at ALIVE_WINDOWS_SWEEP_LIMIT = 50 paths, oldest first, one process per session.start. The test 'sweep: Windows deletes at most 50 expired paths, oldest first, and finishes the rest next time' passes (mod suite 180 pass).
