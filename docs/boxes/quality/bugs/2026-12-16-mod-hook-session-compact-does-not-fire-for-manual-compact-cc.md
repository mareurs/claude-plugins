---
kind: entry
status: mitigated
title: Mod hook session.compact does not fire for manual /compact (CC 2.1.348)
closed: 2026-12-23
created: 2026-12-16
entry_kind: bug
log:
- '2026-12-16 open created codescout:57ce0df8-2b93-4789-babf-e4f9d315294b'
- '2026-12-23 open -> investigating codescout:1dc07a26-147e-42aa-b3b1-9be0e2cfda7b'
- '2026-12-23 investigating -> mitigated codescout:1dc07a26-147e-42aa-b3b1-9be0e2cfda7b'
severity: medium
status_since: 2026-12-23
---

**Summary:** A mod of the `user` tier never hears `session.compact` at a manual `/compact`: Claude Code's built-in `cc-plugin-sec-default` passes over its hook. The context gauge of `code-status` stays stale from `/compact` until the next reply.

**Symptom:** the hook does not run; the compaction itself completes. The debug log says `compact-probe: session.compact bypassed by cc-plugin-sec-default (tier user); beneath runs`.

**Reproduction:** a mod with one logging hook on each of `session.start`, `prompt.submit`, `command.run`, `turn.complete`, `session.measure` and `session.compact`; `claude --plugin-dir <mod> --debug-file <log>`; two prompts, then `/compact`; `grep 'bypassed by' <log>`. Without `--debug` nothing says that the hook was passed over.

**Root cause:** deliberate behaviour of Claude Code, not a fault of the mod. The hook is registered (the log lists it among the module's events), then passed over by the built-in plugin, which sits above the `user` tier.

**Evidence:** two interactive runs on 2.1.357, 2026-12-24: 0 `session.compact` entries, 1 `bypassed by` line in each log; every other hook of the same module logged. Not measured: the triggers `auto` and `precompute`, and a session where `cc-plugin-sec-default` is absent.

**Fix:** none for the event itself, which is Claude Code's. `code-status/hooks/register.tsx` now hooks `command.run` with `{ command: 'compact' }`, which does run, and takes the context gauge off the row once `next(e)` resolves; `turn.complete` brings it back. A refresh there would not do: `$.session.usage()` still gave 36354 tokens, the figure of the last reply, while the transcript's `compact_boundary` said 5862. A result text that starts with `Error` (`Error: No messages to compact`) leaves the gauge. Only the typed `/compact` is covered.

**Tests added:** four in `code-status/tests/code-status.test.tsx` ("a /compact takes the context gauge off the row, and nothing else" and the three after it).

**Resume:** nothing for the manual command. Not measured: an automatic compaction, and a turn stopped before any of its reply arrived.

## Now

Retested 2026-12-24 on 2.1.357: still so, cause found (above). First measurement:

Measured 2026-12-16 in codemode (CC 2.1.348), mod code-status, a session.compact hook instrumented to log on entry. Three manual /compact runs wrote no entry line, while session.start, turn.complete and session.measure hooks of the same module logged normally. The types doc says session.compact "fires when the conversation is about to be compacted (/compact ...)". Consequence: no mod event fires at a manual compaction; session.measure fires only after the next response (context tokens then correct). The gauge is stale from /compact until the first reply. Also measured: /reload-plugins loads a directory-source mod from the repo working tree, not the versioned cache copy.

## Fix provenance

- 6593c995, patch-id 5805d05f235f34114aebee6a057aa1dff5d2f45d
- Live, 2.1.357, 2026-12-24, `claude --plugin-dir code-status`: `ctx 9% 36k/400k` before `/compact`, no `ctx` after it, `ctx 9% 38k/400k` after the next turn (stopped with Esc).

## Closed

Claude Code passes a user's mod by at session.compact on purpose; that stays. The consequence for us, a stale context gauge after a manual /compact, is repaired in code-status through command.run and was seen live on 2.1.357.
