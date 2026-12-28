# Changelog

All notable changes to claude-plugins are documented here, organized by plugin.
Dates are release dates. Versions follow [Semantic Versioning](https://semver.org/).

---

## codescout-companion

Companion plugin for the [codescout](https://github.com/mareurs/codescout) MCP server.

### [Unreleased]

- **One scratch-box start text asks for a saved plan at every task.** Before its first change a session files its plan with a body (`codescout box scratch add --kind plan --title T --text body -`: the goal, `Done when`, and for a larger task the steps or the path of the plan file); it files a finding it leaves as a `residual` or a `question` at once, and each undone step as a `residual` before the final answer. The hook files no empty plan of its own. Measured on headless sonnet 5.6 sessions (`tests/acceptance/scratch-pointer/plan.py`): a plan saved before the first change in 23 of 24 over four small tasks; on the one task that the earlier text got too, 6 of 6 against 0 of 6. The text also names the seven kinds, the 14 days and `promote`. Install the codescout binary that keeps a box with only open plans for 14 days first: an older one removes it an hour after the session ends. The count of open entries for a resume and a compaction leaves `plan` entries out.
- **A subagent gets the scratch-box line only when the parent's box holds an open `todo`, `question` or `ruling`.** Before, frictions, residuals and notes counted too, and a subagent can act on none of them.
- **The start text no longer names the reconnaissance skill and the context miner.** Claude Code lists both itself. In 60 headless sessions with the two blocks neither was started once, and the 80 without them did no worse (`tests/acceptance/session-start/rules.py`). Both still work when you call them.
- **`$` in a Code Mode script runs in Claude Code's own Bash tool.** A command moves to the background at its timeout, `rg` with no match is not an error, and the permission rules and the git worktree guard apply. A subagent that activated its own project stays on `run_command`. A failing command with more than 10,000 characters of output comes cut: send it to a file.
- **Code Mode scripts work again with codescout on Claude Code 2.1.358.** It gives a script's calls another id, so the companion took them for calls of the model: `file()` returned an outline, `write()` and `edit()` were refused, and `$` returned codescout's JSON.
- **Native `Read` of the session scratchpad is no longer refused.** It holds work files, and `read_file` pages cost a subagent 14 to 31 calls for one long file. Edit, Write and search there still go through codescout.
- **`[recon]` in the status line means that reconnaissance ran in this session.** The companion wrote its marker at every start; now only the skill does. Bright for 30 minutes, then dim (buddy, agy and pi status lines).
- **`research-subagent` and `research-web` name the fallback when the researcher server is absent:** the harness's own web search.
- **The wake for a finished background job says "A background job reports:"**, not "Stop hook blocking error from command".
- **Claude Code tool hooks run in a mod on `tool.call`** (`hooks/register.ts`): no process per tool call in Claude Code.
- **Codex** reads `.codex-plugin/plugin.json` and `hooks/codex-hooks.json`: every Codex user approves the 20 companion hooks again once.
- **`codescout-redirect` is part of the companion's mod.** Uninstall the `codescout-redirect` plugin (if installed) after updating.
- **Codex:** codescout configured only in `$CODEX_HOME/config.toml` is detected, so the guards and the guidance work without a Claude Code configuration (Linux).
- **Codex:** a server that only a file of Claude Code names (`.mcp.json`, `.claude.json`, `settings.json`) no longer turns the guards on in a Codex session, which does not have its tools. For a server of a Codex plugin or of the project's `.codex/config.toml`, set `server_name` in `.claude/codescout-companion.json`.
- **GitHub Copilot** is no longer supported for the companion's tool hooks.
- **A Claude Code session whose mod did not load** has the guards off, and the session says so.

### [1.8.0] — 2026-03-05

- **Rename:** `codescout-routing` → `codescout-companion` — better reflects what the plugin does
- Config file `.claude/codescout-companion.json` checked first, falls back to `codescout-routing.json` and `code-explorer-routing.json`
- Install command is now: `/plugin install codescout-companion@sdd-misc-plugins`

### [1.7.0] — 2026-03-05

- **Rename:** `code-explorer-routing` → `codescout-routing` — aligns plugin name with the codescout MCP server rename
- **Backwards compat:** Config file `.claude/code-explorer-routing.json` still works (new name `.claude/codescout-routing.json` checked first)
- **Fix:** `block_reads: false` (boolean) now works in config — previously only the string `"false"` was recognized due to jq's `//` treating boolean false as absent
- Install command is now: `/plugin install codescout-companion@sdd-misc-plugins`

### [1.6.0] — 2026-03-05

- **Rename:** CE → codescout across all hook messages and variable names

### [1.5.5] — 2026-03-03

- **Fix:** `pre-tool-guard`: stronger enforcement messages ("WRONG TOOL / STOP / YOU MUST") to improve routing compliance; rename `deny()` → `enforce()`
- **Fix:** `pre-tool-guard`: remove Glob wildcard bypass (`*.ext`) and Read limit/offset bypass — all source file access goes through CE tools
- **Fix:** `session-start`: auto-create `.code-explorer` symlink for worktree sessions resumed without going through `EnterWorktree`
- **Fix:** `worktree-activate`: `mkdir -p .code-explorer/` before symlinking so fresh projects work without a prior server run
- Shorten "code-explorer" → "codescout" / "CE" in hook messages for brevity
- `.gitignore`: add `.code-explorer/private-memories/` exclusion

### [1.5.4] — 2026-03-01

- **Feature:** `PreToolUse` hook hard-blocks all `Bash` tool calls and redirects to `run_command` — eliminates direct shell use for code work entirely

### [1.5.3] — 2026-03-01

- **Feature:** `SubagentStart` hook now always injects an active tool-use directive into coding subagents, even when no `system-prompt.md` exists

### [1.2.3] — 2026-02-28

- Intercept `sed -i` on source files via PostToolUse on the Bash tool
- Warns and suggests `edit_lines`, `replace_symbol`, `insert_code`, or `rename_symbol`
- Handles all in-place variants: `sed -i`, `sed -i.bak`, `sed -i ''` (macOS), `find ... -exec sed -i`
- Non-source files (`.sh`, `.json`, `.md`) and piped sed pass through silently

### [1.2.2] — 2026-02-28

- Add `goto_definition` and `hover` to FIND guidance (new LSP navigation tools in codescout)
- Fix EDIT guidance: `insert_before_symbol` / `insert_after_symbol` → `insert_code(position=before/after)`
- Syncs guidance.txt with codescout's updated server_instructions.md

### [1.2.1] — 2026-02-27

- Remove ToolSearch references (tool removed from Claude Code)
- Add graceful degradation: hint to fall back to Read/Grep/Glob if MCP fails to connect
- Auto-reindex runs in the background — no longer blocks session start
- Auto-reindex: detects how many commits behind HEAD and reports it
- Drift warnings at session start: surfaces high-drift files from `drift_report` table
- Cross-repo exploration guidance injected into subagents (absolute paths + activate_project pattern)

### [1.1.0] — 2026-02-26

- PostToolUse soft-block: warns when Read/Grep/Glob target source files, suggests symbol-tool alternatives
- Worktree support: detects git worktrees in SessionStart, skips auto-index inside worktrees
- PostToolUse `worktree-activate` hook: re-activates codescout project when entering a worktree
- Single-source guidance: `guidance.txt` is the canonical text injected by both SessionStart and SubagentStart
- Workspace scoping: PostToolUse warnings only fire for files inside the active workspace root
- Tool name sync: updated to match codescout API renames (list_symbols, find_references, etc.)
- Improved deny messages; `.sh` files unblocked from source-file warnings

### [0.1.1] — 2026-02-26

- Fix detect-tools.sh quality issues
- Strengthen guidance injection; improve MCP config detection reliability

### [0.1.0] — 2026-02-26

Initial release. Supersedes tool-infra for projects using codescout.

- `detect-tools.sh`: scans 4 config locations for codescout (routing config, .mcp.json, .claude.json, settings.json)
- SessionStart hook: injects tool guidance + onboarding/memory hints into main agent
- SubagentStart hook: injects same guidance into all spawned subagents
- PostToolUse hook: blocks Read/Grep/Glob on source files, redirects to symbol tools

---

## legible

Output styles that make Claude's prose easier for a person to read and check.

### [0.2.0] — 2026-10-04

- **New skill `/legible:explain [ste|page]`.** It re-explains the previous answer. `ste` (the default) rewrites it in chat with STE structure rules and ends with a fixed "STE-inspired" label line. `page` writes one self-contained HTML file with one inline SVG diagram to `/tmp/legible/`, opens it, and checks one headless screenshot.
- Both forms copy the hedge words (*may*, *might*, *could*, *should*, *would*, *probably*, *likely*) and every "not measured / not verified" statement unchanged. A suspected error in the source becomes a `Possible error:` line; the original text stays.
- Tested against a no-skill baseline (`claude -p` + `claude -c -p`, 6 baseline runs, 13 runs with the skill over three rounds). Fixed: strict STE dropped or weakened hedges (*might* → *can*), a rewrite grew into new research (up to 31 turns), pages were written into the working directory, and a page could overwrite an earlier page with the same name.

### [0.1.0] — 2026-10-04

- **New plugin.** Output style `Explanatory STE`: the built-in Explanatory text (★ Insight blocks) plus 8 structure rules from ASD-STE100 Issue 9 at about 80% strength. It keeps the precise modals and drops the approved dictionary.
- Guard rails: keep every fact and hedge, never change code or quoted output, and a more specific instruction takes precedence.
- Select it as `legible:Explanatory STE` (namespaced plugin style).

---

## sdd

Specification-Driven Development: governance, workflow commands, and enforcement hooks.

### [2.2.1] — 2026-02-22

- Remove dead episodic-memory agent cases from subagent hook
- Align Explore agent spec filter to `.md` files only

### [2.2.0] — 2026-02-22

- Inject SDD context into Plan, general-purpose, and code-reviewer subagents (previously Explore only)
- Active spec listing in SessionStart: shows in-progress specs at session open
- Fire SubagentStart for all agent types, not just Explore

### [2.1.0] — 2026-02-08

Initial release.

- Specification-Driven Development workflow: spec → plan → implement → review lifecycle
- Constitutional governance hooks
- SDD commands and skills

---

## tool-infra *(deprecated)*

> **Deprecated as of 2026-02-26.** Superseded by [codescout-companion](#codescout-companion).
> tool-infra will be decommissioned in a future release. New projects should use codescout-companion.

### [2.8.0] — 2026-02-23 *(final release)*

- Serena JetBrains backend support: correct tool names and capabilities for the IntelliJ-backed Serena variant
- `ide_find_symbol` bridge pattern for Kotlin/Java symbol lookup

### [2.7.1] — 2026-02-22

- Kotlin/Java blocked-tool messages now guide toward `ide_find_symbol` bridge
- Warn against using Bash agents for code work
- Revert agent-type selection guidance (proved confusing in practice)

### [2.7.0] — 2026-02-21

- Language-aware routing for Plan agents
- claude-context integration: routes semantic queries to the self-hosted search MCP

### [2.6.0] — 2026-02-21

- Dual-tool mode: routes to both Serena and IntelliJ tools based on language context

### [2.5.1] — 2026-02-16

- Inject guidance into ALL subagent types (previously Explore only)
- Language-aware routing: different tool recommendations per language
- Read interception: blocks raw Read calls on source files

### [2.4.0] — 2026-02-13

- mcp-param-fixer overhaul: auto-corrects malformed MCP parameters instead of deny-and-retry
- `find_symbol` name_path and include_body parameter fixes

### [2.2.0] — 2026-02-10

- Auto-detect MCP servers from `.mcp.json` and `.claude/tool-infra.json`
- Session-start hook with tool reminder and schema pre-loading
