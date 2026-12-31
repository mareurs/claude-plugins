---
kind: entry
status: open
title: 'size: the workspace hook accepts a workspace tool of any MCP server'
created: 2026-12-31
entry_kind: bug
log:
- '2026-12-31 open created codescout:442f0c8f-de63-46dc-98b6-4c274c76b45c'
severity: low
status_since: 2026-12-31
---

**Summary:** `activateProjectContext` and the check near it in `codescout-companion/hooks/core/post-tool.mjs` match `mcp__<any server>__workspace`. A call of such a tool of another server with a `path` removes `.cs-worktree-pending` and writes the active-workspace marker.

**Evidence:** a review on 2026-12-31 ran `mcp__other__workspace` on `c67df317` and on `2a3ece7f`: the same on both.

**Fix:** None yet. Accept only the server names that codescout has on the supported hosts; a user may name the server otherwise, so this needs the list from `detect` and not a constant.
