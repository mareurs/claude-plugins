---
kind: entry
status: investigating
title: Mod hook session.compact does not fire for manual /compact (CC 2.1.348)
created: 2026-12-16
entry_kind: bug
log:
- '2026-12-16 open created codescout:57ce0df8-2b93-4789-babf-e4f9d315294b'
- '2026-12-23 open -> investigating codescout:1dc07a26-147e-42aa-b3b1-9be0e2cfda7b'
severity: medium
status_since: 2026-12-23
---

**Summary:** A mod of the `user` tier never hears `session.compact` at a manual `/compact`: Claude Code's built-in `cc-plugin-sec-default` passes over its hook. The context gauge of `code-status` stays stale from `/compact` until the next reply.

**Symptom:** the hook does not run; the compaction itself completes. The debug log says `compact-probe: session.compact bypassed by cc-plugin-sec-default (tier user); beneath runs`.

**Reproduction:** a mod with one logging hook on each of `session.start`, `prompt.submit`, `command.run`, `turn.complete`, `session.measure` and `session.compact`; `claude --plugin-dir <mod> --debug-file <log>`; two prompts, then `/compact`; `grep 'bypassed by' <log>`. Without `--debug` nothing says that the hook was passed over.

**Root cause:** deliberate behaviour of Claude Code, not a fault of the mod. The hook is registered (the log lists it among the module's events), then passed over by the built-in plugin, which sits above the `user` tier.

**Evidence:** two interactive runs on 2.1.357, 2026-12-24: 0 `session.compact` entries, 1 `bypassed by` line in each log; every other hook of the same module logged. Not measured: the triggers `auto` and `precompute`, and a session where `cc-plugin-sec-default` is absent.

**Fix:** none for the event itself. In `code-status/hooks/register.tsx`, a `command.run` hook with `{ command: 'compact' }` does run, and its `next(e)` resolves when the compaction is done (2 of 2 runs ENTER, 1 of 1 EXIT). Calling `refresh($)` there is not enough: `$.session.usage()` still gave 36354 tokens, the figure of the last reply, while the transcript's `compact_boundary` said 5862 after compaction. So the hook must blank the context gauge until the next `turn.complete`. This covers the manual `/compact` only.

**Tests added:** none; nothing in the repository changed.

**Resume:** write that `command.run` hook in `code-status`, test first.

## Now

Retested 2026-12-24 on 2.1.357: still so, cause found (above). First measurement:

Measured 2026-12-16 in codemode (CC 2.1.348), mod code-status, a session.compact hook instrumented to log on entry. Three manual /compact runs wrote no entry line, while session.start, turn.complete and session.measure hooks of the same module logged normally. The types doc says session.compact "fires when the conversation is about to be compacted (/compact ...)". Consequence: no mod event fires at a manual compaction; session.measure fires only after the next response (context tokens then correct). The gauge is stale from /compact until the first reply. Also measured: /reload-plugins loads a directory-source mod from the repo working tree, not the versioned cache copy.
