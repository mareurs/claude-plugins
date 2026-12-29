# codescout-companion

Companion plugin for [codescout](https://github.com/mareurs/codescout) MCP server.

Routes Claude Code, Codex, and Pi agents to use codescout's
symbol-aware tools instead of falling back to native source inspection. The
portable skills live in `skills/`; host-specific routing lives in the hook and
Pi adapters. Auto-detects codescout from the
MCP configuration of the host ([Auto-detection](#auto-detection)).

## Quick Install

```
/plugin marketplace add mareurs/sdd-misc-plugins
/plugin install codescout-companion@sdd-misc-plugins
```

Start a new Claude Code session — the plugin activates automatically.

## Requirements

- [codescout](https://github.com/mareurs/codescout) MCP server configured locally or globally
- `jq` installed (used for JSON parsing in hooks)
- `sqlite3` installed (for staleness checks and drift queries)
- `git` installed (for HEAD comparison and worktree detection)

## What It Does

- **System prompt injection** — Injects an active tool-use directive into all coding subagents (SubagentStart hook); appends `.codescout/system-prompt.md` when present. Also injects memory hints, drift warnings, and onboarding nudge into the main agent (SessionStart hook).
- **Tool routing** — Warns when Read/Grep/Glob are used on source files, suggests `symbols`, `references` etc. (PostToolUse hook). Generic tool routing is already covered by codescout's MCP `server_instructions`.
- **Auto-reindex** — Checks index staleness at session start, triggers `codescout index` in background if behind HEAD
- **Drift warnings** — Surfaces high-drift files and flags stale docs/memories
- **Worktree guard** — Blocks codescout write tools until `workspace` is called after `EnterWorktree`
- **Tracker hygiene** — `/codescout-companion:tracker-hygiene` runs a human-gated tracker-corpus sweep (staleness, index drift, terminal-tracker archiving); SessionStart nudges when the project's ledger says a sweep is overdue
- **Transcript mining** — `/codescout-companion:transcripts-miner` answers questions from past sessions (tool errors, tokens, skill use, what a session did). Its scripts run from the skill in any folder and count each thing once; numbers worth keeping go in the project's box `codescout/transcripts`
- **Export feedback** — `/codescout-companion:export-feedback` writes every codescout box (frictions, bugs, recon, any box) as one Markdown file for the maintainers. Privacy (default on; the file `codescout-companion-privacy-off` in the profile directory exports raw) redacts paths, names, e-mail addresses, secrets and code blocks in the file. It sends nothing; read the file before you send it.
- **Peer sessions** — moved to the `session-bridge` plugin: its skill `coordinating-sessions` covers posting a notice, reading one, asking a peer and the commit backup. The peer-session skill of this plugin was retired on 2026-11-17, because `session-bridge`'s `list_sessions` already lists the live sessions of every profile, Claude Code and Codex.

## Full Installation

```
/plugin marketplace add mareurs/sdd-misc-plugins
/plugin install codescout-companion@sdd-misc-plugins
```

Or add to project `.claude/settings.json`:

```json
{
  "enabledPlugins": {
    "codescout-companion@sdd-misc-plugins": true
  }
}
```

### VS Code and GitHub Copilot

GitHub Copilot is not supported for the companion's tool hooks. Its skills and
commands remain plain files that VS Code can read.

### Pi

Use the repository installer in `harnesses/pi/install.sh`, which links the Pi routing
adapter and exposes this package's canonical `skills/` directory. Configure the
codescout MCP server through `pi-mcp-adapter` with its codescout tools listed as
`directTools`.

## Configuration

### Background-job continuation

The shared engine is opt in per profile; missing configuration keeps Claude legacy and disables Codex. See [[background-wake|preparation, measured support, migration and recovery]]. Prepare the exact runtime dependency with `npm ci --prefix codescout-companion --ignore-scripts --omit=optional` before copying this source. Native Windows host delivery remains unverified and disabled.

### Auto-detection

The plugin auto-detects codescout by scanning (in order):

1. `.claude/codescout-companion.json` (or `.claude/codescout-routing.json` for backwards compatibility) — explicit config override
2. In a Codex session on Linux, `config.toml` in `$CODEX_HOME` (default `~/.codex`) — servers that are not disabled — and none of the files below. For a server of a Codex plugin or of the project's `.codex/config.toml`, set `server_name` in the config file
3. `.mcp.json` — project-level MCP config
4. `~/.claude.json` — servers added via `claude mcp add`; with `CLAUDE_CONFIG_DIR` set, `.claude.json` in that directory
5. `~/.claude/settings.json`, or `settings.json` in `CLAUDE_CONFIG_DIR` — manually configured servers

Detection matches any server whose name, `command` or `args` contain `codescout`.

### Config file

Create `.claude/codescout-companion.json` (or `codescout-routing.json`) in your project for fine-grained control:

```json
{
  "server_name": "codescout",
  "workspace_root": "~/work",
  "block_reads": true,
  "auto_index": true,
  "goal_stop_hook": true
}
```

| Field | Default | Description |
|---|---|---|
| `server_name` | auto-detected | Override codescout server name |
| `workspace_root` | (none) | Parsed for compatibility; no longer affects pre-tool-guard (the guard is now path-agnostic) |
| `block_reads` | `true` | Warn on Read/Grep/Glob for source files (PostToolUse) |
| `native_tools` | `false` | Claude Code mod only: native Read, Edit and Write run unrefused and unredirected (Bash, Grep and Glob keep their refusals). Read from `.claude/codescout-companion.json` in the calling agent's own project folder (when the host reports the agent's own folder), so a linked worktree needs its own copy of the file when the project does not track it. The native tool descriptions ("IN THIS PROJECT call ...") follow the session's folder, not the calling agent's: a worktree subagent whose folder lacks the key may still see no pointer for native Read/Edit/Write. |
| `auto_index` | `true` | Check staleness and reindex at session start |
| `goal_stop_hook` | `true` | Stop hook reads active goal-tracker (`kind=tracker`, `tags=["goal"]`, `status=active`) and signals stop when its augmentation `params.status` is `done`/`blocked`/`abandoned`; otherwise continues with the next unmet acceptance signal. Fails open if codescout is missing. Set `false` for vanilla Stop semantics. |

## Hooks

**This table is a selection, not an inventory.** Three files wire the hooks:

- `hooks/codex-hooks.json` holds the 14 command hooks Codex runs (`.codex-plugin/plugin.json` points at it).
- `hooks/register.ts` is the Claude Code mod: it runs the tool hooks (`PreToolUse` and `PostToolUse` rows) on `tool.call`, with no process per call.
- `hooks/hooks.json` is what Claude Code reads: `modules` (the mod) plus the command hooks of the other events and wake-on-job-end.

Derive the real figures rather than trusting this sentence:

```bash
jq '[.hooks[][].hooks[]] | length' codescout-companion/hooks/codex-hooks.json   # Codex command hooks
jq '{commands: ([.hooks[][].hooks[]] | length), modules}' codescout-companion/hooks/hooks.json   # Claude Code command hooks, mod
```

A hook absent from the rows below is not thereby inactive. Rows that say a hook
"runs inside `pre-edit-guards.mjs`" or `cs-post-tool.mjs` describe Codex; in Claude
Code the same checks run in the mod.

| Event | Hook | Purpose |
|---|---|---|
| `SessionStart` | `session-start.mjs` | Tool guide + memory hints + onboarding nudge |
| `SubagentStart` | `subagent-guidance.mjs` | Compact guidance for all subagents |
| `PreToolUse` (Grep/Glob/Read/Bash) | `pre-tool-guard.mjs` | Hard-block Read/Edit/Write/Grep/Glob/Bash on source files (path-agnostic), redirect to codescout. Native Bash escalation continues through host approval; binary images/PDF, skill payloads and the session scratchpad also have read exemptions. |
| `PreToolUse` (`mcp__codescout__.*`) | `principal-stamp.mjs` (runs inside `pre-edit-guards.mjs`) | Stamp the calling principal (`session_id/agent_id`) into codescout tool arguments, so the server can tell a subagent's call from its parent's — the one thing the MCP wire cannot carry. Silent for parent calls, by design. Silent in auto mode too, because a rewritten input voids auto mode's review there and the call is refused. In Codex it goes out with `permissionDecision: "allow"`: Codex drops an `updatedInput` without it, and still asks for its own approval. In Claude Code it does nothing: the mod (`register.ts`) passes the permission mode as auto, since its tool-call envelope carries none, so the stamp runs in Codex only. |
| `tool.call` (`mcp__codescout__.*`, subagent only) | `register.ts` (mod) | Name the calling subagent to the server: write `<state home>/codescout/agent_calls/<tool_use_id>` holding `session_id/agent_id` before the call. No input rewrite; a failed write lets the call pass. A call the redirect makes for a subagent carries the `dev.codescout.mcp/agentId` argument instead. The OpenCode bridge writes `agent_links/<sessionID>` (the parent session id) for a child session. |
| `PostToolUse` (`mcp__codescout__.*`) | `cs-verified-relocate.mjs` (runs inside `cs-post-tool.mjs`, with `cs-liveness.mjs`) | Move a server-verified `advice` out of a codescout result into `[cs-verified]` hook context. Fail-open, 5 s timeout. Released in 1.21.0; see the section below. |
| `tool.call`, after it (Bash, `run_command`; Claude Code only) | `core/review-range.mjs` (mod) | After `review-package` of superpowers: name the commits of other sessions in the package, read from their `Session-Id` trailers. Silent when no commit is of this session, and in a repository whose commits carry no trailer. |
| `tool.call`, after it (EnterWorktree; Claude Code only) | `core/post-tool.mjs` (mod) | Symlink .codescout/ and inject workspace guidance |
| `PreToolUse` (Edit/Write/edit_code/edit_file/create_file) | `constitution-guard.mjs` (runs inside `pre-edit-guards.mjs`) | Deny-once-per-epoch enforcement of path-scoped "constitution" tracker rules — shells into `codescout constitution-check --path` |
| `UserPromptSubmit` | `constitution-brief.mjs` | Surface global (path-less) "constitution" tracker rules once per epoch via `additionalContext` |
| `PreCompact` | `constitution-epoch-bump.mjs` | Bump the per-session constitution "epoch" so rules re-surface after compaction |

### Preserve the SDD plan workspace

At the end of a Superpowers SDD plan, copy the existing `progress.md`,
`task-*-brief.md` and `task-*-report.md` files from `.superpowers/sdd/<plan>/`
to `docs/sdd/<plan>/` in the same checkout and commit them before removing
the workspace. The archive excludes generated review diffs.

In Claude Code and Codex, the cleanup check applies to `Bash` and to direct
CodeScout `run_command` calls. Use a literal workspace path in the `rm`
command so the hook can check that each archived file in `HEAD` matches
the workspace copy.

### `cs-verified-relocate.mjs` (released in 1.21.0)

A `PostToolUse` hook on `mcp__codescout__.*` (5 s timeout). When a codescout result
carries a top-level `advice` object whose `verified` is the boolean `true`, the hook
removes `advice` from that one content block and delivers its text as hook context,
tagged `[cs-verified]`. It acts only when all of these hold:

- the tool name starts with `mcp__codescout__`, and the hook input's `mcp_server.name`
  is exactly `codescout` (the prefix alone also matches a server registered as
  `codescout__x`; `mcp_server.source` is not checked). A hook input without an
  `mcp_server` object makes the hook do nothing;
- the Claude Code session-id gate passes: `session_id` in the hook input equals the
  `CLAUDE_CODE_SESSION_ID` the CLI sets for the hook;
- the advice text has no invisible or non-printing characters, no control characters,
  and no `[cs-` or `system-reminder` marker. The marker check compares after NFKC
  folding and lower-casing, which catches fullwidth and other compatibility forms but
  not cross-script homoglyphs such as Cyrillic letters; any such text sits after the
  CLI's own `PostToolUse:<tool> hook additional context:` prefix. The text can carry a
  path or a symbol name from the user's code, so advice that fails these checks stays
  in the result.

It **never** moves an unverified advice, a protocol hint or a safety warning: `hint`
is untouched. On every other path it prints nothing and exits 0 (fail-open; it never
exits 2). The header comment of the script lists the remaining limits (size caps,
round-trip refusals).

The CLI behaviour it relies on (empty stdout accepted, `updatedToolOutput` with several
blocks, `additionalContext` delivery, failure modes, subagent calls, the session-id
gate) was measured with a probe hook on 2.1.318 and 2.1.311 in `-p` mode. The shipped
script itself was then run on both versions (each mode once per version, one model,
`claude-haiku-5-5`), registered as a throwaway plugin hook: `-p`, `-p --resume`,
`-p --fork-session --resume`, an interactive pty session with `/clear` between two
calls, and a subagent call; the relocation applied in all of them and the gate held (the
hook's `CLAUDE_CODE_SESSION_ID` equalled its stdin `session_id`, including the new
session after `/clear` and after a fork). A hook in `--settings` whose command contains
`${CLAUDE_PLUGIN_ROOT}` is refused by the CLI with a non-blocking error (measured on
both versions), so the shipped entry runs only as a plugin hook. Not measured:
compaction persistence, `--continue`, interactive resume and fork, `claude --bg`,
VS Code, Copilot and other hosts, other CLI versions and models, the real `buddy` hook,
a cold start and a release install. In the `results.md` runs the hook was a throwaway
plugin hook, not the real companion `hooks.json`; the real `hooks.json` load was
exercised once, by the live run described below (n = 1). Measurements and decisions
are in `contracts/fixtures/cs-verified/results.md` and the `README.md` beside it.

**Measurement scope: stub server.** Every Claude Code run in `results.md` used a stub MCP
server (`scripts/probe-cs-verified/stub_mcp.py`) that answers with single-line JSON. The
real codescout server answers with pretty-printed JSON (2-space indent); the hook's unit
tests cover that with a hand-built variant. On 2026-11-05, after the merge into `main`
and a `/reload-plugins`, one real `edit_code replace` on a TypeScript file through the
real codescout server was relocated by the live hook: the visible result had no `advice`,
and a system-role message `PostToolUse:mcp__codescout__edit_code hook additional
context: [cs-verified] ...` arrived. That is n = 1 and one model. It shows that the
relocation works on the product path; it does not show that the model behaves
differently. That live run happened before the `mcp_server.name` check existed (it ran on `main` at `2a1a7a8`). A second live run on 2026-11-05, after the check reached `main` (`6faf007`) and a `/reload-plugins`, repeated the same kind of edit (a TypeScript signature change with a caller in another file, through the real codescout server) and was relocated again: the real server's hook input passes the `mcp_server.name === "codescout"` check (n = 1, one model).

**Not yet.** The hook relocates whenever the gates pass, with or without a consent
statement in the user's `CLAUDE.md`. That statement is a future step and is not
shipped; it will only change how the model treats the `[cs-verified]` context. Until
it exists, the relocated text is ordinary hook context, and its effect on the model is
not measured for this class of hint. The hook ships in `codescout-companion` 1.21.0 (bump commit `fac74c0`, which contains its
`hooks.json` entry); on 2026-11-05 all four local profiles had 1.21.0 installed, and the cached
hook was byte-identical to the one in `main`.

Risks, measured or not:

- **Silent fail-closed.** If the session-id gate failed, the hook would never act and
  nothing would report it. The measurement reduces this risk; it does not remove it.
  On 2.1.318 and 2.1.311 the gate held in `-p`, `-p --resume`, `-p --fork-session`, an
  interactive session across `/clear` and a subagent call (stdin `session_id` equal to
  the hook's `CLAUDE_CODE_SESSION_ID`), one run per mode and version, one model. Not
  measured: compaction, `--continue`, interactive resume and fork, `claude --bg`, other
  hosts, other versions. `/clear` through `--input-format stream-json` was not tried,
  because the CLI help does not document slash commands there.
- **Coexistence.** Measured thinly: one run per arrangement and version, with a
  python STAND-IN for the `buddy` plugin's unmatched hook (own plugin, no matcher,
  `[cs-hint]` `additionalContext` only), not the real hook. In those runs the CLI ran
  both hooks, delivered both `additionalContext` strings in one system message under the
  same prefix (`PostToolUse:<tool> hook additional context: `, so the model cannot tell
  which hook spoke), and applied our `updatedToolOutput`. The order matched the order in
  which the hooks finished in all 6 two-hook samples. Our hook is a node script (46 to
  51 ms by the logging wrapper's own log in four of the six samples, 129 and 677 ms in
  the other two) and the stand-in is near-instant, so where the stand-in finished first
  it did so because our script takes longer, not because of the wrapper (the shipped
  registration has the same runtime). The order is therefore a fit to those samples, not
  a general property. Not measured: another hook that also prints `updatedToolOutput`.
- **`asyncRewake` is not used, on purpose.** An async hook's `updatedToolOutput` would
  probably not apply. This is not measured.

Pairing with the server:

- **New hook, old server** (no `advice` field) — safe. The hook never acts, by
  construction; this was not measured against an old server binary.
- **New server, old or absent hook** — safe. The advice stays in the result unchanged.
  The server first emitted `advice` at codescout commit `08775f958` (`edit_code`
  `replace`), and its `verified` claim rests on the tree-sitter declaration-header
  reader, on the branch merged at `4214c5f77` (a merge commit): `310a20e86` added the
  reader and `4414a44fb` wired it in and deleted the text scanner. Both are ancestors
  of `4214c5f77` through its first parent and are on `experiments`.

## Ollama Setup

Semantic search (`search_by_description`, `index`) requires an embedding backend.
The recommended option is Ollama — fully local, no API key required.

**Using the install script** (from the codescout repo root):

```bash
./scripts/install-ollama.sh --check     # verify current state
./scripts/install-ollama.sh --install   # install ollama + pull nomic-embed-text
```

**Manually** (if you already have Ollama):

```bash
ollama pull nomic-embed-text
```

Then add to `.codescout/project.toml` in your project:

```toml
[embeddings]
model = "ollama:nomic-embed-text"
```

Build the index once in a Claude Code session:

```
Run index
```

→ [Embedding backends reference](https://github.com/mareurs/codescout/blob/master/docs/manual/src/configuration/embedding-backends.md)

## Troubleshooting

### "codescout not detected"

Compare your configuration with the places in [Auto-detection](#auto-detection). If none
names codescout, force it with `.claude/codescout-companion.json`:

```json
{ "server_name": "codescout" }
```

### Tools not routing to codescout

Verify the plugin is enabled:

```bash
claude /plugin list
# should show: codescout-companion@sdd-misc-plugins
```

Check that `block_reads` is not set to `false` in `.claude/codescout-companion.json`.

### LSP errors on first use (`symbols`, `symbol_at` fail)

LSP servers start during `onboarding`. If you skipped it, run:

```
Run onboarding
```

This detects languages, starts LSP servers, and writes project memories. Without it,
symbol navigation tools return errors because no LSP server is running.

### `search_by_description` returns nothing or errors

The embedding index has not been built yet. Run:

```
Run index
```

For a ~100k line project this takes 1–3 minutes. Verify status with `workspace`.

If `index` fails, confirm Ollama is running:

```bash
curl http://localhost:11434/api/tags
```

### MCP server fails to start (tools missing from Claude Code)

```bash
which codescout        # verify the binary is on PATH
codescout --version    # verify it runs
claude mcp list        # verify it is registered
```

If `codescout` is not on PATH, install it (`cargo install codescout`) or add
`~/.cargo/bin` to your PATH.

### SubagentStart hook not firing

After updating Claude Code, plugins sometimes need to be re-enabled:

```bash
claude /plugin list
```

If `codescout-companion@sdd-misc-plugins` is absent, reinstall:

```
/plugin install codescout-companion@sdd-misc-plugins
```


### Cross-repo git ops blocked

Ordinary Bash calls route to `run_command`. For sibling-repo git, run from this project's root:

    run_command("git -C /abs/path/to/sibling <subcommand>")

No `cd` and no workspace switch needed — `run_command` sandboxes cwd to the project. (Pre-1.11.3 the hook recognised a leading `cd <dir>` to a sibling repo and let the command through to native Bash; that escape was removed because it silently bypassed Read/Edit guards too.)

A native Bash call with `tool_input.sandbox_permissions: "require_escalated"` continues through the host's permission flow, because `run_command` cannot carry the host's sandbox approval request. The routing hook emits advisory context, never an approval decision. Ordinary calls and native source-file reads/edits retain their routing rules.

A stock Codex payload does not carry `sandbox_permissions`, as far as we measured: its `exec_command` handler in upstream source of 2026-10-13 builds `tool_input` as `{"command": ...}` only, and [openai/codex#40996](https://github.com/openai/codex/issues/40996) reports a captured payload without the field. So on Linux, where the hook recognises a Codex host, a Bash payload without the field is left to Codex and its approval prompt, whether or not the command asked for escalation. On macOS and Windows the hook does not recognise Codex: it routes the call to codescout, and the native approval prompt never appears (this repo's `docs/boxes/quality/bugs/2026-11-24-codescout-companion-blocks-codex-native-escalation-before.md` records the measurements).

If you hit this there, either ask the user to run the command with `!`, or opt the main agent out of the guard with `block_reads: false` in `.claude/codescout-companion.json` (a subagent stays guarded; that setting also lifts the Read, Grep and Edit routing for the main agent).

## Coupling to codescout

This plugin is **intentionally tightly coupled** to codescout. It reads
codescout's SQLite DB, calls its CLI binary, and references its internal
schema. It should be updated whenever codescout adds features that affect
exploration workflows.

### `principal-stamp.mjs` and the server version

`principal-stamp.mjs` writes an argument key (`dev.codescout.mcp/agentId`) that
only a codescout server carrying `session_key::principal_from_arguments` reads
and strips. It runs in Codex only: in Claude Code the mod passes the permission
mode as auto, so the stamp does nothing there. The two halves ship from different repos and update independently, so
the pairing matters:

- **New hook, old server** — safe. The key reaches the tool's argument parsing,
  where it is ignored. Measured 2026-09-14 at the live tool surface; an earlier
  draft of the server's own doc comment asserted the opposite (that
  `deny_unknown_fields` would refuse it) and was corrected against the
  measurement. Not exhaustively proven for every tool, so treat it as "no
  observed rejection" rather than a guarantee — the cost of being wrong is one
  failed call, not corruption.
- **New server, old hook (or no plugin)** — safe and is the default everywhere
  else. Absent key means "this session's own parent", which is exactly right for
  a session that spawns no subagents.

Neither half is load-bearing for correctness: without the stamp the server
over-delivers guides it already sent, which costs context and nothing else.

## Session context and verification

The version 1 [[session-context|session context contract]] separates root identity, history coverage, lifecycle support and peer contact across Claude Code and Codex. Codescout's gate.sh --check needs no identity; authored formatting requires validated context and refuses uncertain ownership. Missing context blocks formatting while the leased verification lanes still run. Actual Claude owned formatting passes. Codex native MCP context and known writer recovery pass; complete code-mode history remains limited, so its observed resumed formatter preserves bytes and reports UNKNOWN. See the linked guide for exact options, installed-load observations and remaining authentication/history limits.
## Changelog
### 1.13.1

- `subagent-guidance.sh`: replace the vague nav directive with an **exploration protocol** (v1.1) for code subagents — Phase 0 loads project knowledge (memories + open-bug ledger via `artifact(find, kind="bug")` + matching `get_guide`), Phase 1 routes each lookup by what the agent knows, Phase 2 adds evidence discipline (a finding needs bytes actually read; for tool-behavior claims run the call and read real output; a doc/comment the code contradicts is itself a finding), plus a report contract requiring a `Ledger checked:` line. Folds in the `reconnaissance` skill's run-the-call and doc-vs-code ingredients. The `CODESCOUT RULES` compression-resilient block is unchanged. Provenance: codescout `docs/trackers/prompt-hamsa-audit-log.md` codescout:A-16 (3-arm bug-hunt A/B) + codescout:A-15 (memory-blind subagents).

### 1.13.0

- Three new hooks enforce codescout's `constitution` tracker archetype mechanically instead of by prose trust: `constitution-guard.sh` (`PreToolUse`, deny-once-per-epoch for path-scoped rules), `constitution-brief.sh` (`UserPromptSubmit`, once-per-epoch injection of global/path-less rules), `constitution-epoch-bump.sh` (`PreCompact`, resets exposure so rules re-surface after compaction). All shell into the `codescout constitution-check` CLI subcommand and degrade to silent allow/no-injection on any internal failure. See `docs/plans/2026-07-06-constitution-tracker-hooks.md`.

### 1.12.2

- `tracker-hygiene`: six Phase 4/5 fixes from the first live sweep. **D9 defer-vs-refresh** criterion (default to defer; auto-refresh only mechanical gather-driven bodies, never fabricate into append-only/domain-expert registries like `SI-N`). **Graduation semantics** defined (a sweep advances a detector's streak only if it fired and every finding was approved; no-finding and deferred sweeps are neutral). **Batching** homogeneous same-fix findings into one gate below the 25-finding threshold. Plus: exclude `docs/issues/` from the catalog cross-check, note D1's per-file placement judgment, and the ledger self-SHA convention ("this commit").
### 1.12.1

- `tracker-hygiene`: fix cross-workspace guidance found by the first live sweep. A foreign-project sweep must `workspace(activate, read_only=false)` (the catalog detectors D4/D9 go through `artifact()`/`artifact_refresh()`, which have no `workspace=` param and query only the active project); the old "pin, never activate" rule silently ran at most the file-based detectors. Also note the file-inventory-vs-catalog scope mismatch (catalog returns trackers project-wide) and that `librarian(doctor)` is not project-scoped.

### 1.12.0

- New skill `tracker-hygiene`: periodic, human-gated tracker-corpus sweep — six detectors (index-drift, terminal-not-archived, stale-active, frontmatter-catalog-mismatch, canonical-conflict, augmentation-stale), per-project sweep ledger with HY-N self-improvement entries, per-detector batch-approval graduation.
- `session-start.sh`: one-line nudge when the newest `next_sweep_due` in the project's hygiene box (`docs/boxes/codescout/hygiene/`) is overdue.

### 1.11.1

- **Fix:** Bash branch of `pre-tool-guard.sh` now scopes the block to the active workspace, symmetric with Read/Grep/Glob/Edit/Write. Commands with a leading `cd <dir>` resolving outside `$CWD` pass through, enabling cross-repo git ops without a workspace switch. Test matrix added at `hooks/pre-tool-guard.test.sh` (9 cases).

### 1.5.3

- **Feature:** `SubagentStart` hook now always injects an active tool-use directive into coding subagents, even when no `.codescout/system-prompt.md` exists. Previously the hook silently exited when the system prompt was absent, leaving subagents (code-reviewer, design agents, etc.) with no guidance to prefer codescout tools over Read/Grep/Glob/Bash.

### 1.5.2

- **Fix:** Improved detection of false positives in Bash read-tool detection
- **Fix:** Block Bash grep/cat/head/tail on source files

### 1.5.1

- **Fix:** Expand Bash guard to block `grep`/`cat`/`head`/`tail` on source files — agents were bypassing Read/Grep guards by routing through Bash
- **Fix:** Session-start connectivity note no longer says "fall back to Read/Grep/Glob" (those are now hard-blocked); clarifies ToolSearch is not needed

### 1.5.0

- **Switch:** PostToolUse soft warnings → PreToolUse hard blocks for Read/Grep/Glob/Bash(sed -i) on source files — soft warnings were ignored because tool output was already in context
- **Rename:** `post-tool-guidance.sh` → `pre-tool-guard.sh`
- **Update:** Block messages now say "BLOCKED" instead of "deprecated, will be blocked"

### 1.4.1

- **Fix:** Add `git worktree prune` guidance to write guard block message — prevents agent looping when worktree directory is already deleted
- **Update:** Plugin description and README to reflect actual behavior (system-prompt.md injection, not tool guidance injection)

### 1.4.0

- **Add:** Inject `.codescout/system-prompt.md` verbatim into SessionStart and SubagentStart — project-specific guidance generated by `codescout onboard`, reaches all agents
- **Remove:** `guidance.txt` — confirmed redundant; MCP `server_instructions` are re-sent per subagent's fresh session, generic tool routing is already covered
- **Simplify:** `subagent-guidance.sh` now exits silently when no `system-prompt.md` exists
- **Requires:** codescout >= fb302f4 for `system-prompt.md` generation at onboarding

### 1.3.1

- **Fix:** Use mtime to find newest worktree in fallback
- **Fix:** Normalize path in `ce-activate-project`, add escape hatch to guard

### 1.3.0

- **Add:** Worktree write guard — hard-blocks MCP write tools until `workspace` is called after `EnterWorktree`

### 1.2.1

- **Fix:** Remove ToolSearch references from guidance — MCP tools auto-load, no manual step needed
- **Add:** Graceful degradation — fallback note when MCP server fails to connect
- **Add:** Connectivity caveat in SessionStart output (hooks can't verify MCP handshake)
- **Add:** Auto-reindex at session start (background, non-blocking)
- **Add:** Drift warnings for significantly changed files
- **Fix:** Sync guidance.txt with server_instructions.md
- **Fix:** Clean up README to match actual hook behavior

### 1.1.0

- **Switch:** PreToolUse hard-blocking → PostToolUse soft-blocking for Read/Grep/Glob on source files
- **Remove:** `semantic-tool-router.sh` (replaced by `post-tool-guidance.sh`)
- **Add:** `worktree-activate.sh` PostToolUse hook for git worktree support
- **Update:** Tool name references to match codescout API rename (`symbols`, `search_pattern`, `references`, `replace_symbol`, etc.)
- **Fix:** Detect codescout from `~/.claude/.claude.json` (where `claude mcp add` writes), not just `settings.json`
- **Strengthen:** `read_file` marked as LAST RESORT in all guidance
- **Add:** Auto-index + drift warnings design doc (`docs/plans/`)
- **Add:** Companion plugin documentation in CLAUDE.md

### 0.1.1

- Single-source guidance via `guidance.txt`
- Workspace scoping for PreToolUse blocking

### 0.1.0

- Initial release: SessionStart, SubagentStart, PreToolUse hooks
- Auto-detection from `.mcp.json` and global settings
