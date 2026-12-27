---
kind: entry
status: open
title: 'The Codex principal stamp may never land: updatedInput goes out without permissionDecision allow'
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
severity: medium
status_since: 2026-12-27
---

**Not reproduced on the present Codex.** On 0.167.1 an `updatedInput` without `permissionDecision: "allow"` was ignored (memory `research/codex-hook-measurements-20261111`). `codescout-companion/hooks/pre-edit-guards.mjs` sends it that way. 0.180.0 is installed and was not measured.
**Effect if true:** in Codex a subagent shares the guide ledger of its parent, while `codescout-companion/README.md` § `principal-stamp.mjs` says that the stamp runs.
**Next:** one run on the present Codex that reads the input which reaches the server.
