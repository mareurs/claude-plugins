---
kind: entry
status: open
title: 'held: both door-guard lexers miss some case and arithmetic forms'
created: 2026-12-31
entry_kind: bug
log:
- '2026-12-31 open created codescout:dd24743c-5727-4200-8615-1fb1d5885424'
severity: low
status_since: 2026-12-31
---

**What:** `readShell` (`codescout-companion/hooks/core/pre-tool.mjs`) and `scan_shell` (codescout `src/util/path_security.rs`) both pass a live door call after, inside a quoted `$(…)` with an odd quote: `time -p case`, the pattern `(esac)`, `$((echo \)) ; …)`. These are not in their "Not read" lists. In the lists, and refused by the JS guard before the port: `function f { case`, `coproc N { case`, `]] then case`, `case <(…)`, and a subscript longer than 200 characters with a shift.

**Held:** the two lexers change together, and the porting session had no permission to edit codescout.

**Next:** change both, with the rows in both test tables.
