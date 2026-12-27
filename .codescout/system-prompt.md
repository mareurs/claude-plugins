# Claude Plugins — Code Explorer Guidance

## Entry Points

### codescout-companion
- `codescout-companion/hooks/register.ts` — the Claude Code mod: the tool hooks, on `tool.call`. Command hooks: `hooks/hooks.json` (Claude Code) and `hooks/codex-hooks.json` (Codex). Start here for any hook question.
- `codescout-companion/hooks/core/` — the decisions both hosts share: `pre-tool.mjs` (native calls on source), `edit-guards.mjs`, `post-tool.mjs`, `agent-hooks.mjs`. The `.mjs` files in `hooks/` are thin entries over them.
- `codescout-companion/hooks/session-start.mjs`, `subagent-guidance.mjs` — what a session and a subagent are told at the start
- `codescout-companion/hooks/lib.mjs` — `detectFor()`: is codescout configured, is `block_reads` off; fails open
- `scripts/release.sh` — the one-command release; `scripts/check-versions.sh` — version validator

### buddy
- `buddy/hooks/hooks.json` → `hooks/run.mjs` → `hooks/hook_dispatch.py` → `DISPATCH` in `buddy/scripts/hook_entry.py`; the state handlers are in `scripts/hook_helpers.py`
- `buddy/scripts/buddha.py` — `derive_mood()`, the mood chain (priority order in its docstring)

Which file handles which event, and the wiring rules: memory `architecture`.

## Navigation

1. Hook behaviour → `symbols(path="codescout-companion/hooks/core/<file>")`, then `symbols(name=<fn>, include_body=true)`
2. Before you edit a shared function → `references(symbol, path)`; confirm a zero with `grep(pattern, whole_word=true)`, because the `.ts` mod, the `.mjs` hooks and the bash tests call each other across languages
3. Docs, specs, SKILL.md → `read_file(path)` for the heading map, then `heading="## …"`; edit with `edit_file(path, heading=…, action=…)`; trackers go through `codescout call doc`

Names: the dispatch tool is `Agent`, not `Task`: a matcher on `Task` never fires. `sdd-misc-plugins` is the marketplace key; the repository is `claude-plugins`.

## Project Rules

- Versions, releases, how hooks and skills load, tests before a bump: `CLAUDE.md` § Version Management, § Plugin Install Path and § Testing
- `PostToolUse:Agent` fires when the agent is launched; use `SubagentStop` for its completion
- A hook exits 0 on any error and denies through its JSON, never through an exit code (one exception: `wake-on-job-end.mjs`)
