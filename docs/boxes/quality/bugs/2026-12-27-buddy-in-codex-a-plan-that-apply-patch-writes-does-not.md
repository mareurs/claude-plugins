---
kind: entry
status: fixed
title: 'buddy in Codex: a plan that apply_patch writes does not become the active plan'
claimed_by: a703132e-7c6c-4bb0-a792-a09ab1016d6e
closed: 2026-12-28
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-28 open -> taken codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-28 edited:claimed_by codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-28 taken -> fixed codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
severity: low
status_since: 2026-12-28
---

**Seen (run):** `detect_plan_touch` answers nothing for a recorded `apply_patch` that adds `docs/superpowers/plans/p.md`, and the path for an `Edit` of the same file.

**Cause:** `detect_plan_touch` (`buddy/scripts/hook_helpers.py`) takes the path of a call from `PLAN_TOOL_PATH_KEYS`. `apply_patch` is not in the table and carries no path, only the patch text in `tool_input.command`. So `track_active_plan` sets no plan, and `/buddy:focus` shows none.

**Not affected:** a plan written through codescout, which is the only way where the companion's redirect is on: it refuses a native patch.

**Fix, not started:** `callPaths` in `codescout-companion/hooks/core/lib-core.mjs` reads the files of a patch, but it is JavaScript of another plugin and buddy's hook is Python. A fix needs a second reader of the patch grammar in Python.

## Closed

Fixed in `2fdea8a0` and `1f20273b` (2026-12-28), released locally in companion 1.30.7 and buddy 0.15.2. `_patched_files` in `buddy/scripts/hook_helpers.py` reads the headers as `callPaths` does; a patch also counts as an edit. Checked in the real Codex 0.180.0: the plan that `apply_patch` adds becomes the active plan.
