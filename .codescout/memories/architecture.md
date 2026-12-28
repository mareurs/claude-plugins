# Workspace Architecture

## Where the pieces are

- The plugins are the top-level folders with a `.claude-plugin/`; the catalog is `.claude-plugin/marketplace.json`. Adapters for other harnesses (Codex status line, OpenCode, agy, Pi) are in `harnesses/<harness>/`, each with its own README and tests.
- `sdd` (spec and review guards) and `session-bridge` (`hooks/run.sh`) have their own `hooks/hooks.json`; the sections below cover the companion and buddy.
- `codescout-companion` and `buddy` share no code. Their contract is marker files under `.buddy/<session id>/`: see "Statusline ↔ codescout-companion marker contract" in `buddy/CLAUDE.md`.

## Hook Surface (codescout-companion)

One set of checks, two hosts:

- **Claude Code** reads `.claude-plugin/plugin.json` → `hooks/hooks.json`: the command hooks of the first table below, plus `modules: ["./register.ts"]`, the mod. The mod runs every tool hook but one (`wake-on-job-end.mjs`), over the Io port `io-mod.mjs`.
- **Codex** reads `.codex-plugin/plugin.json` → `hooks/codex-hooks.json`: command hooks only (a `modules` key fails its parse), over the Io port `io-node.mjs`.
- The decisions live in `hooks/core/*.mjs`. A core and `io-mod.mjs` import no `node:` module and read no process state (`tests/test-core-purity.sh`). `tests/test-manifest-split.sh` pins the split and that the mod covers what `hooks.json` leaves out.

So a change of a tool check goes in the core; a new tool hook needs both `register.ts` and `codex-hooks.json`, and a line in `HOOK_GROUP` of `tests/lib/hook-coverage.mjs`.

### Command hooks: both hosts, the three wake hooks in Claude Code only

| Event | Script in `hooks/` | What it does |
|---|---|---|
| SessionStart | `session-start.mjs` | pointers for the main agent (memories, boxes, rules), background reindex, stamps the session on the codescout server |
| SessionStart, UserPromptSubmit | `wake-missed-jobs.mjs` | reports a background job that ended unseen, and warns when the mod did not load (the tool guards are then off) |
| SubagentStart | `subagent-guidance.mjs` | a pointer of about 3.3 KB: load the tools, enter the project, pick a tool |
| SubagentStart, SubagentStop | `agent-guide-snapshot.mjs`, `agent-guide-restore.mjs` | keep a subagent's guide deliveries out of the parent's ledger |
| UserPromptSubmit | `constitution-brief.mjs` | path-less constitution rules, once per epoch |
| PreCompact | `constitution-epoch-bump.mjs` | starts a new epoch, so the rules show again |
| PostToolUse `mcp__codescout__run_command` | `wake-on-job-end.mjs` | `asyncRewake`: polls the job and exits 2 on purpose to wake the session |
| Stop | `wake-vs-agent-stop.mjs` | the same wake for VS Code/Copilot |
| Stop | `goal-stop-hook.mjs` | goal tracker: continue or stop |
| Stop | `box-flush-stop.mjs` | flushes batched box writes |

### Tool hooks: the mod in Claude Code, a command hook in Codex

| Calls | Core | Codex script | What it does |
|---|---|---|---|
| native Grep, Glob, Read, Bash, Edit, Write | `pre-tool.mjs` | `pre-tool-guard.mjs` | redirects source work to codescout; for Bash also the worktree-git, door-shell and SDD-cleanup guards |
| Edit, Write, every codescout tool | `edit-guards.mjs` | `pre-edit-guards.mjs` | read-only agents, worktree and relative writes, constitution (deny once), dirty file (advice once), principal stamp |
| `Agent`; in Codex `spawn_agent` or `collaborationspawn_agent` | `agent-hooks.mjs` | `explore-inject.mjs` | bootstrap for a dispatch that names another repository. In the mod it runs on `agent.spawn`, because auto mode refuses a call whose input a hook changed |
| after a call | `post-tool.mjs` | `cs-post-tool.mjs`, `cs-activate-project.mjs`, `suspicious-zero-hint.mjs` (Codex has no `EnterWorktree`) | liveness, verified advice, worktree markers, the zero-hit hint |

Only the mod: answering a native call from codescout before the guards run (the redirect at the top of `register.ts`), pinned tool schemas, the Monitor refusal, the agent name on a subagent's codescout call, box entries for the file of a native call, the review-package check.

Traps:

- The guard scripts that `pre-edit-guards.mjs`, `cs-post-tool.mjs` and `pre-tool-guard.mjs` merged (`constitution-guard.mjs`, `git-worktree-guard.mjs`, …) still run standalone, for their tests. Wiring one again runs its check twice.
- In `hooks/` but not wired: `worktree-activate.mjs` (the entry of its tests; the mod runs the core), `il3-deny-hook.sh`, `scribe-nudge.mjs`, `codex-observation.mjs` (`scripts/render-codex-observation-hooks.mjs` prints its hooks for a review and installs nothing), and `detect-tools.sh` (a shell shim over `scripts/detect.py` that only tests source). `detect.mjs` and `detect.py` must give the same output (`detect.test.sh`), except that only `detect.mjs` and `core/lib-core.mjs` read the `config.toml` of Codex (`core/codex-config.mjs`).
- **Never add a hook that copies a rule of the codescout server.** Two such hooks existed for `run_command` and `read_file`. The copy went stale, and the second one refused the only tool that could read Markdown.
- Worktree writes: `EnterWorktree` leaves `.cs-worktree-pending` in the worktree; codescout writes are refused until `workspace(action="activate")` removes it.

## buddy hooks

`memory(action="read", topic="architecture", project_id="buddy")`.
