---
kind: entry
status: fixed
title: 'The Codex principal stamp may never land: updatedInput goes out without permissionDecision allow'
closed: 2026-12-27
created: 2026-12-27
entry_kind: bug
log:
- '2026-12-27 open created codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
- '2026-12-27 open -> fixed codescout:a703132e-7c6c-4bb0-a792-a09ab1016d6e'
severity: medium
status_since: 2026-12-27
---

**Not reproduced on the present Codex.** On 0.167.1 an `updatedInput` without `permissionDecision: "allow"` was ignored (memory `research/codex-hook-measurements-20261111`). `codescout-companion/hooks/pre-edit-guards.mjs` sends it that way. 0.180.0 is installed and was not measured.
**Effect if true:** in Codex a subagent shares the guide ledger of its parent, while `codescout-companion/README.md` § `principal-stamp.mjs` says that the stamp runs.
**Next:** one run on the present Codex that reads the input which reaches the server.

## Fix provenance

- **SHA:** 87fe1ca2 (main)
- **patch-id:** e59ac911a98be7b6c3ff097023e2199f958d4cf5

## Closed

Confirmed on Codex 0.180.0 with a fake model, a fake server and a real spawned subagent: without `allow` the server got the original arguments. `pre-edit-guards.mjs` now adds `permissionDecision: "allow"` to the stamp when the host is Codex, and the stamp reaches the server. `allow` does not skip Codex's own approval: a call that needs one is still refused in `codex exec` (`approval_policy` on-request, and the MCP approval mode prompt). A second session measured the same on its own. Outside Linux the host is not recognized, so there the stamp still goes out without `allow` and is dropped. Method: memory `research/codex-hook-measurements-20261111`.
