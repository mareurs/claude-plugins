---
kind: entry
status: open
title: agy hooks with a 5 s timeout fail on a loaded machine
created: 2026-12-29
entry_kind: residual
log:
- '2026-12-29 open created codescout:272998ed-db43-4127-baae-e9e439a9071e'
status_since: 2026-12-29
---

**Seen 2026-12-29** in the agy CLI logs, during heavy load (load average up to 273 on 64 CPUs, a deliberate load test): the session-bridge Stop hook (harnesses/agy/session-bridge/hooks.json, timeout 5) failed at 11:54:31 with context deadline exceeded. In the same period harnesses/agy/statusline.py was killed 8 times, each failure 1/30, and a repository-local PostInvocation hook hit its 5 s limit.

**Measured on the status line** under that load: median 0.1 s; 3 of 120 runs over 5 s, worst 12.9 s; in a per-step run scan_transcript took 9.06 s of 9.14 s. The stalling system call was not found. The operator chose to leave the script unchanged.

**Not measured:** whether a failed Stop hook loses a session-bridge message.

**Last try the same day:** 426 runs under strace -f -T while the load average fell from about 70 to 17: none over 4 s, slowest 1.05 s.

**What stops it:** the failures need heavy load; if they appear on a calm machine the cause is different. To find the call, run the script under strace -f -T during the next heavy load and keep the calls of runs over 4 s.
