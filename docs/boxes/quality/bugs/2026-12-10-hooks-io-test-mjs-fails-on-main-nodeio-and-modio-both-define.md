---
kind: entry
status: fixed
title: 'hooks/io.test.mjs fails on main: nodeIo and modIo both define rename (line 226)'
closed: 2026-12-10
created: 2026-12-10
entry_kind: bug
log:
- '2026-12-10 open created codescout:d10869c4-fb1b-4592-8bd2-197aa058f794'
- '2026-12-10 open -> fixed codescout:d10869c4-fb1b-4592-8bd2-197aa058f794'
severity: low
status_since: 2026-12-10
---

**What happens:** `node codescout-companion/hooks/io.test.mjs` fails one test, "pid and rename: nodeIo has both, modIo has neither". At `io.test.mjs:226` the assertion `strictEqual(modIo.rename, undefined)` gets `[AsyncFunction: rename]`. Reproduced on main 47531fa7 and on the branch `feat/box-layout-default-layout` (the branch changes nothing under `hooks/`): the same output, pass 23, fail 1.

**Found by:** the final review of the box-layout default-layout plan, while it checked the 11 failing suites of `tests/run-all.sh` (10 of them fail on the missing `ws` package; this one is a real assertion).

**Not known:** whether `modIo` should lose `rename` or the test should expect it. Read `io.test.mjs:210-230` and the `modIo` object before you decide.

## Closed

The test was stale, not the code: commit d743dc23 gave modIo a rename on purpose (Claude Code rendezvous liveness). io.test.mjs now asserts that modIo.rename is a function and that pid stays undefined without CLAUDE_PID. io.test.mjs passes 24 of 24.
