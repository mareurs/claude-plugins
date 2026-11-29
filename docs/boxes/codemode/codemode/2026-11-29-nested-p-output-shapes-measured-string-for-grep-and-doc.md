---
kind: entry
status: open
title: 'Nested p.output shapes measured: string for grep and doc, parsed object for memory and run_command; replyOf fixed'
created: 2026-11-29
entry_kind: fact
log:
- '2026-11-29 open created codescout:87b3af9e-1fe7-4321-a137-4e0f94c24bd0'
status_since: 2026-11-29
---

**What:** Measured shapes of p.output for a nested codescout call (probe v5, build 2.1.332, 2026-11-29): grep and doc give a string (the reply text); memory and run_command give the parsed JSON object (for example {exit_code, stdout} or {file_id, total_lines, hint, ...}). None is the block array that the model's own calls store, and hook notes are not in the field. The display's replyOf took only the block array, so every nested card fell back to the engine row once the result arrived.

**Fix:** committed in codescout-display/hooks/cards.ts (replyOf accepts a string and a plain object; the object is shown as JSON text) with tests in tests/cards.test.ts (169 pass). Not released: the codemode profile runs the cache copy 0.1.8, so the cards stay as they were until a release.release.sh codescout-display, or a dev copy.

**Not known:** whether a card of an object reply (memory, run_command) reads well, because the original reply text was JSON text in the block and the object re-serialised with two-space indent may differ in line breaks from it. Look at the screen after the fix loads.
