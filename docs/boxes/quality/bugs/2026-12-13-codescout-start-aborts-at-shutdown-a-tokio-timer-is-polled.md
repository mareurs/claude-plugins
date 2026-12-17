---
kind: entry
status: open
title: 'codescout start aborts at shutdown: a tokio timer is polled after the runtime began to shut down (tokio time/entry.rs:602)'
created: 2026-12-13
entry_kind: bug
log:
- '2026-12-13 open created codescout:4d967597-d8b8-4428-a36a-0f76d744d8d6'
severity: medium
status_since: 2026-12-13
---

**Belongs to the codescout repository** (`/home/marius/work/claude/codescout`, binary `codescout start`). Filed here because that checkout is outside the working copy of the session that found it; move it to the codescout bugs box.

**Symptom (OBSERVED 2026-12-14):** `codescout start` aborts with `SIGABRT` at shutdown. Six cores today (01:11:28, 01:12:33, 01:12:44, 01:13:01, 01:13:58, 01:20:08 EET; pids 2400370, 2668085, 2674401, 2681489, 2700775, 3100666). Earlier cores: 2026-12-12 11:40 and 11:51. `coredumpctl list` shows them; KDE's kcrash/drkonqi reports them as crashes.

**Panic (read from core 3100666 and from `<project>/.codescout/crash.log`):**

```
tokio-1.50.0/src/runtime/time/entry.rs:602:9
A Tokio 1.x context was found, but it is being shutdown.
```

Thread `tokio-rt-worker`. The main thread was blocked in `__libc_start_main` (the runtime was being dropped). `crash.log` of `codescout/` holds six such lines for today (epoch 1797203487 to 1797204008, 01:11:27 to 01:20:08 EET) and two from 2026-12-08 18:03 (epoch 1796745781, 1796745795); a second local checkout's `.codescout/crash.log` holds three (2026-12-08 19:45, 2026-12-12 11:40 and 11:51). The two 2026-12-12 cores match those lines. `panic = "abort"` in the release profile turns the panic into the abort.

**Reading:** a `tokio::time` future (`sleep`, `timeout`, `interval`) is polled by a worker after the time driver shut down, so a task with a timer outlives the runtime drop that starts after `service_exit`.

**Not found:** the task. The core's binary is stripped (`cargo rb` = `--release --features server-stack`), and three rebuilds with debug info (commits 0463a3d19, 744fa5de8, 29e1e85f7) gave a `.text` of 0x1ca15f1 and 0x1ca1a71 against 0x1c9edc1 in the live binary, so the core's addresses do not map.

**Not reproduced:** about 600 starts of `codescout start` with an MCP handshake and a stop by SIGINT alone, by Claude Code's sequence (SIGINT, 100 ms, SIGTERM, 400 ms, SIGKILL), with and without tool calls, serial and 8 at once: 0 aborts. Under that sequence most servers did not exit in 500 ms and died by SIGKILL, so the abort needs a graceful shutdown that finishes (the runtime drop).

**Next step:** build the live binary once with `CARGO_PROFILE_RELEASE_STRIP=false CARGO_PROFILE_RELEASE_DEBUG=1 cargo rb`, wait for the next abort, then `coredumpctl gdb <pid>`, `bt`.
