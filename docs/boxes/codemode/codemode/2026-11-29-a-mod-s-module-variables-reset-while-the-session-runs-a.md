---
kind: entry
status: open
title: 'A mod''s module variables reset while the session runs: a probe log in a module array loses entries'
created: 2026-11-29
entry_kind: fact
log:
- '2026-11-29 open created codescout:87b3af9e-1fe7-4321-a137-4e0f94c24bd0'
status_since: 2026-11-29
---

**What:** A mod that kept its log in a module variable (lines array, rewritten whole to one file) lost entries: the file went from 164 lines to 7 between two reads seconds apart, and the person saw redraws on screen. So the engine runs fresh instances of a mod's module while a session runs, each with module variables at their initial value. The docs (plugin-authoring skill) already say state lives in $.state atoms, never in a module variable.

**Checked by:** probe-toolrender v2, build 2.1.332, 2026-11-29: two reads of the same log file, 164 then 7 lines. The person's report: "there are redraws happening".

**How to apply:** a probe or ledger writes one file per event (own name from time plus a random suffix), never read-modify-write a shared file and never a module-level array. v3 of the probe does this (dir ~/.claude-codemode/probe-out/).

**Not known:** what triggers a fresh instance (a render, a reload at turn end, a surface). Count session.start lines in probe-out to see how many instances start per turn.
