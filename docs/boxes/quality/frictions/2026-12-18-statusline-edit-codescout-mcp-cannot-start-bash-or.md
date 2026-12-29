---
kind: entry
status: wontfix
title: 'Statusline edit: Codescout MCP cannot start bash or TypeScript language servers and native patch is blocked'
closed: 2026-12-29
created: 2026-12-18
entry_kind: friction
log:
- '2026-12-18 inbox created codescout:83373140-65e2-44d4-93d2-a4118af51a70'
- '2026-12-29 inbox -> wontfix codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
severity: med
status_since: 2026-12-29
---

**Promoted from:** scratch box of session _codex-01a28856-6f30-7442-aed1-665f7ce400ff, entry 2026-12-18-statusline-edit-codescout-mcp-cannot-start-bash-or (moved by the root view of session 7a05134e-577a-4158-9663-f8a22cba03d2)

## Now

2026-12-19, Codex in the main checkout: Codescout references resolved the Bash definition and both call sites of `statusline/bin/statusline.sh` `format_remaining`, and the TypeScript definition and production call site of `code-status/hooks/format.ts` `effectiveWindow`. No language-server startup error recurred. The original cause is still open; capture the startup error and server stderr on recurrence.

## Closed

Not reproduced on 2026-12-19, nor on 2026-12-29 (`references` answered for `format_remaining` in `statusline/bin/statusline.sh`, 3 places). The startup error and the server's stderr were never captured, so no cause can be fixed. runtime/residuals 2026-12-29-statusline-editing-bash-and-typescript-references-worked-in stays open for a recurrence.
