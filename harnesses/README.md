# Other harnesses

This directory holds integrations for coding harnesses other than Claude Code. Each
adapter owns its installation instructions, runtime extensions, tests, and any
harness-specific safety boundary. Shared workflows and skills remain in the existing
plugin packages; an adapter should reference them rather than copy them.

## Available adapters

| Harness | Directory | What it provides |
|---|---|---|
| [Pi](./pi/) | `pi/` | Codescout MCP routing, companion status widget, recon/skill wiring, a fail-closed shell-egress guard, and read-only local session snapshots. |
| [OpenCode](./opencode/) | `opencode/` | OpenCode v2 plugins bridging this repo's plugins: codescout-companion (source-redirect guard, routing directive, skills), sdd (spec and review guards, approvals, banner, skill and commands), legible (an agent with the Explanatory STE style, its skill), session-bridge (list and ask other OpenCode sessions through a read-only fork), buddy (its hooks, specialist skills, `/buddy-*` commands and the spirit animal in the sidebar), statusline (a TUI row under the prompt) and hint-echo (toasts showing the advisories hooks give the model). Read its §Verified vs asserted before filing a gap as a bug. |
| [Codex](./codex/) | `codex/` | The status line of the `code-status` mod in the Codex footer. The plugins themselves load through the Codex marketplace, not from here. |
| [Antigravity CLI (agy)](./agy/) | `agy/` | Native `agy` plugin bundles for `session-bridge` (MCP server, `SessionStart`/`PreInvocation` notice hooks, `coordinating-sessions` skill), `codescout-companion` (10 skills, `SessionStart`/`PreInvocation`/`PreToolUse` adapters over `codescout-companion/hooks/core/`), `buddy` (12 specialist skills) and `legible` (`explain` skill). |

## Adding an adapter

Create a named subdirectory (for example `github-copilot/`) only when
there is an actual maintained integration. Document its install command, configuration
location, supported Codescout capabilities, tests, and limitations in that adapter's
README. Do not create empty placeholder directories: they do not communicate a
supported integration and are not retained by Git.
