---
kind: entry
status: open
title: 'Probe at /tmp: the engine refuses $.fs.write at tool.call for a path not allowed, and the companion guard stood down and let writes through'
created: 2026-11-29
entry_kind: fact
log:
- '2026-11-29 open created codescout:87b3af9e-1fe7-4321-a137-4e0f94c24bd0'
status_since: 2026-11-29
---

**What:** Two findings from checking repl-files-probe with scope /tmp/ (build 2.1.332, 2026-11-29).

(1) The engine refuses a hook's own $.fs.write inside a Write tool.call when the model's Write is not an allowed call: "$.fs.write: this repeats a Write call that is not allowed; serve an allowed call at tool.run". A scratchpad path worked (pre-allowed); a new directory under /tmp did not. Read of a missing file is plain ENOENT. So answering Write at tool.call only works where the permission check already allows the write; for other paths the answer belongs at tool.run, which runs after the call is allowed (read the event's doc in the types before building it). Read is not affected.

(2) The companion guard stands down after several native calls in a row get no codescout answer ("codescout-companion stood its guard down for this call", counting 4, 5, 6 redirects). While it is down a native Write outside the project's allowed folders goes through: two test files, .x-outside2.txt and .x-outside3.txt, were created in the repository and removed by hand (git status clean). My probe's denies counted as unanswered redirects, which is how the breaker fired. It re-arms when a call to a tool the redirect names answers: a run_command and a read_file call did it, and the next native Read was redirected again.

**How to apply:** never test a guard's deny with a write that would succeed if the guard is down; test with a Read, or on a path that does no harm. When a probe makes native calls in a row, call codescout run_command between them.
