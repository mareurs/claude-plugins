---
kind: entry
status: fixed-verified
title: The wake for a finished background job is labelled Stop hook blocking error, so a job that exited 0 reads as a hook failure
closed: 2026-12-28
created: 2026-12-20
entry_kind: friction
friction_kind: other
log:
- '2026-12-20 inbox created codescout:ed4fc7b4-ee55-4681-b51b-c8fc01684e32'
- '2026-12-28 inbox -> fixed-verified codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
severity: low
status_since: 2026-12-28
tool: run_command
---

Every background job of run_command that ends sends the wake text: Stop hook blocking error from command PostToolUse:mcp__codescout__run_command: codescout background job @bg_... ended: exited 0 after 2m 9s. Seen about fifteen times in one session, always for a job that exited 0 or 101 as the test result said. The label says blocking error although nothing blocked. An agent has to learn that the label means nothing, and a reader of the transcript sees a stream of errors. Wanted: a label that says a job ended, with the exit code as the only signal of failure.

## Evidence (auto)

- row 431216 · call:doc · - · 2026-11-23 18:08:26.005 · kind "collection" is not an entry kind, and `collection` makes an entry; pass the entry kind in `kind`
- row 431211 · call:doc · - · 2026-11-23 18:08:17.563 · an entry's path comes from its collection and title, so `collection` takes no `rel_path`; remove rel_path

**Moved from:** codescout `quality/frictions` entry `2026-11-23-the-wake-for-a-finished-background-job-is-labelled-stop-hook` (2026-12-20): the text is produced by a companion hook, so the owner is this repository.

## Closed

Fixed on 2026-12-28: `rewakeMessage` and `rewakeSummary` on the watcher in `codescout-companion/hooks/hooks.json`. Checked in one headless session with and one without the option. Claude Code marks both options as internal, so a later version may drop them; `tests/test-manifest-split.sh` pins only that we send them.
