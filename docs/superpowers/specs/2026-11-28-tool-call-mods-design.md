# Per-tool-call hooks as Claude Code mods (`tool.call`)

Status: draft for operator approval, 2026-11-28. A builder check ran; its questions are answered below.

Codex decision superseded on 2026-11-30. Buddy retains its `PostToolUse` hook on Codex and provides `[cs-hint]`. The standalone `cs-hint-codex` plugin has been retired.

## Intent

On a Windows VDI every process start is slow: from inside Claude Code an empty `cmd /c exit 0` costs 201 ms, `git status` 401 ms, `node -e ""` 516 ms and `py -c pass` 390 ms (medians of 5, `scripts/mod-probe`). Starts that run at the same time slow each other down (0.3 s for one `node`, 0.6 s for three, 0.9 s for five, 1.1–2.3 s for seven; measured on the VDI in commit `e11ef71` of `experiments-albert`). A command hook pays a shell, a `node` and every child process it starts, so one tool call cost 2.4 s of PreToolUse and 3 s of PostToolUse there.

The operator wants one process for the hooks of all our plugins, with each plugin registering its own function. Claude Code mods give exactly that: a plugin's hooks module runs in the Claude Code process, and the engine is the shared host. This design moves the hooks that run on every tool call into mods on the `tool.call` event, so a tool call starts no process of ours in Claude Code.

## Goals

- In Claude Code, a tool call starts no process from our plugins on its hot path (PreToolUse and PostToolUse work).
- One decision implementation per check, shared by the Claude Code mod and the Codex command hook.
- Codex keeps every hook it has today, as command hooks, from its own hooks file.

## Non-goals

- SessionStart, UserPromptSubmit, Stop, SubagentStart, PreCompact and SubagentStop. Their `classic.*` events do not reach a user-tier mod under a team organization's policy (below), so they stay command hooks. Cutting their cost is a separate design.
- `wake-on-job-end` (asyncRewake is command-only). It stays a command hook in both harnesses.
- GitHub Copilot for `codescout-companion` (operator, 2026-11-28). Copilot copies the whole plugin tree, and the repository disagrees on whether it reads `hooks/hooks.json`; if it does and rejects `modules`, it loses the companion's other hooks too, which this decision accepts. Copilot for `buddy` is decided in Phase 2.
- The `[cs-hint]` advisories stay in Codex (operator, 2026-11-28). They go to the model as `additionalContext`, not to the user, and correct codescout misuse. They come from the same TS core as the Claude Code mod, run by `node` in Codex.
- `session-bridge`. Its per-call work is in the Rust binary (`trigger_output`, `on_trigger`): a SQLite `notices.db` and a state update keyed by the Claude Code PID, neither of which a mod can reach without starting a process. It stays a command hook; a later design may move it.
- buddy's per-call signal tracking, narrative and code judge in Codex: removed (operator, 2026-11-28); the main Codex profile already had buddy's PostToolUse switched off. The `[cs-hint]` advisories stay (Goals).
- Merging the loopback HTTP daemons of `experiments-albert`. Their measurements are reused here; their `hooks.json` with `type: "http"` would not parse in Codex (Constraints, 3).

## Anti-goals

- A guard that is silently off. A mod hook that fails hands the call on unchanged (fail open, as the command hooks do). When the mod is not loaded (a Claude Code build without this API, mods never approved, a policy that refuses or bypasses user-tier mods), the guards are off, and the session says so: a command hook that runs anyway tells the agent and the user in one line, once per session, at the latest at the first prompt (operator, 2026-11-28). No command fallback for the tool events in Claude Code: it would bring back the process per call.
- A second implementation of a check that drifts from the first.
- A hot-path check that starts a process: from a mod it still costs 0.2–0.4 s on the VDI.

## Constraints (verified)

1. **`tool.call` covers both tool events.** A hook returns `{ deny }` (PreToolUse deny), calls `next({ ...e, input })` (updatedInput), or awaits `next(e)` and returns the result with `context` (PostToolUse additionalContext; "one reminder, as a PostToolUse hook's is"). Source: `ToolCallResult` in the engine's `claude-code.d.ts`, build 2.1.332. `codescout-redirect` already answers native calls this way.
2. **Which events reach a user-tier mod.** Under a team organization, `cc-plugin-sec-default` sits outermost and bypasses every `classic.*` event and `prompt.compose` for a user-tier mod; `tool.call`, `session.start`, `prompt.submit`, `turn.start` and `turn.complete` reach it (`scripts/mod-probe`, Linux, 2026-11-28). On the VDI the probe reports `tool.call` reaching the mod 3 times; the full event table from the VDI is still to be read (Phase 0).
3. **Codex rejects what it does not know in a hooks file.** `HooksFile` is `#[serde(deny_unknown_fields)]` with keys `description` and `hooks` only, and a handler's `type` is one of `command`, `mcp_tool`, `prompt`, `agent` (`codex-rs/config/src/hook_config.rs`). A `modules` key, or a `type: "http"` handler, makes the whole file fail to parse.
4. **Codex reads its own manifest first.** `find_plugin_manifest_path` tries `.codex-plugin/plugin.json` before `.claude-plugin/plugin.json` (`DISCOVERABLE_PLUGIN_MANIFEST_PATHS`, `codex-rs/exec-server-protocol/src/protocol.rs`), and the manifest's `hooks` field may name a file or files (`resolve_manifest_hooks`, `codex-rs/core-plugins/src/manifest.rs`). Read at the local checkout's `HEAD` (`fa2ac4d34c`); it has no 0.172.0 tag, so Phase 0 confirms it on the installed `codex-cli 0.172.0`.
5. **Claude Code accepts `hooks` and `modules` in one `hooks/hooks.json`** (`claude plugin validate`, a probe plugin, 2026-11-28).
6. **A mod has no Node.** It imports plugin files with `import` declarations only, never `node:` modules or `import()`; it reaches files, processes and environment through `$.fs`, `$.process`, `$.env` (reference.md of the plugin-authoring skill). `lib.mjs` (865 lines) imports `node:` modules, and almost every hook imports `lib.mjs`.
7. **Codex approval is positional.** A hook's approval key is `<plugin>@<marketplace>:<hooks file path>:<event>:<group>:<handler>`, so moving the Codex hooks to a new file asks every Codex user to approve them again.

## Approaches

| Approach | Gives | Costs | Verdict |
|---|---|---|---|
| **Mods on `tool.call`** | No process per tool call in Claude Code; no lifecycle to manage (the engine owns it); each plugin registers its own function | Claude Code only; ports the decision code to a no-Node core; the mod API is early access and moves between releases | **Chosen** (operator, 2026-11-28) |
| One command host per event for all plugins | Works in every harness | Plugins install separately, so the host must find the others and each needs a fallback without double runs; buddy still starts Python; still at least one process per event | Rejected: keeps the process start that is the cost |
| Loopback HTTP daemons (`experiments-albert`) | Measured 80–115 ms per call on the VDI | A daemon's lifecycle: stale versions, idle death that turned the guards silently off, console windows, an unprovisioned token; `type: "http"` breaks Codex | Rejected: every fix in that branch opened a new failure |
| A thin native client per hook | Faster start than `node` | Still one process per hook | Rejected |

## Design

### Packaging: one manifest per harness

Each plugin that ships a mod gets:

- `.claude-plugin/plugin.json` and `hooks/hooks.json` (Claude Code): `modules: ["./register.ts"]` plus the command hooks of the non-goal events (SessionStart, UserPromptSubmit, Stop, ...) and `wake-on-job-end`. No PreToolUse or PostToolUse command hook that the mod replaces.
- `.codex-plugin/plugin.json` with `"hooks": "./hooks/codex-hooks.json"` (Codex): every command hook of today, unchanged in behaviour.

The two hook files share their non-tool entries. A test asserts that every command hook of `hooks.json` is also in `codex-hooks.json` with the same command, and that every tool-event command hook of `codex-hooks.json` has a mod handler in `register.ts`.

The mod-not-loaded warning (Anti-goals) needs a signal that the mod writes and a command hook reads, for example a marker the mod writes at `session.start` or `prompt.submit` (both reach a user-tier mod) and a UserPromptSubmit command hook checks.

### Shape of the code

```
hooks/
  register.ts            the mod: tool.call hooks, one per check group, each wrapped in .catch(next)
  core/<check>.mjs       pure decision functions: (input, io) -> decision; no node: import
  io-node.mjs            io for the command hooks: node:fs, child_process, process.env
  io-mod.mjs             io for the mod: $.fs, $.process, $.env
  <check>.mjs            the command hook: reads stdin, calls core with io-node, prints JSON
```

`io` is the one port: read a file, test a path, list a folder, read an environment variable, run a process. A core never imports `node:`. Today's exported decision functions (`worktreeDenyReason`, `doorDenyReason`, `constitutionDenyReason`, `dirtyCheckContext`, `principalStampInput`, `preEditHintContext`, `proofOfLife`, `relocateVerifiedAdvice`) are the starting point; the parts of `lib.mjs` they use move into cores.

The command hook and the mod produce the same decision from the same input. A parity test runs each core's fixture payloads through both entries and compares the result.

### Mapping of the companion's tool hooks

| Today (command hook) | In the mod |
|---|---|
| `pre-edit-guards.mjs` (Edit, Write, `mcp__codescout__.*`): worktree-write-guard, constitution-guard, pre-edit-dirty-check, principal-stamp, pre-edit-hint | `tool.call` on those tools: `deny`, `next({ ...e, input })` for principal-stamp, `context` for the advisories |
| `pre-tool-guard.mjs` (Grep, Glob, Read, Bash, Edit, Write) incl. git-worktree-guard and door-shell-guard | `tool.call` on those tools, registered after the redirect's hooks |
| `pre-task-hint.mjs`, `explore-inject.mjs` (Agent) | `tool.call` on `Agent`; explore-inject rewrites the prompt through `next({ ...e, input })` |
| `cs-post-tool.mjs`, `suspicious-zero-hint.mjs`, `worktree-activate.mjs`, `cs-activate-project.mjs` | `await next(e)`, then `context` |
| `wake-on-job-end.mjs` | stays a command hook (asyncRewake) |

### No process on the hot path

These checks start `git` today: worktree-write-guard, pre-edit-dirty-check, git-worktree-guard, worktree-activate, explore-inject; constitution-guard calls the codescout CLI. In the mod each one must answer from files (`$.fs`) or from a value cached for the session, or from `$.vcs` (experimental) if a measurement shows it starts no process. A check that cannot is listed in the plan with its cost on the VDI, and the operator decides.

### buddy

- The per-call path moves to buddy's mod in TS: signal tracking into `state.json`, `narrative.jsonl`, and the `[cs-hint]` heuristics of `cs_heuristics.py` and `cs_tool_log.py`. The heuristics become a TS core with no `node:` import, the one implementation for both harnesses.
- `state.json` is a contract between the TS writer and the Python readers (statusline, mood, consolidation). A schema test pins it on both sides.
- The judges stay Python. The mod starts one with `$.process.spawn` only when `BUDDY_JUDGE_ENABLED` or `BUDDY_CS_JUDGE_ENABLED` is `"true"` (off by default); pre-tool-use reads verdict files with `$.fs` under the same condition.
- Codex has no buddy per-call hooks (Non-goals). `cs-hint-codex` stays the Codex vehicle for `[cs-hint]`, with one approval: its two `scripts/` files become byte copies of the TS heuristics core (`.mjs` in place of `.py`), its hook runs `node` in place of `python3`, and its root stays five files with the drift test and `scripts/sync-cs-hint-codex.sh`. Codex pays one `node` start per call in place of one Python start. Claude Code never runs this hook: it reads only `.claude-plugin/plugin.json` and `hooks/hooks.json`, and `cs-hint-codex` is not installed there.

### `codescout-redirect` moves into the companion's mod

`codescout-redirect` answers some native calls without calling `next`, so the companion's guards must sit beneath it. Within one plugin the order is defined (registrations nest in order, the first outermost); between two plugins of the same tier the declaration file does not say. The redirect was a separate plugin only because other harnesses read the companion's `hooks.json`, and the manifest split removes that reason (operator, 2026-11-28).

So the redirect's hooks become the first registrations of the companion's `register.ts`, and the guards follow. The `codescout-redirect` plugin, the `guard-rules.mjs` byte copy, `scripts/sync-codescout-redirect.sh` and its drift test are retired. A profile that still has `codescout-redirect` installed would run the redirect twice: the release notes say to uninstall it, and the plan decides whether the companion's mod also detects it.

### hint-echo moves to `tool.call`

`hint-echo` shows the user what text the model receives from hooks. It reads only `classic.PreToolUse`, `classic.PostToolUse` and `classic.PostToolUseFailure`, which a team organization bypasses for a user-tier mod, and after this design the hints arrive through `tool.call` `context` instead. It moves to a `tool.call` hook that awaits `next(e)` and shows the result's `context` (operator, 2026-11-28). It must be the outermost `tool.call` hook to see every plugin's context: Phase 0 measures how the engine orders two plugins' hooks, and if that order cannot be set, the plan comes back to the operator.

## Phases

0. **Preconditions** (each a measurement, before code):
   - the VDI's `== events` table from `scripts/mod-probe/run/summary.txt`: `tool.call` reaches a user-tier mod there;
   - `codex-cli 0.172.0` loads `.codex-plugin/plugin.json` and its `hooks` file in preference to `.claude-plugin` (app-server `hooks/list` on a probe plugin under a scratch `CODEX_HOME`);
   - `tool.call` fires for a subagent's calls (`e.agentId`), and `next({ ...e, input })` rewrites an `Agent` prompt;
   - how the engine orders two plugins' `tool.call` hooks (for `hint-echo` outermost).
1. **codescout-companion**: cores and `io`, the mod with the redirect first, the manifest split, the mod-not-loaded warning, parity and registration tests, retiring `codescout-redirect`, a release; then `scripts/mod-probe` on the VDI again.
2. **buddy**: the TS per-call path and heuristics core, the `state.json` contract, removing buddy's per-call hooks from Codex, `cs-hint-codex` on the TS core with `node`, deciding Copilot for buddy.
3. **sdd** (`spec-guard`, `review-guard`) and **hint-echo** on `tool.call`.

## Decided by the operator

- Mods on `tool.call` over the other approaches.
- `[cs-hint]` stays in Codex through the TS core run by `node` in `cs-hint-codex`.
- No Copilot support for `codescout-companion`.
- When the mod is not loaded: a visible one-line warning, no command fallback.
- `codescout-redirect` moves into the companion's mod.
- buddy's per-call hooks leave Codex.
- `hint-echo` moves to `tool.call`.

## Calls made by the author (check these)

- `session-bridge` is out of scope (Non-goals).
- The Codex buddy code judge goes with buddy's per-call hooks (it reads `cs_tool_log.jsonl`, which only the per-call path writes).

## Left to the builder

- How each spawning check avoids the process (cache, file reads, `$.vcs`), within "No process on the hot path".
- The exact `io` surface, kept to what the cores use.
- Splitting `register.ts` into files, if it grows.
- The signal and the reader of the mod-not-loaded warning.
- Where the mod takes `session_id` and `cwd` (`$.session.id()`, `$.session.cwd()`, or a value cached for the session), and the shape of `io-mod.mjs` under `$.env.get`, which takes string literals only.

## Risks

- The mod API is early access; a release can change `tool.call`. The parity tests and `claude plugin validate` in `run-all.sh` catch a change at our next run, not at the user's.
- An organization policy stricter than the one measured could bypass `tool.call` too. The guards are then off, and the mod-not-loaded warning says so (Anti-goals).
- Every Codex user approves the hooks again once, because the hooks file path changes (Constraints, 7).

## Phase 0 results

### Task 0.2: Codex manifest order

Result: PASS. Codex 0.172.0 prefers `.codex-plugin/plugin.json` and loads only the hooks file it names; the design assumption holds.

Ran: a probe plugin (`.claude-plugin/` and `.codex-plugin/` manifests, `hooks/hooks.json` with a `modules` key, `hooks/codex-hooks.json` with a different command) in a local marketplace under a scratch `CODEX_HOME`, then `hooks/list` through `AppServer` from `scripts/sync-codex.py`, with and without `.codex-plugin/`.

- With `.codex-plugin/` (its `hooks` field is `./hooks/codex-hooks.json`): exactly one hook is listed, the `codex-hooks.json` command. Key: `<plugin>@<marketplace>:hooks/codex-hooks.json:pre_tool_use:0:0`. `warnings` and `errors` are both empty; the `modules` file is never read.
- Without `.codex-plugin/` (fallback to `.claude-plugin/`, default `hooks/hooks.json`): no hook is listed and a warning appears: `failed to parse plugin hooks config .../hooks/hooks.json: unknown field `modules`, expected `description` or `hooks` at line 1 column 113`. This confirms why the split manifests are needed.

### Task 0.3: `tool.call` in subagents, `Agent` rewrite, `$.vcs.status`, plugin order

Result: all four questions answered; the design assumptions hold. One shape note: a `tool.call` event carries the tool arguments flat on `e` (`e.prompt`, `e.description`, `e.tool`, `e.tool_use_id`), not under `e.input`; a rewrite is `next({ ...e, prompt: ... })`.

Ran: `scripts/mod-probe` and `scripts/mod-probe-b` (one `tool.call` hook) loaded together with `claude -p ... --plugin-dir` for each, Haiku, Linux, Claude Code 2.1.332 (the probe asks the model to read a file, run two Bash commands and dispatch one subagent).

- **(a) Subagent calls reach `tool.call`: yes.** The subagent's own calls arrive with `e.agentId` set (a `read_file` and its `SubagentHandback`); main-loop calls have no `agentId`. The `Agent` call itself arrives on the main loop.
- **(b) An `Agent` rewrite reaches the subagent: yes.** The mod appended `\n[probe-marker]` to `e.prompt`; the `Agent` tool result in the stream shows the prompt with the marker as its last line, and the subagent's handback echoed `[probe-marker]`.
- **(c) `$.vcs.status` cost: median about 42 ms** (runs: 52.9, 42.1, 43.6, 40.1, 40.0 ms; the second run 41.5 to 52 ms, median 42.7) against `$.process.run(['git','status','--porcelain'])` at about 15.5 ms. The debug log shows, inside each `vcs.status`, one `process.run` event and about 21 `fs.list` events from the engine (no `$.process.run (mod-probe)` line, so no pid or command is logged; that the process is `git` is inferred from the answer, not read from a log line). So `$.vcs.status` is slower than a direct `git status` and not a no-process path; use `.git` file reads where the hot path must not spawn.
- **(d) Hook order of two plugins: `--plugin-dir` order.** With `--plugin-dir mod-probe --plugin-dir mod-probe-b`, mod-probe's hook saw every call first (about 5 to 18 ms before mod-probe-b). With the dirs swapped, mod-probe-b saw every call first. The order is the same for main-loop and subagent calls. It is not alphabetical (the swap reversed it).
- **Side finding: `$.fs.write` outside the plugin root is not refused.** Both mods appended to a shared file under the checkout (`scripts/mod-probe/run/order.txt`); the write created missing parent directories, so a wrong `cwd` silently creates a stray tree.
- The `tool.call` event is a main-loop event under this account's policy as measured in 0.1: `classic.*` and `prompt.compose` stay bypassed.

Command: `bash scripts/mod-probe/run.sh` (`PROBE_DIRS="b a"` swaps the order). Raw output: `scripts/mod-probe/run/` (not committed).

### Hot-path processes

Task 6 (`codescout-companion/hooks/core/hot-path.test.mjs`). Each payload ran through `editGuards`, `preToolGuard`, `agentHooks` and `postTool`, and the test pins the exact counts in two worlds:

- **nodeIo** (the Codex and command-hook world): only `io.run` starts a process, counted with a counting `Io`. The first table. The `codescout box` (`box at`) process in its Read, Edit and Write rows runs only in the mod: neither `hooks.json` nor `codex-hooks.json` routes Read, Edit or Write to `postTool`, so Codex and the command hooks never start it. The test counts it because it runs every core on every payload.
- **modIo** (the Claude Code mod world, over a fake `$` on a fake linux platform): `io.symlink` is `ln -s` and `io.remove` of a path outside `io.tmp` is `rm -rf`, so they start processes too, counted at `$.process.run`. The mod has no `io.rename` and no pid, so the liveness stamp writes nothing. The second table. A Windows mod runs `cmd /c mklink` and `cmd /c del` instead; not asserted.

The VDI cost is the sum over the processes: `git` 401 ms (the probe's `git status`), any other binary 201 ms (the empty-shell floor, an estimate).

| Payload | Tool | Processes started (nodeIo) | The process (argv[0..1]) | VDI cost (estimate) |
|---|---|---|---|---|
| Edit of a source file, repo without a constitution | Edit | 2 | `git status` (dirty check), `codescout box` (`box at`, after the call) | 802 ms |
| Edit of a source file, repo with a constitution | Edit | 3 | `codescout constitution-check`, `git status`, `codescout box` | 1003 ms |
| Edit of a source file outside any repository | Edit | 2 | `git status` (fails, warns nothing), `codescout box` | 802 ms |
| Write in a linked worktree | Write | 2 | `git status`, `codescout box` | 802 ms |
| edit_file of a subagent in a linked worktree before `workspace()` (denied) | `mcp__codescout__edit_file` | 1 | `git status` (runs beside the deny) | 401 ms |
| Read of a source file (denied) | Read | 1 in this test, 0 in a real session | `codescout box` (`box at`, after the call): the test runs every core on every payload, but a denied call never reaches `postTool` (the mod's guard returns the deny without calling `next`, and `afterTool` skips a denied result) | 201 ms in the test, 0 ms in a real session |
| Read of an exempt path (image) | Read | 1 | `codescout box` | 201 ms |
| `ls` | Bash | 0 | none | 0 |
| `git worktree add x`, repo with one or with two worktrees | Bash | 0 | none (not a guarded verb) | 0 |
| `git commit -m x`, repo with one worktree | Bash | 1 | `git -C` (`worktree list --porcelain`) | 401 ms |
| `git commit -m x`, repo with two worktrees | Bash | 2 | `git -C` (`worktree list --porcelain`, then `worktree list`) | 802 ms |
| Agent dispatch | Agent | 0 | none | 0 |
| codescout `read_file` (PostToolUse), no breaker file | `mcp__codescout__read_file` | 0 | none | 0 |
| `EnterWorktree`, response names the worktree | EnterWorktree | 0 | none | 0 |
| `EnterWorktree`, response names none | EnterWorktree | 1 | `git -C` (`worktree list --porcelain`) | 401 ms |
| `workspace()` activating a pending worktree | `mcp__codescout__workspace` | 0 | none | 0 |
| codescout call that clears a breaker file | `mcp__codescout__read_file` | 0 | none | 0 |

#### Under the mod (modIo)

The mod's temp state is in memory: every path under `io.tmp` (the 3-second window markers and the redirect breaker) is held in a map of the mod process, shared by every hook of the session, and never reaches the disk or a process. So a breaker clear starts no process (its `rm -rf` is gone), and nothing accumulates in the persistent data folder.

Every payload above counts the same under modIo (the same argv), except the four rows below, where a file operation of the core outside `io.tmp` becomes a process. None is on the per-call path of an ordinary tool: Bash `ls`, Agent and `read_file` without a breaker file start exactly what the first table shows, which is 0. A native Read, Edit or Write starts one more process, `codescout box at` after the call (`nativeDeliveryContext`, 2000 ms timeout); in the mod a Read that the redirect answers never reaches it.

| Payload | Tool | Processes started (modIo) | The processes (argv[0..1]) | VDI cost (estimate) |
|---|---|---|---|---|
| `EnterWorktree` naming the worktree, a `.codescout` above it | EnterWorktree | 1 | `ln -s` (the `.codescout` link) | 201 ms |
| `EnterWorktree` naming the worktree, no `.codescout` anywhere | EnterWorktree | 2 | `rm -rf` (the probe of `ensureDir`), `ln -s` | 402 ms |
| `EnterWorktree` naming none | EnterWorktree | 2 | `git -C` (`worktree list --porcelain`), `ln -s` | 602 ms |
| `workspace()` activating a pending worktree | `mcp__codescout__workspace` | 1 | `rm -rf` (the pending marker) | 201 ms |

A codescout call that clears a breaker file starts 0 processes under the mod, as under nodeIo (the breaker is in memory).

An `EnterWorktree` under the mod starts at least one more process than under nodeIo (the symlink); it is a rare event, not the per-call path.

Measured on Linux with a counting Io; VDI costs are the probe's medians, not re-measured per payload.

Findings for the operator (they differ from the plan's expectation):

- **The dirty check's `git status` is a process on every first edit of a path, in both worlds.** Each Edit/Write in a git repo costs about 0.4 s on the VDI, once per path per session (the marker already caches per path; a repeat edit starts none, from the code). Options: accept; cache per path and session (already so: the cost is once per path per session); or avoid `git status` by reading `.git` state directly (only if a later measurement proves it equivalent). `$.vcs.status` measured about 42 ms (Phase 0, finding c) and is slower than a direct process, so it is not an option. No decision here.
- **A repo-less path also starts it.** The plan expected none; `dirtyCheckContext` runs `git status` whenever the path is new to the session, and the process fails and warns nothing.
- **`git worktree add` starts no process.** The plan expected 1 to 2. The worktree guard fires on `git commit|push|reset --hard|rebase|merge|checkout -b`; those start 1 process (one worktree) or 2 (two or more).
- **`EnterWorktree` starts 0 processes under nodeIo when the response names the worktree** (1 otherwise); under the mod it starts 1 to 2 (see the second table).
