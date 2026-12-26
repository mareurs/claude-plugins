# Claude Plugins

An opinionated collection of Claude Code plugins, primarily developed for internal team use. Public so colleagues and collaborators can install directly.

These plugins reflect specific workflows and tool choices -- they may not suit every setup. Feel free to fork and adapt.

## Quick Start

Claude Code. The marketplace is registered as `sdd-misc-plugins`, the `name` in `.claude-plugin/marketplace.json`:

```
/plugin marketplace add mareurs/claude-plugins
/plugin install sdd@sdd-misc-plugins
/plugin install codescout-companion@sdd-misc-plugins
/plugin install buddy@sdd-misc-plugins
```

Codex, with `codescout` on your PATH. Buddy's `PostToolUse` hook provides the `[cs-hint]` advisories.

```
codex plugin marketplace add mareurs/claude-plugins
codex plugin add buddy@sdd-misc-plugins
codex mcp add codescout -- codescout start
```

Codex never runs a plugin hook before you approve it, and installing the plugin does not approve it. The interactive `codex` asks at its next start ("Hooks need review"): choose "Review hooks" and press `t` to trust all, or choose "Trust all and continue". The same screen opens later with `/hooks` (Codex documents it; not tried here). Non-interactive runs (`codex exec`, an app-server client) show no prompt and run no unapproved hook. The advisories go to the model, not to your screen. The approval holds until the plugin's own files change, so a new version of the plugin asks for it again.

The [Codex catalog](./.agents/plugins/marketplace.json) lists `buddy`, `codescout-companion`, `legible`, `sdd`, and `session-bridge`. Codex loads the `legible:explain` skill, while the `Explanatory STE` output style uses Claude Code's `/output-style`. `code-status`, `codescout-display`, `hint-echo`, and `statusline` are listed in the [Claude Code catalog](./.claude-plugin/marketplace.json).

If you installed the retired `cs-hint-codex` plugin, enable and approve Buddy's `PostToolUse` hook in `/hooks`, then run `codex plugin remove cs-hint-codex@sdd-misc-plugins` and restart Codex.

OpenCode (v2), from a clone of this repo. The installer links the plugins into `~/.config/opencode/` and never edits `opencode.json`; it prints the codescout MCP block to add yourself.

```bash
git clone https://github.com/mareurs/claude-plugins && cd claude-plugins
./harnesses/opencode/install.sh            # default set: codescout-companion, sdd, legible, session-bridge
./harnesses/opencode/install.sh --plugins buddy,statusline,hint-echo   # opt-in (or --plugins all)
./harnesses/opencode/install.sh --check    # add --plugins all to check every plugin
opencode service restart                   # the background service caches plugin code
```

### Updating and git worktrees (Claude Code)

`claude plugin update` changes one install scope per run ([docs](https://code.claude.com/docs/en/plugins/install.md)), and a `local` or `project` install has one record per project directory. If you work in git worktrees, a worktree that you later delete can leave a record on an old version. Two habits avoid it:

- Install with `--scope user` (`claude plugin install <plugin>@sdd-misc-plugins --scope user`). A user-scope record has no `projectPath` and covers every project and worktree.
- After an update, run `claude plugin list` and check that each plugin shows the version you expect.

Whether Claude Code creates a record for each new worktree path, and whether it prunes records of deleted paths, is not documented; the habits above do not depend on either.

### Staying current (Claude Code)

A plugin whose version string does not change is never refreshed, and a marketplace that is not an official one does not update by itself. Turn auto-update on for this marketplace, once per project in `.claude/settings.json` (or per user in `~/.claude/settings.json`):

```json
{
  "extraKnownMarketplaces": {
    "sdd-misc-plugins": {
      "source": { "source": "github", "repo": "mareurs/claude-plugins" },
      "autoUpdate": true
    }
  }
}
```

Or open `/plugin`, choose **Marketplaces**, select `sdd-misc-plugins` and turn auto-update on. Claude Code checks once after your first message of a session, after a random delay of up to 10 minutes; run `/reload-plugins` to use what it fetched. By hand: `/plugin marketplace update sdd-misc-plugins`. Source: [Claude Code docs](https://code.claude.com/docs/en/plugins/host-marketplace.md) ("Keep users up to date"); the placement of `autoUpdate` on the entry follows that page's wording and has not been tried here.

## Available Plugins

| Plugin | Version | Description |
|--------|---------|-------------|
| **[sdd](./sdd/)** | 3.0.5 | Specification-Driven Development: governance, workflow commands, and enforcement hooks |
| **[codescout-companion](./codescout-companion/)** | 1.28.1 | Companion plugin for [codescout](https://github.com/mareurs/codescout) MCP server: injects tool guidance, redirects Read/Grep/Glob/Edit/Write to symbol-aware tools, auto-reindex + drift warnings, worktree shared-asset symlinking |
| **[statusline](./statusline/)** | 1.2.4 | **Superseded by `code-status` in code mode; kept for profiles without it.** Rich, color-coded terminal status line: model, context %, rate limits (incl. per-model weekly), git info, duration. Self-heals orphan `statusLine` settings when sibling plugins are uninstalled. |
| **[buddy](./buddy/)** | 0.13.6 | Himalayan-aesthetic bodhisattva companion: 12 specialist masters on demand, `[cs-hint]` advisories, focus tracking, statusline integration |
| **[Pi harness](./harnesses/pi/)** | 0.1.0 | Companion for [pi](https://github.com/earendil-works/pi-mono): Codescout routing, skill-load tracker, recon badge, MCP status widget, and local read-only session snapshots |
| **[OpenCode harness](./harnesses/opencode/)** | — | OpenCode v2 adapter for codescout-companion, sdd, legible, session-bridge, buddy (hooks, specialists, `/buddy-*` commands, sidebar spirit animal), a statusline under the prompt, and hint-echo toasts |
| **[session-bridge](./session-bridge/)** | 0.10.0 | Channel between Claude Code sessions: ask a live session through a read-only fork, and post notices that reach the sessions they matter to. One Rust binary, `session-bridge`, with the subcommands `serve`, `hook`, `filter` and `notices`. |
| **[legible](./legible/)** | 0.2.3 | Output style `legible:Explanatory STE`: the Explanatory style (★ Insight blocks) plus about 80% of the ASD-STE100 writing rules, so prose is easier to read and check. |
| **[hint-echo](./hint-echo/)** | 0.2.1 | Mod that shows you the `additionalContext` tool hooks hand to the model (such as `[cs-hint]`) as a dim transcript row. Read-only: the model gets the same context. |
| **[box-viewer](./box-viewer/)** | 0.1.1 | Mod: `/boxes` opens a pane that browses the codescout boxes and `docs/` and reads their Markdown files. Read-only. |
| **[codescout-display](./codescout-display/)** | 0.2.0 | Claude Code mod: draws each codescout and session-bridge tool call as one compact card in verbose mode, with a colored diff for edits and a fold for long results, and draws a message from another session or a hook as a card. Screen only: the model reads the same result. Design: `docs/superpowers/specs/2026-11-24-codescout-display-mod-design.md`. |
| **[code-status](./code-status/)** | 0.3.4 | Claude Code mod: the status line of code mode. Buddy's pet, mood, specialists and skills, with git, context, rate-limit and cost gauges on its first row. Needs `buddy` in the same profile. |

## Retired plugins

| Plugin | Last version | Replacement |
|--------|--------------|-------------|
| **[[2026-11-09-cs-hint-codex-bundle-design\|cs-hint-codex]]** | 0.1.2 | Buddy's `PostToolUse` hook already includes the full `[cs-hint]` advisory rules. |

## Requirements

- [Claude Code](https://claude.com/claude-code) CLI
- [jq](https://jqlang.github.io/jq/) -- used by the status line, the install scripts and the release scripts

### Per-plugin requirements

| Plugin | Additional Requirements |
|--------|----------------------|
| **sdd** | `codescout-companion` (the `spec-drift` skill), `superpowers`, and the codescout MCP server. |
| **codescout-companion** | [codescout MCP](https://github.com/mareurs/codescout) server configured in `.mcp.json` or globally. |


## Pi

For [pi](https://github.com/earendil-works/pi-mono) users, this repo ships a harness adapter in [`harnesses/pi/`](./harnesses/pi/). The `harnesses/` directory is the home for non-Claude-Code integrations; future Codex, GitHub Copilot, and other harness adapters belong alongside Pi there.

**Full setup** involves three components that layer on top of each other:

1. **pi-mcp-adapter** (pi package) — connects MCP servers to pi
2. **claude-plugins Pi harness** — widget, session bridge, guards, and skill dirs wired into pi
3. **codescout-companion Pi adapter** — routing extension + canonical skills, packaged with this repository

Quick install (claude-plugins part):

```bash
pi install npm:pi-mcp-adapter          # once — adds pi-mcp-adapter package
git clone https://github.com/mareurs/claude-plugins
cd claude-plugins/harnesses/pi
./install.sh
```

Then configure `~/.pi/agent/mcp.json` with your codescout binary path and any API keys, and run `/mcp reconnect codescout` once in pi to warm the directTools cache.

What you get:
- Widget below the editor: `cs: reconnaissance  [recon F2/W1]`, `skills: debugging-yeti, pdf …`, `MCP: 2/2  codescout ●  researcher ●`
- All skill directories (`codescout-companion/skills`, `buddy/skills`, `sdd/skills`) wired into pi — no duplication
- codescout tools (`symbols`, `read_file`, `edit_code`, …) available as first-class pi tools (not proxied)
- Research skills (`/skill:research-web`, `/skill:research-subagent`) ready with researcher-mcp

See [[pi|harnesses/pi/README.md]] for the full step-by-step install, `mcp.json` examples, extension details, and skill reference.


### Routing pi through a local LLM proxy

pi supports an Anthropic-Messages-compatible proxy for any provider via
`~/.pi/agent/models.json`. Two patterns worth knowing:

**Single upstream (Anthropic direct):**

```json
{
  "providers": {
    "anthropic": { "baseUrl": "http://localhost:8082" }
  }
}
```

**Multiple upstreams through one proxy (Anthropic + GitHub Copilot):** if your
proxy has a fixed upstream, use a per-request `X-Proxy-Upstream` header so the
proxy can route to the right backend. The header is stripped before forwarding.
GitHub Copilot models already speak the Anthropic Messages API, so the same
proxy serves both.

```json
{
  "providers": {
    "anthropic": { "baseUrl": "http://localhost:8082" },
    "github-copilot": {
      "baseUrl": "http://localhost:8082",
      "headers": { "X-Proxy-Upstream": "https://api.individual.githubcopilot.com" }
    }
  }
}
```

See [`docs/pi-integration.md`](./docs/pi-integration.md) for the full setup:
proxy implementation, local model providers, skill versioning, and the
`X-Proxy-Upstream` contract.
## OpenCode

For [OpenCode](https://opencode.ai) v2, the adapter in [`harnesses/opencode/`](./harnesses/opencode/) bridges this repo's plugins to OpenCode's plugin API. The plugin code stays in the existing packages; the adapter runs their hooks and links their skills and commands.

| Plugin | What you get in OpenCode |
|---|---|
| codescout-companion | source-redirect guard, routing directive, skills |
| sdd | spec and review guards, approvals, banner, skill and commands |
| legible | an agent with the Explanatory STE style, its skill |
| session-bridge | list and ask other OpenCode sessions through a read-only fork |
| buddy | its hooks (session start, prompt, tool advisories), specialist skills, `/buddy-*` commands, the spirit animal in the sidebar, and `/buddy-status` / `/buddy-legend` dialogs |
| statusline | one row under the prompt: model, agent, branch, working-tree diff, cache, cost, duration |
| hint-echo | a toast for each advisory a plugin hands the model after a tool call |

Install with the commands in [Quick Start](#quick-start). `buddy`, `statusline` and `hint-echo` are opt-in (`--plugins …` or `--plugins all`): `buddy` runs Python on every tool call. After installing, run `opencode service restart` (the shared background service keeps the plugin code it loaded first), then restart the TUI. `buddy` needs `python3` with PyYAML.

See [[opencode|harnesses/opencode/README.md]] for detection rules, the TUI parts, limits, and what is verified live versus asserted.
## Plugins

### SDD (Specification-Driven Development)

A strict layer over superpowers and codescout: code follows a spec and a plan that you approved, and a feature is reviewed before it reaches the base branch. You approve by typing `/sdd:approve ...`; the agent cannot.

**Commands:** `/sdd-init`, `/review`, `/sdd:approve` (yours only)

**Skills:** `sdd-flow` (the nine-step flow)

**Hooks:** spec-guard, review-guard, approve-intake, session-start, subagent-inject

Needs `codescout-companion`, `superpowers` and codescout. Guards are not a sandbox: shell writes are not detected, and your typed `/sdd:approve review` is the real gate.

See [sdd/README.md](./sdd/) for full documentation.

### codescout-companion

Companion plugin for [codescout](https://github.com/mareurs/codescout) MCP server. Routes Claude to use codescout's symbol-aware tools instead of Read/Grep/Glob. Auto-detects codescout from `.mcp.json`, `~/.claude/.claude.json`, `~/.claude/settings.json`, or `~/.claude.json`.

**Hooks:**
- **session-start** -- Tool guidance, memory hints, onboarding nudge, scratch box, auto-reindex
- **subagent-guidance** -- Tells each subagent how to load and choose codescout tools (MCP server_instructions only reach the main agent)
- **pre-tool-guard** -- PreToolUse: refuses native Read/Grep/Glob/Bash/Edit/Write on source files and names the codescout call
- **pre-edit-guards** -- PreToolUse: constitution rules, a warning for uncommitted changes of someone else, and the two worktree guards below
- **worktree-activate** -- PostToolUse: creates write-guard marker + names the project to activate after EnterWorktree
- **worktree-write-guard** -- PreToolUse: hard-blocks codescout write tools in a new worktree until the project is activated
- **relative-write-guard** -- PreToolUse (in the same core): refuses a relative-path codescout write from a linked worktree when the session's active project is another checkout of the same repository; the answer names `workspace=<worktree>` and the absolute path
- **cs-activate-project** -- PostToolUse: clears the write-guard marker after `workspace(action="activate")`
- **wake-on-job-end** -- Wakes the session when a background `run_command` ends
- **goal-stop-hook**, **box-flush-stop** -- Stop: check the goal, commit the box entries this session left

The full list is `codescout-companion/hooks/hooks.json` and the mod `hooks/register.ts`; Codex uses `hooks/codex-hooks.json`.

See [codescout-companion/README.md](./codescout-companion/) for details and configuration.

### Pi harness

The [Pi harness](./harnesses/pi/) integrates Codescout as Pi's primary code-intelligence layer. It owns three TypeScript extensions, the local session bridge, and an AGENTS.md routing guide.

**Extensions:**
- `codescout-companion.ts` (`harnesses/pi/`) — widget below editor: skill-load tracker, recon badge, MCP server status
- `secret-guard.ts` (`harnesses/pi/`) — fail-closed shell-egress guard
- `session-bridge.ts` (`harnesses/pi/`) — local, read-only Pi session snapshots
- `codescout-mode.ts` (`codescout-companion/.pi/`) — packaged routing adapter that routes Pi native read/edit/write and redundant source shell commands to Codescout when replacement tools are available

**Skills wired into pi:** reconnaissance, explore-project, 12 buddy specialists, sdd-flow, researcher-mcp, research-web, research-subagent, tracker-hygiene

**MCP:** codescout tools surface as first-class pi tools via `directTools` (no `mcp__codescout__` prefix). researcher-mcp optional.

See [[pi|harnesses/pi/README.md]] for full install instructions.

## Team Setup

Add to your project's `.claude/settings.json` so all team members get the plugins automatically:

```json
{
  "extraKnownMarketplaces": {
    "sdd-misc-plugins": {
      "source": {
        "source": "github",
        "repo": "mareurs/claude-plugins"
      }
    }
  },
  "enabledPlugins": {
    "sdd@sdd-misc-plugins": true,
    "codescout-companion@sdd-misc-plugins": true,
    "buddy@sdd-misc-plugins": true
  }
}
```

When team members trust the repository folder, Claude Code automatically installs the marketplace and plugins.

## Contributing

Working on this repo? Install the local git hooks once per clone:

```bash
./scripts/install-hooks.sh
```

They are not synced by git (nothing is, in `.git/hooks/`), so a fresh clone has none. The
`pre-push` shim carries force-push protection on `main` and a version-bump parity check
that stops a hand-bumped version reaching `main` while the installed profiles still
disagree about it. `./tests/run-all.sh` warns when they are absent.

## License

MIT
