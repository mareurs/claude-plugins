---
kind: entry
status: duplicate
title: edit_code on a file of another checkout refuses with 'Failed to read file for didOpen' and does not name the workspace parameter
closed: 2026-12-15
created: 2026-12-15
entry_kind: friction
log:
- '2026-12-15 inbox created codescout:02d13af3-f848-4eb0-b0c8-f880594cbccf'
- '2026-12-15 inbox -> duplicate codescout:02d13af3-f848-4eb0-b0c8-f880594cbccf'
status_since: 2026-12-15
---

**What happened (2026-12-15):** The active project was claude-plugins. `edit_code(action=insert, path=src/tools/output_buffer.rs, ...)` was meant for a worktree of the codescout repository. It answered `Failed to read file for didOpen: "/home/marius/work/claude/claude-plugins/src/tools/output_buffer.rs"`. The text names a path under the active project and no cause.

**Cost:** one retry. The fix was the `workspace=<absolute path>` parameter, which the error does not mention. `edit_file` with a wrong root says the file is missing; this refusal says nothing of the root.

**Fix:** when the file is missing under the active root, say so and name `workspace=<absolute root>` as the way to address another checkout.

**Severity:** low.

## Closed

Fixed in codescout, merged into experiments as 232001a07 (branch fix/edit-code-missing-file, commit 68c379bb0, deleted): a path missing under the root answers "file not found" and names workspace=. Its test covers remove, replace, insert and rename.
