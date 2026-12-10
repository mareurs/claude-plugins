---
kind: entry
status: fixed-verified
title: 'companion mod: the Read redirect puts codescout''s extra blocks into the file content'
closed: 2026-12-06
created: 2026-11-28
entry_kind: friction
log:
- '2026-11-28 inbox created codescout:9cdd7e7e-6106-4e24-ae0b-afe592be19bb'
- '2026-12-06 inbox -> fixed-verified codescout:2994b226-b5de-45f4-9333-f65d525eed7e'
status_since: 2026-12-06
---

**Found by the final whole-branch review of the tool-call-mods work; the behaviour predates the branch (it is the old codescout-redirect plugin's Read answer), and now reaches every companion user.** In `codescout-companion/hooks/register.ts` (Read branch, about lines 329-343) a native `Read` with `limit: 5` is answered with the file's 5 lines, then codescout's extra blocks (`<!-- auto-injected get_guide(...)`, the guide text) numbered as further lines of the file; `numLines` is inflated too. An agent reads guide text as file content. Fix: put `blocksOf(res).slice(1)` into the result's `context`, not into `file.content`, and test that `file.content` holds only the file's lines.

## Closed

Fixed in 051d7125: the Read branch of register.ts takes the first block as the file and puts later blocks into the result context. A test with a two-block reply failed before the fix and passes now; the mod suite holds 180 tests and run-all passes.
