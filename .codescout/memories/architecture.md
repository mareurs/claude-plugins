# Workspace Architecture

## Project Map

| Project | Purpose |
|---|---|
| `root` (claude-plugins) | Claude Code plugin marketplace: `codescout-companion` (tool routing + codescout MCP companion) and `sdd` (SDD governance). Bash + Markdown. |
| `buddy` | Himalayan companion plugin: mood-reactive statusline, 12 specialist personas, codescout `[cs-hint]` heuristics. Bash + Python. |

## Repository Layout

buddy lives at `buddy/` inside the claude-plugins repo. Both plugins are co-located; the marketplace catalog is at `.claude-plugin/marketplace.json` at repo root.

## Cross-Project Dependencies

- buddy's `cs_heuristics.py` watches for `mcp__codescout__*` tool calls — it's tightly coupled to codescout being active in the same session
- codescout-companion's `pre-tool-guard.mjs` blocks native Read/Grep/Glob/Edit — buddy respects this same discipline in its Python scripts
- Both plugins emit hook output via the same Claude Code JSON protocol (`hookSpecificOutput.additionalContext` / `permissionDecision`)

## Hook Surface (codescout-companion)

Wiring: Claude Code runs the tool hooks in the mod `hooks/register.ts` (one `tool.call` hook per check group, over the pure cores of `hooks/core/`, which must not import `node:`, and the Io port `io-mod.mjs`); `.claude-plugin/plugin.json` → `hooks/hooks.json` holds `modules` plus the command hooks of the other events. Codex reads `.codex-plugin/plugin.json` → `hooks/codex-hooks.json` (20 command hooks; the rows below for `pre-edit-guards.mjs`, `cs-post-tool.mjs` and `pre-tool-guard.mjs` describe those Codex command hooks; `io-node.mjs` is their Io port). `detect-tools.sh` is a sourced *library* (sets HAS_CODESCOUT / BLOCK_READS / WORKSPACE_ROOT), not an event hook. `*.test.sh` / `*.fixtures.jsonl` are tests, not hooks. `il3-deny-hook.sh` exists but is NOT wired — and since **1.16.9** neither is any `run_command` hook: `il3-warn-hook.mjs` was deleted in `a989d73`, so that matcher carries nothing and IL3 is enforced server-side only, by codescout's `src/util/path_security.rs`.

**Every hook below is `.mjs`, not `.sh`** — the 1.14.0 cross-platform port renamed all of them, and this table said `.sh` for months afterwards. `detect-tools.sh` and the unwired `il3-deny-hook.sh` are the only genuine `.sh` files left in `hooks/`, and neither is a wired event hook. Re-derive the table from `hooks/codex-hooks.json` (command hooks) and `hooks/register.ts` (the mod) rather than trusting it; the source repo's copy is not what a running profile loads.

| Event / matcher | Hook | Purpose |
|---|---|---|
| SessionStart | `session-start.mjs` | injection budget, drift warnings, auto-reindex, memory/skill pointers |
| SubagentStart | `subagent-guidance.mjs` | send a pointer of about 3.4 KB: load the tools, enter the project, pick a tool, what to read on demand (`server_instructions` reach a subagent only after its first tool call) |
| UserPromptSubmit | `constitution-brief.mjs` | buddy-constitution brief; also resolves `/buddy:summon` before the slash command runs, spilling an oversized persona payload to a guard-exempt file under `.buddy/<sid>/` and injecting a pointer |
| PreCompact | `constitution-epoch-bump.mjs` | bumps the constitution epoch across a compaction |
| PreToolUse `Edit\|Write\|mcp__codescout__.*` | `pre-edit-guards.mjs` | one process for the five write-time checks, each loaded only when its scope matches: `principal-stamp` (every codescout call; rewrites the input), `worktree-write-guard` (codescout edit tools; deny), `constitution-guard` (native and codescout edits; deny once per rule and session) `pre-edit-dirty-check` (native and codescout edits; advice once per file and session) and `pre-edit-hint` (`mcp__codescout__edit_code` only; the recon pointer, once per session). The answer joins every deny reason, every advice text and the stamped input into one document; a check that throws is skipped. Each check keeps a standalone entry (`isMain`) for its tests and the Codex manifest. Merged 2026-11-28: a codescout edit went from 4 processes (316 ms on Linux) to 1 (128 ms), and `edit_code` from 5 to 1; a read-only codescout call costs 7 ms more (63 to 70 ms). Earlier note on the constitution matcher: The matcher is deliberately NOT `worktree-write-guard`'s set: it adds native `Edit`/`Write` |
| PostToolUse `mcp__.*__(symbols\|run_command\|read_file\|…\|librarian)\|mcp__codescout__.*` | `cs-post-tool.mjs` | one process for the two checks that follow a codescout call: `cs-liveness` (clears the redirect breaker and stamps the rendezvous slot, for the tool names of `LIVENESS_TOOL` on any server) and `cs-verified-relocate` (moves a verified `advice` into `[cs-verified]` context; tests its own scope). `timeout` stays 5. It never calls `process.exit` after the write, because the relocated result can be large. Each check keeps a standalone entry. Merged 2026-11-28: 88 ms to 50 ms on Linux after a codescout call. |
| PreToolUse `Grep\|Glob\|Read\|Bash\|Edit\|Write` | `pre-tool-guard.mjs` | hard-block native reads/edits on source files. For `Bash` it first runs `git-worktree-guard.mjs` (guard git ops under worktrees) and `door-shell-guard.mjs` (heredoc and quoting hazards of `codescout call`/`box`/`doc`) in the same process: one hook process per Bash call, and each guard keeps its standalone entry for tests and the Codex manifest |
| PreToolUse `mcp__.*__run_command` | **none since 1.16.9** | `il3-warn-hook.mjs` deleted (`a989d73`). A `contextPreToolUse` advisory can never block, so it was redundant when the server refused and wrong when the server allowed; its hand-copied regex called `ls`/`cat`/`find`/`grep`/`git` unbounded, which its own message called bounded. **Do not re-add a mirror of a server-side predicate.** |
| PreToolUse `mcp__.*__read_file` | **none since 1.20.4** | `il4-deny-hook.mjs` deleted (`bb24b7f`). The server had folded its Markdown reader into `read_file`: the hook denied the only tool that could still serve a markdown read and redirected to one the server no longer registers, deadlocking every such read. Same lesson as the row above — **do not re-add a hook that mirrors a rule the server no longer enforces.** Post-mortem: codescout `docs/issues/archive/2026-09-03-il4-deny-hook-will-deadlock-markdown-reads-after-the-fold.md`. |
| PreToolUse `mcp__codescout__edit_code` | `pre-edit-hint.mjs` | edit_code usage hint |
| PreToolUse `Agent` | `pre-task-hint.mjs` | per-dispatch recon nudge (matcher `Agent`, NOT `Task` — see `agent-dispatch-hooks`) |
| PreToolUse `Agent` | `explore-inject.mjs` | explore bootstrap injector — rewrites the dispatch prompt (abs path + codescout routing). Codex: `updatedInput.prompt`. Claude Code: the mod's `agent.spawn` hook, because auto mode refuses a call whose input a hook changes |
| PostToolUse `EnterWorktree` | `worktree-activate.mjs` | activate codescout project for the new worktree |
| PostToolUse `mcp__.*__workspace` | `cs-activate-project.mjs` | sync codescout active project on workspace switch |
| Stop | `goal-stop-hook.mjs` | goal / stop-gate check |

## Shared Infrastructure

- `./tests/run-all.sh` — root plugin bash test suite
- `buddy/` — pytest suite (`cd buddy && pytest`)
- `./scripts/check-versions.sh` — version consistency validator (plugin.json vs README.md vs marketplace.json)
- CI: `cross-platform-hooks.yml` (hook smoke test on three systems) and `auto-bump.yml` (tests, then version bumps, on a merge to `main`). `scripts/release.sh` runs the full suite locally

## Plugin Install Records

Every Claude Code profile in the local release roster that has the plugin receives a cache
update and a matching install record. Each install path stays inside its owning profile.
