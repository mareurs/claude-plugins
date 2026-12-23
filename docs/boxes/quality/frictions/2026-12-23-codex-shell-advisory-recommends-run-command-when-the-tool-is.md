---
kind: entry
status: fixed-verified
title: Codex shell advisory recommends run_command when the tool is unavailable
closed: 2026-12-23
created: 2026-12-23
entry_kind: friction
friction_kind: wrong-guidance
log:
- '2026-12-23 inbox created codescout:986e20a8-71f3-4d22-b814-26b1e187157d'
- '2026-12-23 inbox -> fixed-verified codescout:anonymous'
status_since: 2026-12-23
tool: PreToolUse
---

Observed in a Codex API session on 2026-12-23. Native shell calls completed but repeatedly received "Use codescout run_command for routine shell work. Codex handles execution and any native approval for this call." Discovery of the current tool inventory showed no Codescout tools. As a control, the active profile's `codex mcp list` showed session-bridge and no codescout server. Continued using the native shell and the Codescout CLI.

The advisory text is in `codescout-companion/hooks/core/pre-tool.mjs`, in the Codex branch for Bash payloads without `sandbox_permissions`. The user-visible symptom is distinct from the workstation configuration tracked in [[2026-12-23-codex-on-this-machine-has-no-codescout-mcp-server-configured]]: the hook tells the agent to invoke a tool its session cannot access.

## Closed

Fixed in cd74efc6. The core fixture and native approval integration fixture confirmed that a command-only Codex payload produces no tool recommendation. The explicit native approval and ordinary routing controls passed.
