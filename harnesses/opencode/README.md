# OpenCode harness

Runs this repo's plugins under [OpenCode](https://opencode.ai), the terminal coding agent.
Each one is a **host bridge**, not a fork: the OpenCode plugin translates OpenCode events
into what the Claude Code side already does, and the plugin's own files stay the source.

| Plugin | OpenCode plugin | What you get on OpenCode |
|---|---|---|
| `codescout-companion` | `codescout-companion.js` | The source-redirect guard, the routing directive, the circuit breaker; its skills and `/codescout-dashboard` |
| `sdd` | `sdd.js` | spec-guard and review-guard, the session banner, approvals through `/sdd-approve`, subagent plan pointers; the `sdd-flow` skill, `/sdd-review`, `/sdd-init` |
| `legible` | `legible.js` | A `legible` agent that writes in the Explanatory STE style; the `explain` skill and `/legible-explain` |
| `session-bridge` | `session-bridge.js` | `session_bridge_list_sessions` and `session_bridge_ask_session`: ask another OpenCode session from a read-only fork |
| `buddy` | `buddy.js` + `tui/buddy/` | buddy's hooks (mood signals, narrative, `[cs-hint]` advisories, memory nudges, the judge block, the summon fast path), the 12 specialist skills, `/buddy-*` commands, and the spirit animal in the sidebar |
| `statusline` | `tui/statusline/` | Model · variant, agent, git branch, working-tree +/-, cache tokens, cost, duration, under the prompt |
| `hint-echo` | `tui/hint-echo/` | A toast showing each advisory a tool hook handed the model |

`plugins/*.js` run in OpenCode's server; `tui/*/tui.js` run in the terminal UI (§TUI parts).
Most of this README is about `codescout-companion`, which came first. Each other plugin has
its own section below.

**Target: OpenCode v2.** The first version of this bridge was written against the v1 plugin
typing and v2 refused to load it — see §The v1 failure below, because it is the reason the
adapter is shaped the way it is and the reason §Verified vs asserted is written the way it is.

## The v1 failure

Installed on a real v2 host (2.1.3), the plugin was rejected at load:

```
Plugin must export a default definition with an id and an effect or setup function.
```

Not a config quirk. OpenCode's own v1→v2 migration doc states it flatly: **"V1 plugin
implementations do not run in V2 … Moving a file or renaming its config entry is not
enough."** The v1 shape — a default-exported async function returning a hooks object — has
no `id`, so it fails the loader's schema before any hook can register, and *every* feature
of the port dies silently behind a one-line error. What v2 actually wants, read out of the
installed binary:

```js
//  cj = Struct({ default: Union([
//                   Struct({ id: String, effect: <function> }),
//                   Struct({ id: String, setup: <function> }) ]) })
export default { id: 'codescout-companion', setup: async (ctx) => { …register…; return dispose } }
```

We take the `setup` arm, not `effect`, because the `effect` arm wants the Effect runtime and
an import from `@opencode/plugin` — which is **not installed** in `~/.config/opencode`
(that dir pins `@opencode-ai/plugin@1.18.25`, the v1 types). `{id, setup}` needs no import.

Channel renames that same rewrite had to absorb:

| v1 (what the first draft used) | v2 (what actually fires) |
|---|---|
| `tool.execute.before(input, output)` | `ctx.tool.hook("execute.before", (event) => …)` |
| `tool.execute.after(input, output)` | `ctx.tool.hook("execute.after", (event) => …)` |
| `experimental.chat.system.transform` | `ctx.session.hook("context", …)` — `event.system` is a typed `SystemPart[]` |
| `experimental.session.compacting` | `ctx.session.hook("compaction", …)` |
| args in `output.args`, id in `input.callID` | **one event object**: `{tool, sessionID, agent, messageID, id, input}` |
| return a hooks object | **register**; the return value is used as a *cleanup function*, so returning an object would be called at teardown |

`harnesses/opencode/tests/test-opencode-adapter.sh` now asserts the loader contract itself, so a v1-shaped
regression fails in CI instead of on someone's machine.

## What you get

- **Native `read` / `grep` / `glob` / `shell` / `edit` / `write` on files codescout can
  serve is denied**, with the same redirect advice Claude Code gets — including the
  circuit breaker that stands the guard down if the codescout tools it names never answer.
- **The codescout routing directive and the project system prompt are injected into the
  system prompt** on every request. OpenCode 2.1.3 *does* surface codescout's own MCP
  `server_instructions` (a live session showed the model quoting them, and the host posts
  "MCP server instructions are no longer available" when they drop). This block adds what
  those instructions lack: the OpenCode tool names (`codescout_<tool>`, `shell`, …) and the
  project's root `.codescout/system-prompt.md`.
- **Proof of life flows back.** When a `codescout_*` tool answers, the bridge notifies
  `cs-liveness.mjs`, which clears the circuit breaker and re-arms the guard.
- **Advisories reach the model.** When the guard allows a call but has something to say
  (the circuit breaker's stand-down notice, for one), the text is appended as a new
  `{type: "text"}` part on `result.content`, which is what the model reads.

## What you do NOT get (yet)

Honesty here is the point — see §Verified vs asserted before reporting a gap as a bug.

| Claude Code affordance | OpenCode status | Why |
|---|---|---|
| `SubagentStart` guidance injection | **absent** | No subagent-start hook found in v2's context (`ctx.tool/session/permission/shell` + transform domains). Subagents get no codescout directive. This is the single largest functional gap. |
| `SessionStart` pointer injection | approximated | folded into the `session.hook("context")` transform, which runs per request rather than once per session. |
| `PreCompact` epoch bump | approximated | `session.hook("compaction")` re-injects the directive; it does not run `constitution-epoch-bump.mjs`. |
| Post-tool advisory text | **delivered** (was silently dropped before 2026-11-09) | v2's `result.output` is structured data (a file *object* for `read`), and the model reads `result.content`. Advice is now pushed onto `content` in place. If `content` is not an array, the advice is dropped rather than risk corrupting the result. |
| Skills (`reconnaissance`, `tracker-hygiene`, …) | **not wired** | v2 has `ctx.skill.transform(...)`/`skill.list`, but its discovery configuration was never verified against a live session, so nothing is claimed. |
| Claude Code's statusline command (JSON on stdin) | **replaced** | v2 has no statusline command; it has TUI plugins that draw into named slots. `statusline` and buddy's spirit animal are TUI parts (§TUI parts). Rate limits have no OpenCode source and are not drawn. |
| Background-job continuation | **not ported** | `background-wake/` has `claude-code` and `codex` adapters; an OpenCode adapter would be its own piece of work. |

## sdd

`sdd.js` runs sdd's own hook scripts from OpenCode's plugin callbacks, so the rules are the
same as on Claude Code:

| Claude Code | OpenCode |
|---|---|
| `spec-guard.mjs` on Write/Edit and codescout write tools | `execute.before` on `edit`, `write`, `patch` and `codescout_edit_file`/`edit_code`/`create_file`/`doc`. A `patch` is checked file by file |
| `review-guard.mjs` on Bash and `run_command` | `execute.before` on `shell`/`bash` and `codescout_run_command` |
| `session-start.mjs` (SessionStart) | `session.hook("context")` in top-level sessions: run once, cached, refreshed after an approval |
| `approve-intake.mjs` (UserPromptSubmit) | `session.hook("context")`: the latest **user** message of a **top-level** session, once per message |
| `subagent-inject.mjs` (SubagentStart) | `session.hook("context")` in child sessions (`general` counts as an implementer) |
| `/sdd:approve`, `/review`, `/sdd-init` | `/sdd-approve`, `/sdd-review`, `/sdd-init` |

- **The approval boundary.** OpenCode has no prompt-submit event, so approvals are read
  from the latest user message. The model cannot write user messages in its own session.
  A subagent's first message *is* written by the model, so child sessions never approve.
  If the session lookup fails, no approval is processed: approvals fail closed.
- **Command names.** OpenCode has a built-in `/review`, and `:` is not allowed in a
  Windows filename, so the commands are dashed. `install.sh` renders `/sdd-review` and
  `/sdd-init` from `sdd/commands/` with the plugin path filled in (re-run it after editing
  them), and `sdd.js` maps the names inside hook messages. The `sdd-flow` skill points
  OpenCode sessions at `references/opencode.md`.
- **Argument names.** OpenCode's `edit` sends `oldString`/`newString`; sdd's guards read
  Claude Code's `old_string`/`new_string`. The bridge passes both. Without that, an edit
  writing `status: approved` got past the approval guard (caught by the test suite).
- **With codescout-companion installed**, codescout's guard runs first and blocks native
  `edit`/`write`/`shell` on source, so sdd's guard sees codescout's write tools instead.

Verified live on 2.1.3, with only `sdd.js` loaded (`OPENCODE_CONFIG_DIR` pointing at a
config with just this plugin): a source edit, a new source file, an agent edit of
`status: approved` and a shell write to the approval records are all denied without an
approved plan; the edit is allowed once a plan is approved; the banner states the mode;
`/sdd-approve spec a`, sent through the server's command route, approved the spec. Unit
tests (real hooks, throwaway git repos): `node harnesses/opencode/tests/test-sdd.mjs`.

## session-bridge

`session-bridge.js` is the OpenCode front end of the one Rust `session-bridge` binary that
also serves Claude Code and Codex, so an OpenCode session reaches Claude Code sessions,
Codex threads and other OpenCode sessions, and they reach it. `send_message` reaches Codex
threads and OpenCode sessions only; a Claude Code session is reached through `ask_session`
and `post_notice`. The plugin only:

- **Exposes four direct tools** — `session_bridge_list_sessions`, `_ask_session`,
  `_send_message`, `_post_notice` — each running
  `session-bridge call <tool> --opencode-caller <tctx.sessionID>` with the arguments as JSON
  on stdin (argv array, never a shell). The tools set `codemode: false`; without it,
  OpenCode exposes a plugin tool only inside its code-mode `execute` tool (measured). Esc or
  the plugin's timeout sends SIGTERM, then SIGKILL after 5 s, so the bridge can still remove
  an ask fork.
- **Feeds the binary's hook output** (repository notices) into the session
  on `session.context` and `tool.execute.after`. Hooks fail open.
- **Registers the hidden `session-bridge-reader` agent** that an ask's fork runs under. It
  denies everything and then allows only reading tools (`read`, `grep`, `glob`, `list`,
  codescout's read tools); OpenCode's `plan` agent is not read-only on 2.1.3. The `* deny`
  also keeps the bridge tools from the fork, so a fork cannot ask or message anyone.

The binary is `SESSION_BRIDGE_BIN`, else `session-bridge` on `PATH`, else
`~/.local/bin/session-bridge`, else `${CARGO_HOME:-~/.cargo}/bin/session-bridge`. Discovery,
addresses, the ask flow, limits and caller identity are documented in
[`session-bridge/README.md` § OpenCode](../../session-bridge/README.md#opencode). Unit tests
(a fake binary): `node harnesses/opencode/tests/test-session-bridge.mjs`.
## legible

Claude Code selects legible's output style with `/output-style legible:Explanatory STE`.
OpenCode has no output styles, so `legible.js` registers a **`legible` agent** instead: pick
it with Tab in the TUI, or `opencode run --agent legible`.

- The agent copies the `build` agent's permissions and model, so it can do everything
  `build` can. Only the writing style changes.
- It does **not** set the agent's `system` prompt. On 2.1.3 a `system` prompt *replaces*
  OpenCode's coding prompt, which is the opposite of the style's
  `keep-coding-instructions: true`. The style text is added through
  `session.hook("context")`, and only while the active agent is `legible`.
- `/legible-explain [ste|page]` runs the `explain` skill on the previous answer, like
  `/legible:explain` on Claude Code.

Verified live on 2.1.3: the style is in the prompt under `legible` and absent under
`build`; the `legible` agent still lists the coding tools; the `explain` skill is
available. Unit tests: `node harnesses/opencode/tests/test-legible.mjs`.

## buddy

`buddy.js` runs buddy's own launcher, `buddy/hooks/run.mjs <event>`, from OpenCode's plugin
callbacks, as `sdd.js` does for sdd. buddy's logic stays in Python.

| Claude Code event | OpenCode |
|---|---|
| SessionStart (startup) | `session.hook("context")`, first request of a top-level session. The text is cached and pushed on every request, because OpenCode rebuilds the system prompt each time. The newest 500 texts are kept; a session whose text was dropped gets none, and is not sent SessionStart again (buddy resets a session's signals on every SessionStart) |
| SessionStart (compact) | `session.hook("compaction")` runs it. Its text (reload block, release notice) replaces the cached text for the **next turn only**: the requests of the turn after the compaction, up to the next user message. It speaks to one turn ("Your FIRST user-facing line of this turn MUST be …"), so as a lasting banner it made the model repeat the arrival and release lines every turn. It is not pushed onto the summary request |
| UserPromptSubmit | `session.hook("context")`: the latest user message of a top-level session, once per message id |
| PreToolUse (judge block) | `execute.before`, only when `judge.env` turns on a judge **and** `BUDDY_JUDGE_BLOCK`. Exit 2 denies the call with buddy's stderr message |
| PostToolUse | `execute.after`: signals, narrative, codescout log and judge spawn. `[cs-hint]` advisories are appended to `result.content` |
| SessionEnd | none. OpenCode has no session-end hook. The next SessionStart removes stale by-ppid entries |

- **Tool names.** buddy reads Claude Code's names. The bridge maps `shell` → `Bash`,
  `edit`/`patch` → `Edit`, `write` → `Write`, `codescout_<tool>` → `mcp__codescout__<tool>`,
  and the camelCase arguments to snake_case (`ccInput`, shared with sdd).
- **Session identity.** The OpenCode session id is buddy's `session_id`, so state lives in
  `.buddy/<OpenCode session id>/`. One `opencode serve` hosts every session, so the by-ppid
  index and `.buddy/.current_session_id` name whichever session prompted last. The commands
  the model runs (`/buddy-dismiss`, `/buddy-focus`, `/buddy-remember`, the summon fallback)
  find their session through `$OPENCODE_SESSION_ID` instead: OpenCode's shell tool sets it
  to the calling session's id (measured in the 2.1.3 binary), and buddy's resolver
  (`scripts/state.py` `session_id_from_env`) takes it first when `.buddy/<it>/` exists.
  Before that, a command run in one session changed the state of the session that
  prompted last.
- **Subagents.** Child sessions get no context injection, as on Claude Code. Their tool
  calls still reach PreToolUse and PostToolUse, with the family ROOT's id as `session_id`
  and the child's own id as `agent_id`, as Claude Code sends a subagent's tool call. So a
  subagent's work is counted in `.buddy/<root id>/`; there is no `.buddy/<child id>/`.
- **Session lookups.** Whether a session is a child comes from `session.get`. A lookup that
  has not answered after 3 s counts as failed and is asked again next time
  (`lib/host.mjs` `sessionFamily`), so a stalled service call cannot hang the session's
  later requests and tool calls.
- **Commands.** `install.sh` renders `buddy/commands/*.md` as `/buddy-<name>`, fills in the
  plugin root, and drops the Claude-only `name:` key. `install` and `uninstall` are not
  installed: they set up Claude Code's statusline, and on OpenCode that is the TUI part.
- **`/buddy-status` and `/buddy-legend` do not interrupt.** A command is a prompt, and
  a prompt sent to a busy session is delivered with `delivery: "steer"`: it breaks into
  the turn in progress. These two reports need no reasoning (`disable-model-invocation`
  on Claude Code), so the TUI part registers them as TUI commands, slash and ctrl+p
  palette (group "Buddy"), the way OpenCode's own `/btw`, `/diff` and `/stats` are built.
  They run `tui/buddy/report.py`, which uses buddy's own modules (state, identity,
  `derive_mood`, `specialist_labels`) and takes the legend's tables from `legend.md`, and
  show the result as rendered markdown in a scrollable dialog (arrows or wheel, esc closes;
  §TUI parts). The model never sees them. `install.sh` therefore does not
  install them as model commands, and removes copies an earlier install rendered. They
  exist only where the TUI runs (not in `opencode run`). Verified live on 2.1.3:
  `/buddy-status` typed during a long turn opened the dialog while the turn kept running,
  the turn finished by itself, and buddy's `prompt_count` stayed at 1.
- **Summon fast path.** OpenCode sends a command's expanded template as the user message.
  The rendered `/buddy-summon` starts with the line `/buddy:summon $ARGUMENTS`, and the
  bridge hands only that first line to the hook (`hookPrompt`). Without that,
  `summon_bootstrap.parse_argument` read the whole template as the argument, declined, and
  the model did every load step by hand (measured).
- **Requires** `python3` (or `python`). PyYAML enables memory consolidation; without it,
  core SessionStart and tool hooks still run.

The spirit animal is the TUI part `tui/buddy/`. It runs buddy's own `statusline.py` with the
same JSON shape Claude Code sends (`session_id`, `cwd`), translates its ANSI colours, and
draws the rows in `sidebar.content`. It refreshes on session events, and a 3 s check starts
`statusline.py` only when what it reads has changed: the files in `.buddy/<session id>/`,
the identity file, the verdict duration marker, or the minute (mood decays over minutes).
The check also refreshes every 3 s for the first 61 s after a file changes so verdicts clear
after their display time. A run that prints nothing keeps the frame on screen because
`statusline.py` exits 0 even when it fails. OpenCode reports no context limit, so the
context-pressure mood signal does not fire.

Set the verdict display time in seconds in `buddy-bubble-ttl` in your OpenCode config
directory. The sidebar selects `$OPENCODE_CONFIG_DIR`, then `$XDG_CONFIG_HOME/opencode`,
then `~/.config/opencode`. The default is 10 seconds, and configured values are limited
to 3–60 seconds.

Verified live on 2.1.3: SessionStart created `.buddy/<session id>/`; PostToolUse counted
codescout calls; `/buddy-summon testing` spilled the payload file, tracked
`testing-snow-leopard` in `active_specialists`, and the model read the payload file
instead of running the fallback; the Lotus rendered in the sidebar. Tests:
`node harnesses/opencode/tests/test-buddy.mjs`: unit cases with a fake launcher, and cases
against the real launcher, which need Python with PyYAML. The real-launcher cases run buddy
from a plugin root the suite builds, with its own `judge.env` that turns both judges off:
`hook_dispatch.py` loads `judge.env` with the file winning over the environment for
SessionStart and PostToolUse, so a developer's own `buddy/hooks/judge.env` could otherwise
start a real LLM judge from the test.

## statusline

`tui/statusline/` is a TUI part, not a bridge: Claude Code's `statusline.sh` reads a JSON
blob that OpenCode does not produce. It reads the same facts from OpenCode's data API and
draws one row in `prompt.footer.status`, beside the host's own context figure.

| `statusline.sh` field | OpenCode |
|---|---|
| model · effort | session model id · variant (hidden when `default`) |
| agent | the session's agent |
| context % | not drawn: the host already shows it in the same row |
| rate limits | not available: no OpenCode source |
| git | branch, or worktree:branch in a linked worktree (git, every 5 s, async). A linked worktree is one whose `--git-dir` differs from its `--git-common-dir` (needs git 2.31; an older git shows the branch alone) |
| lines +/- | `git diff --shortstat HEAD` of the working tree. Claude Code counts the session's own edits instead |
| cache | write/read tokens in k |
| cost | session cost, hidden while 0 (local models) |
| duration | since the session was created |

Verified live on 2.1.3, at user level and project level:
`main │ build │ cache 0w/19kr │ 34s` beside `24.1K (12%)`. Tests: `test-tui.mjs`.

## hint-echo

Claude Code's hint-echo mod shows the user each `additionalContext` that a tool hook gives
the model. On OpenCode the bridges push that text onto `result.content` in the server, and
the TUI is a different process. So every bridge that appends an advisory (`codescout-
companion.js`, `sdd.js`, `buddy.js`) also writes it to a JSONL channel through
`lib/host.mjs → echoHint`. `tui/hint-echo/` tails the channel and shows each line as a
toast: `hook told the model after <tool>: <text>`, cut at 400 characters.

- The channel is `${XDG_STATE_HOME:-~/.local/state}/opencode-hint-echo/hints.jsonl`
  (`OPENCODE_HINT_ECHO_DIR` overrides it). It is off until the directory exists:
  `install.sh --plugins hint-echo` creates it, and so does the TUI part. The file rotates
  at 256 KiB. It is private: the directory is 0700 and the file is created 0600, because
  the lines hold file paths, shell commands and session ids from every project the service
  hosts. The TUI part also tightens a directory an older install created 0755.
- Only advisories for the session family on screen are shown. Old lines are not replayed.
- SessionStart and system-prompt text is not echoed, the same as on Claude Code.

Verified live on 2.1.3: a line appended to the channel appeared as a toast in the open
session. Tests: `test-hint-echo.mjs`.

## TUI parts

What a TUI plugin is on v2, measured with a probe plugin on 2.1.3:

- A plugin **directory** with a root `tui.js` loads as a TUI part, from
  `~/.config/opencode/plugins/<dir>/` (`OPENCODE_CONFIG_DIR` honoured) and from
  `.opencode/plugins/<dir>/`. `install.sh` links `tui/<plugin>/` as `plugins/<plugin>-tui/`.
- The module exports `{id, setup(api)}`. `setup` gets `{options, location, app, renderer,
  client, data, attention, theme, themeMode, markdown, keymap, storage, ui}`.
- `api.ui.slot({append: "<slot>", render})` draws into a slot. **`render` must return a
  host element. A bare string crashes the whole TUI** ("Orphan text error: … must have a
  `<text>` as a parent"). `lib/tui.mjs` builds every node.
- `import('@opentui/solid')` and `import('solid-js')` resolve to the host's own modules,
  so `createElement`, `insert`, `setProp` and signals work without a JSX build step. The
  parts are plain `.js`.
- One load stage resolves a static `import '../../lib/…'` against the **symlink's**
  location and logs "Cannot find module". So `tui.js` files import the shared lib
  dynamically through their real path. `test-tui.mjs` enforces this.
- `api.ui.toast.show({title, message, variant, duration})`. `api.data.session.get(id)`
  returns `{agent, model {id, providerID, variant}, cost, tokens {input, output, reasoning,
  cache {read, write}}, time {created}, location {directory}}`, and `session.usage.updated`
  fires after each step.

- **Dialogs with long content** (`lib/tui.mjs → markdownDialog`, used by `/buddy-status` and
  `/buddy-legend`): `ui.dialog.alert` shows raw text with no scrolling, and a long legend ran
  off the bottom of the screen. The dialog is instead a `<scrollbox>` capped at the terminal
  height minus 16 rows, holding a `<markdown conceal internalBlockMode="top-level">` with grid
  tables, the way the host's own `/btw` answer dialog is built. Three things were measured
  the hard way: `SyntaxStyle.fromStyles(styles, renderer.nativeScene)` needs that owner
  argument, or it throws and the markdown keeps its raw `##` and backticks; a keymap layer
  created inside a dialog never receives keys, but a **focused** scrollbox scrolls itself
  with the arrow keys; the style is destroyed when the dialog closes.
- **One-row text**: `wrapMode: "none"` + `truncate: true`. Without it the statusline wrapped
  its last segment onto a second row when the sidebar narrowed the footer.

TUI parts load in the terminal UI process, so restarting the TUI reloads them. The server
part (`buddy.js`) loads in the background service; see §Install about restarting it.
## Install

```bash
cd /path/to/claude-plugins
./harnesses/opencode/install.sh                       # the default set, user level (~/.config/opencode/)
./harnesses/opencode/install.sh --plugins buddy,statusline,hint-echo   # add opt-in plugins (comma-separated)
./harnesses/opencode/install.sh --plugins all         # every plugin
./harnesses/opencode/install.sh --project             # into ./.opencode/ instead
./harnesses/opencode/install.sh --check               # verify the default set, change nothing (flags dangling links)
./harnesses/opencode/install.sh --check --plugins all # verify every plugin
```

The default set is `codescout-companion`, `sdd`, `legible` and `session-bridge`. `buddy`,
`statusline` and `hint-echo` are opt-in: `buddy` runs node and Python on every tool call
(up to 5 s) and on each session's first request (up to 15 s), in every session the service
hosts. A re-run of a bare `install.sh` after a pull therefore does not add them, and a bare
`--check` keeps passing on a default install.

Per plugin it links `<plugin>.js` into `plugins/`, the TUI part's directory as
`plugins/<plugin>-tui/`, each skill into `skills/` and each command into `commands/`
(sdd's and buddy's commands are rendered copies: re-run after editing them). For
`hint-echo` it also creates the advisory channel directory (§hint-echo). `buddy` needs
`python3` (or `python`); the installer warns when Python is missing or cannot import
`yaml`. PyYAML is needed for memory consolidation; core hooks still work without it. Skills go to OpenCode's own `skills/` dir, not `~/.claude/skills`:
OpenCode reads both, but Claude Code also reads `~/.claude/skills` and already loads these
skills from the plugin, so linking them there would load each one twice in Claude Code.

The installer deliberately does not touch
`opencode.json` — that file holds provider API keys on real machines, and it prints the
one block you need to add yourself:

```jsonc
"mcp": {
  "servers": {
    "codescout": { "type": "local", "command": ["codescout", "start", "--project", "."], "cwd": "." }
  }
}
```

Then restart OpenCode. Verify with `--check`.

**Restarting the TUI is not enough if the background service is running.** `opencode`
attaches to a long-lived `opencode serve --service` process, and that process keeps the
plugin module it loaded first. It also watches the *symlink*, so an edit to the file the
symlink points to does not reload it. After installing or editing the plugin, stop the
service (`pgrep -af 'opencode.*serve --service'`, then `kill <pid>`) and relaunch. Each
server run logs under its own `run=<id>`, so in
`~/.local/share/opencode/log/opencode.log` a `failed to load plugin` from an old `run=`
means the service was never restarted. `opencode run --standalone` uses a private server,
so it always loads the current file. That is what to use for testing.

**If you already have a working codescout MCP entry, you do not need to change it** — but
read §Detection first: *where* that entry lives (project vs user) changes what the guard
does in unrelated repos.

Do **not** register the plugin through the `plugins: [...]` config array — v2 requires a
configured local plugin to be a *directory* (`…/index.ts`). The symlinked file in
`plugins/` is discovered directly, which is what `install.sh` sets up.

## Layout

Same shape as `harnesses/pi/`:

```
harnesses/opencode/
  plugins/<plugin>.js          server part, one per repo plugin that has hooks (install.sh links these)
  tui/<plugin>/tui.js          TUI part (buddy, statusline, hint-echo); installed as plugins/<plugin>-tui/
  lib/host.mjs                 shared host plumbing: hook runner, process runner, runtime, project dir,
                               ccInput/lastUserMessage, the hint-echo channel writer
  lib/tui.mjs                  shared TUI plumbing: host-element builders, ANSI translation, session lookup
  commands/                    OpenCode-only command files
  tests/test-<plugin>.mjs      one suite per plugin
  tests/test-opencode-adapter.sh   runs every suite + a sandboxed install (run-all.sh runs it)
  install.sh
```

## How it works

```
opencode tool call → one event object {tool, sessionID, agent, messageID, id, input}
   │  ctx.tool.hook("execute.before", fn)      ← registered by setup(ctx), not returned
   ▼
harnesses/opencode/plugins/codescout-companion.js
   │  translate to Claude Code's stdin JSON dialect, spawn, parse stdout
   ▼
codescout-companion/hooks/pre-tool-guard.mjs   ← the same guard Claude Code runs
   │  permissionDecision:"deny" + reason
   ▼
throw new Error(reason)   ← v2 catches it (Effect.try) and turns it into a failed tool
                             call whose message reaches the model. It is the only lever.
```

Two translation layers keep the guard host-agnostic:

1. **Tool names.** `lib.mjs::normalizedToolName` maps OpenCode's bare lower-case ids
   (`read`, `grep`, `glob`, `edit`, `write`). OpenCode **v2 renamed three built-ins**:
   `bash`→`shell`, `apply_patch`→`patch`, `task`→`subagent`. Both spellings of the first
   two map, because matching only `bash` silently no-ops on a v2 host. `task`/`subagent`
   is **not** mapped: the guard has no branch for subagent dispatch, so it has nothing to
   map to.
2. **Denial semantics.** Claude Code wants JSON; OpenCode wants a thrown error. The bridge
   also re-hosts the reason string: the Claude version tells you to run `/mcp` or type
   `! <command>`, neither verified on OpenCode, so it is replaced with advice that is true
   here (`mcp.servers.codescout` in `opencode.json`).

## Detection, and why the Claude-side one is not enough

`detect.mjs` looks for `.mcp.json`, `~/.claude.json` and `~/.claude/settings.json`.
OpenCode registers MCP servers in `opencode.json` instead, so on an OpenCode-only machine
`detect.mjs` reports "no codescout" and every hook exits 0 — the guard would be inert and
nothing would say so.

The bridge therefore distinguishes **three** signals and tells the guard about the strong
ones via `CS_COMPANION_HOST_ARMED=1`:

| signal | proves | effect |
|---|---|---|
| `codescout` in **this project's** `opencode.json` | codescout serves *this* cwd | queries the guard **and forces it** |
| a `codescout_*` tool answered in this session | codescout serves *this* cwd (strongest) | queries the guard **and forces it** |
| `codescout` in the **user-level** `opencode.json` only | the server is registered *somewhere* | queries the guard, **does not force it** — `detect.mjs(cwd)` decides |

The last row is not a hedge, it is a bug fix found by the test suite.
`CS_COMPANION_HOST_ARMED` is a blanket override inside `detectFor()` — it forces presence
for *whatever* cwd is passed — so honouring a user-level entry with it would let one global
`opencode.json` block native reads in every unrelated checkout on the machine. Codescout is
a **per-project** server, so registration is not presence-for-here. Asserted in both
directions: `an opencode-only host with PROJECT config still blocks` and `a USER-level
registration does NOT lock an unrelated project` (the latter goes red under the mutant that
forces on user-level — mutation-checked).

Forcing is scoped per call, never globally, so an unrelated project's bridge is not dragged
along by another project's arming.

**Your Claude Code config takes part in this.** The user-level row hands the decision to
`detect.mjs(cwd)`, and `detect.mjs` reads `~/.claude.json`. If codescout is registered
there at user level (the normal Claude Code setup), `detect.mjs` reports codescout present
for **every** directory, so the guard blocks native reads everywhere under OpenCode too.
Observed live: a plain temp dir with no `.codescout/` was blocked. That is correct there,
since codescout did serve that directory (`codescout_tree`/`read_file` answered). The
"does NOT lock an unrelated project" guarantee only holds on a machine without a
user-level Claude registration.

## Verified vs asserted

**Verified from files on disk (v2, 2.1.3)** — read out of
`~/.local/share/mise/installs/opencode/2.1.3/node_modules/@opencode/cli/bin/opencode.exe`:
the loader's accepted default-export shapes (the `cj` union quoted above), the compat shim
`pZ` that turns `{id, setup}` into `{id, effect}` and the `setup(ctx)` context it builds,
the `execute.before` trigger and its exact field list, and the fact that plugin callbacks
are wrapped in `Effect.try{catch}` so a throw becomes a failed call. Cross-checked against
OpenCode's own v1→v2 migration table and server-plugin reference.

**Verified by execution** — `node harnesses/opencode/tests/test-codescout-companion.mjs`, 26
cases: loader-union conformance, the four registered channel names, teardown-is-a-function,
registration failure still loads the plugin (fail-open, reported on stderr), name
normalisation incl. the v2 renames, MCP recognition across four plausible prefix forms plus
lookalike negatives, reason re-hosting (incl. keeping the breaker's `[!]` warning), typed
system-part injection, compaction re-injection, deny on a source read, deny on a
plain-text read, image exemption (extension-based — `isBinaryImage` is
`/\.(png|jpg|jpeg|gif|webp|bmp|ico|pdf)$/i`), unarmed session never blocked,
project-config arming, user-config **non**-arming, self-call never self-blocks, malformed
events ignored, `resolveDir` ignoring non-string ctx keys, `resolveRuntime` never picking
the host binary, stand-down advice delivered on the v2 `result.content` shape, only a
codescout call clearing the breaker unless it failed on the connection, only the guarded native tools reaching the
guard, the `block_reads: false` opt-out surviving host arming, spawn failures reported on
stderr, and `CLAUDE_CONFIG_DIR` reaching the hooks. The user-config case and the last five
are mutation-checked. The suite runs in a throwaway `TMPDIR`/`XDG_STATE_HOME`, so it leaves
no markers in `/tmp` and never touches the live codescout server slot.

**Verified live (OpenCode 2.1.3, 2026-11-09)** — real `opencode run --standalone` sessions,
tool calls read from `--format json` events:

| claim | observed |
|---|---|
| plugin loads and registers all four channels | `loading plugin`, no `failed to load` / `could not register` |
| `execute.before` payload is `{tool, sessionID, agent, messageID, id, input}` | matches the host's `trigger(...)` call and the guard got the right path |
| a throw surfaces as a readable tool error | `state.status: "error"` with the full redirect text, and the model acted on it |
| native `read`/`grep`/`glob`/`shell`/`edit`/`write` on source are denied | all six blocked, and the model switched to `codescout_*` |
| markdown is redirected to `read_markdown` | blocked, then `codescout_read_markdown` completed |
| image reads are exempt | `read` on a `.png` completed |
| MCP tools are exposed as `codescout_<tool>` | `codescout_read_file`, `codescout_tree`, … called directly |
| routing block injected via `session.hook("context")` | the model quoted the bridge-only `## Project system prompt` section |
| proof of life clears the breaker | breaker file `1\tread_file` after a block, gone after `codescout_read_file` answered |
| circuit breaker stands down at strike 4 | with codescout unreachable, `read` completed on the 4th counted strike and the model quoted the stand-down notice |
| compaction hook does not break compaction | `POST /api/session/:id/compact` → `status: "completed"`, no plugin errors |
| `ctx.location.directory` is the project dir | read from the `pZ` shim and the host's own plugins; the guard reasoned about the right project |

**Bugs that only a live session exposed.** All four passed the unit suite; each has a
regression test now:

1. `ctx.worktree` is an **API group** (an object), and `resolveDir` returned it as a path:
   `setup()` died with `ERR_INVALID_ARG_TYPE: "paths[0]" … got object`.
2. Inside OpenCode, `process.execPath` is the **opencode binary**. Hooks were spawned as
   `opencode pre-tool-guard.mjs`, which died with `ENOTDIR` and printed nothing. So every
   guard call failed **open**, and the plugin loaded clean but blocked nothing.
   `resolveRuntime()` now uses `node` unless `execPath` really is node/bun
   (override: `CS_COMPANION_NODE`).
3. Advisories were appended to `result.output`, which the model never reads. A probe plugin
   showed `content` is what the model reads, mutated in place.
4. `rehostReason` cut everything after the Claude footer, including the breaker's
   `[!] 3 redirects in a row` warning that comes after it.

**Fixed after code review (2026-11-09).** Each has a regression test:

- Host arming forced `BLOCK_READS`, which overrode a project's `block_reads: false`
  opt-out. It now forces presence only.
- A codescout call that failed on the **connection** counted as proof of life, so a server
  that died mid-session reset the breaker on every failed redirect and the guard never
  stood down. Now a connection failure (`Connection closed`, `process exited`,
  `ECONNREFUSED`, …) does not count, while a completed call or an error the server itself
  returned still does: that is the breaker's documented rule ("an error payload still
  counts — what is measured is whether the tool surface is REACHABLE").
- A hook that could not start (e.g. no `node` on the service's PATH) failed open with no
  trace. Spawn failures, crashes, timeouts and non-JSON output are now reported once each
  on stderr, which ends up in `opencode.log`.
- Every tool call in an armed session spawned the guard **synchronously**, freezing the
  whole `opencode serve` process for every session. Hooks now run asynchronously, and only
  the guarded native tools (`read`, `grep`, `glob`, `shell`/`bash`, `edit`/`patch`,
  `write`) reach the guard, the same filter Claude Code's matcher applies.
- `CLAUDE_CONFIG_DIR` was stripped before running the hooks, so a multi-profile machine
  read the default profile. It is passed through now (repo rule
  `${CLAUDE_CONFIG_DIR:-$HOME/.claude}`).

**Known, not yet fixed** (from the same review): `opencode.jsonc` and commented configs are
not recognised as project arming; the stand-down note still mentions `/mcp`; the project
prompt is injected on every request even though codescout's server instructions already
carry it; `pending`/`armedSessions` are shared by every project in one service process;
`install.sh` treats unknown flags as an install and `--check` reports a dangling symlink as
present; the lower-case tool names live in the shared `normalizedToolName` rather than in
the bridge.

**buddy, statusline, hint-echo (2026-11-12).** Verified live and by tests as listed in their
own sections. The suites `test-buddy.mjs`, `test-tui.mjs` and `test-hint-echo.mjs` were
mutation-checked: 18 deliberate breaks across the bridge, the TUI parts, the channel and
the installer, each one failed its suite except one (removing `echoHint`'s directory
check, which is equivalent: the append fails without the directory anyway). NOT verified
live for these parts: buddy's judge block (exit 2, unit-tested only: it needs judge
verdicts), buddy's compaction notice, a `[cs-hint]` produced by a model's own shell call
(the real-launcher test produces one; live, the codescout guard denied the shell call
first), and how the sidebar behaves on a terminal too narrow to show it.

**NOT verified:**

- Whether the routing block injected at compaction changes the summary. The hook runs and
  compaction completes; its effect on the summary text is not observable from outside.
- `permission` behaviour for `codescout_*`, and skill discovery.
- Copilot CLI is the other documented host of `pre-tool-guard.mjs`. If its payload carries
  `tool_name: "bash"`/`"edit"`, the new lower-case rows in `normalizedToolName` would start
  guarding calls that used to fall through unmatched. Its payload shape is not verified.

Version skew is real and unresolved: the binary is 2.1.3 while `~/.config/opencode` pins
`@opencode-ai/plugin@1.18.25` — the **v1** types. That is *why* a v1-shaped plugin looked
writable on this machine at all, and why nothing in this adapter imports from
`@opencode/plugin`.

**Fixes from the second review (2026-11-13).** Each one mutation-checked: the fix was broken
on purpose in a scratch copy, and its test failed.

- buddy's SessionStart(compact) text stayed the session's banner, so its one-turn
  instructions were pushed on every later request. It now covers the next turn only (§buddy).
  Breaks checked: keep it as the banner, push it onto the summary request, run startup after
  a first-seen compaction. (Dropping the `delete` that ends the turn is an equivalent mutant:
  a later message id never matches the stored turn again, so the delete only frees memory.)
- `sessionFamily` cached a lookup that never settled, and every later hook for that session
  waited on it. A lookup now times out after 3 s and is not cached. Breaks checked: a timer
  that never fires (the case hangs, the suite exits non-zero), a timeout kept in the cache.
- The real-launcher cases of `test-buddy.mjs` set the judge switches in the environment,
  which `judge.env` overrides for SessionStart and PostToolUse. They now run from a plugin
  root with the suite's own `judge.env`; a canary key in it proves that file is the one read.
  Break checked: the real launcher instead of that root.
- A bare `install.sh` installed seven plugins instead of four, and a bare `--check` failed on
  an existing 4-plugin install. buddy, statusline and hint-echo are opt-in now
  (`--plugins …` or `--plugins all`), and the installer warns when buddy's Python has no
  PyYAML. Breaks checked: default back to all seven, no `all` shorthand, no PyYAML check.

**Follow-ups from the second review (2026-11-13).** The low-severity findings of the same
review, each with a test that a deliberate break in a scratch copy makes fail (23 breaks,
23 failures):

- `ansiToParts` printed the parameters of private and intermediate CSI sequences
  (`ESC[?25l` became `?25l`) and turned `38;5;300` into the colour `#2b02b02b0`. It parses
  the full CSI grammar now and ignores 256-colour codes above 255. Breaks: the old regex, no
  range check.
- The buddy sidebar went blank when `statusline.py` failed, because it exits 0 with no
  output. An empty answer keeps the frame. Break: draw the empty answer.
- The sidebar started Python every 3 s. It now starts it only when its inputs change (see
  §buddy). Breaks: render on every tick; leave out the session files, the identity file, the
  minute, or the 3 s steps for a fresh file.
- The statusline flagged a main checkout under a directory named `worktrees` as a linked
  worktree. It compares `--git-dir` with `--git-common-dir` now. Breaks: the old regex,
  never linked.
- `/buddy-legend` read `state.json` raw while `/buddy-status` used `load_state`, so they
  disagreed about a file from another `STATE_VERSION`. Both use `load_state`. Break: raw
  `json.loads`.
- The hint-echo channel was readable by other local users. Directory 0700, file 0600, and an
  existing 0755 directory is tightened. Breaks: no chmod, no file mode, a new directory left
  at the umask default, no `chmod 700` in `install.sh`.
- `runHook` (codescout-companion, sdd) had its own spawn and timeout code that killed only
  the direct child, so a timed-out hook's children kept running. It is built on
  `runProcess` now and ends the whole process tree. Break: the old copy.
- buddy's SessionStart texts were kept for every session for the life of the service. The
  newest 500 are kept (§buddy). Breaks: no eviction, a second SessionStart for an evicted
  session, no move to the newest end on use.
- The commands the model runs acted on whichever session prompted last. They resolve
  through `$OPENCODE_SESSION_ID` now (§buddy); this changes buddy's own `scripts/state.py`,
  `scripts/track_specialist.py` and `commands/focus.md`, and does nothing on Claude Code or
  Codex, which do not set the variable. Breaks: no environment step, no state-directory
  check, no single-path-component check, `track_specialist.py` reading the pointer first.
- The 2026-11-12 suites recorded 18 breaks for about 64 test cases. Every one of the 63
  cases that commit added to `test-buddy.mjs`, `test-tui.mjs`, `test-hint-echo.mjs`,
  `test-sdd.mjs` and `test-codescout-companion.mjs` now has its own break (72 in all, each
  one failing the case it targets, not only some other case). Three cases were weak and are
  stronger now: the real-launcher first-context case also checks that SessionStart itself
  ran under the session id (UserPromptSubmit alone creates `state.json` too); the exit-2
  case checks that a crash (exit 1) or a timeout does not block a tool call; the background
  colour case uses indexes that a foreground code would misread.

## Tests

```bash
node harnesses/opencode/tests/test-<plugin>.mjs           # one bridge, direct
bash harnesses/opencode/tests/test-opencode-adapter.sh       # every bridge + a sandboxed install, as run-all.sh runs it
```
