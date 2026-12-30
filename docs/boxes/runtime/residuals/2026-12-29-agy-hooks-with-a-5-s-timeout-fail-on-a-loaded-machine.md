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

**2026-12-30, another machine (24 CPUs, natural load 16 to 76):** 428 runs under strace -f -T: p50 0.56 s, p95 1.28 s, max 5.00 s, 1 run over 4 s (strace itself slows each run). In the 5.00 s run no single system call took more than 0.5 s. The same filter found calls of 0.6 to 0.98 s (waiting on git, lstat) in runs of 2.5 and 3.2 s. So that run lost its time over many calls or between calls, not in one stalled call.

**Same day, without strace, 959 runs (load 18 to 47):** p50 0.11 s, p95 0.21 s, max 4.53 s, 1 run over 4 s. That run used 0.03 s CPU in python and 0.03 s in git, waited 0.00 s on a run queue and had 0 major faults. System-wide in its window: IO pressure 1.77 s, CPU pressure 0.03 s, memory 0.00 s (the next 4 slowest runs, about 1.7 s: IO 0.01 to 0.16 s, CPU about 0.55 s). So the long stall is a blocked wait, most likely on disk IO, not CPU and not memory. Which process (python or git) and which call: not found.

**What stops it:** the failures need heavy IO load; if they appear on a calm machine the cause is different. To name the call, sample /proc/<pid>/wchan of the script and of git while a run is older than 3 s.
