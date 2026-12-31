---
kind: entry
status: fixed
title: 'size: the door guard is quadratic on a long unbroken word with many separators'
closed: 2026-12-31
created: 2026-12-31
entry_kind: bug
log:
- '2026-12-31 open created codescout:dd24743c-5727-4200-8615-1fb1d5885424'
- '2026-12-31 open -> fixed codescout:dd24743c-5727-4200-8615-1fb1d5885424'
severity: low
status_since: 2026-12-31
---

**What:** `DOOR_INVOCATION` in `codescout-companion/hooks/core/pre-tool.mjs` retries `\S*\/` after every `;&|(`. 128 KB of `(` takes 11.7 s in the regex alone (measured 2026-12-31). The guard runs on every Bash command. Predates the lexer port.

**Next:** find the invocation from each `codescout` occurrence. Keep the start index that `quoted[]` is read at: a quoted command word such as `"/opt/R&D/codescout" box` must stay refused. It needs its own differential check against the regex.

## Closed

Fixed in 20f9ea9b: the search is anchored on the codescout word. 128 KB of ( takes 15 ms; 3 M random strings agree with the old regex.
