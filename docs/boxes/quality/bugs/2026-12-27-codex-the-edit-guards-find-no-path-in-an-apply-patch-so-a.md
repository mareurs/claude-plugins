---
kind: entry
status: fixed
title: 'Codex: the edit guards find no path in an apply_patch, so a constitution rule and the dirty-file advice never reach it'
claimed_by: dccb64c1
closed: 2026-12-27
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 open -> taken codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 edited:claimed_by codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 taken -> fixed codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: medium
status_since: 2026-12-27
---

**Seen (run):** `apply_patch` carries only `tool_input.command`, the patch text (`tests/fixtures/codex-payloads/pre-patch.json`). `inputPath` (`codescout-companion/hooks/core/lib-core.mjs`) reads `path`, `file_path`, `filePath` and `uri`, and answers "".

**Effect, codescout 'not detected', a constitution rule and a changed file in the repository:** `pre-edit-guards.mjs` says nothing on the patch. The same file as an `Edit` with `file_path` is denied with the rule and gets the advice.

**With codescout detected:** `pre-tool-guard.mjs` denies every patch, with an empty `File:` line, also for a file that `exemptReason` lets through as an `Edit` (`.png`).

**Fix, not started:** read the paths of the `*** Add|Update|Delete File:` and `*** Move to:` lines. One patch can name several files, so each guard that takes one path has to take a list. buddy has the same gap in `PLAN_TOOL_PATH_KEYS`.

## Closed

Fixed in 7f73ede3: `callPaths` (`hooks/core/lib-core.mjs`) gives every file that a Codex patch names, and the redirect, the constitution rule and the advice on a changed file act on each. 13 cases from recorded patches were red before. On Codex 0.180.0 with a scripted model a rule on one of three files blocked the patch and named the file. Not covered: OpenCode's own patch call (`patchText`), and buddy (its own entry). Reaches Codex with the next release.
