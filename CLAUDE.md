# Claude Plugins Marketplace

Claude Code plugin marketplace. Primary active plugin: `codescout-companion`.

## IRON LAW — build for the agent

Agents are the main users of every surface this repository ships: MCP tool schemas and descriptions, hook text, deny messages, skill text and scripts. When you design, change or review one, these outrank completeness and cleverness:

1. **Simplicity.** One model and one method per job. Replace an old way; never add a second.
2. **Natural for an agent.** The right call is the one an agent would guess.
3. **Known patterns.** Prefer what git, the shell, markdown and common CLIs already teach over an invention of ours.
4. **Token economy.** Every byte an agent reads costs: tool descriptions, hook payloads, deny text, skills. Claude Code cuts a hook payload of about 10 KB or more to a 2 KB preview (§ codescout-companion, SubagentStart).
5. **Few turns.** One call that answers beats a call and a follow-up. A refusal names the fix.
6. **Lenient.** Do what the agent meant, and say in one line what you understood. Refuse only what you cannot read or undo. Teach a limit up front, in the schema and the description, and keep the refusal as a net: `post_notice` advises 120 and 4000 characters, accepts a fifth more, and refuses beyond that with the count to cut.

A design that adds a surface, a mode, a format or a skill names which of these it costs, and why the cost is worth it.

**File a friction at once.** A retry, a workaround or a refusal whose hint did not name the fix: file it in the same turn (§ File on notice). Not your own slips.

Agent-facing text (hook output, deny messages, skill and tool descriptions) states the current situation only, with no history ("was removed", "formerly"). History belongs in commit messages, trackers and issues.

## What belongs in this file

A line earns residency here only if a session that never opens another doc would act wrongly without it. Put new measurements in a memory topic and incident history in `docs/` or a tracker, and leave a one-line pointer under the same heading (the `Where things live` table), because scripts and other docs cite this file's sections by name.

## Structure

```
.claude-plugin/marketplace.json  -- Claude Code catalog (NO version fields here)
.agents/plugins/marketplace.json -- Codex catalog (NO version fields here)
sdd/                             -- SDD plugin (stable)
  .claude-plugin/plugin.json     -- version source of truth
  hooks/, commands/, skills/     -- plugin content
codescout-companion/               -- companion plugin for codescout MCP server
  .claude-plugin/plugin.json     -- version source of truth
  hooks/                         -- register.ts (Claude Code mod: tool hooks + redirect), core/ (pure cores, no node: import), codex-hooks.json (Codex), hooks.json (Claude Code: modules + other events)
  docs/plans/                    -- design and implementation docs
tests/fixtures/cs-hint-codex/       -- retired Codex hook bundle used by the sync tests
hint-echo/                         -- Claude Code mod: shows hook additionalContext to the user
scripts/check-versions.sh       -- version consistency validator
```

## Where things live

Read a memory topic with `memory(action="read", topic=…)`.

| Need | Read |
|---|---|
| Local release profiles and workstation notes | `.env` and `CLAUDE.local.md` |
| Which copy of a plugin Claude Code and Codex read; the measurements behind the table | `plugin-load-channels` |
| How Claude Code versions and auto-updates a git-hosted plugin (version rules, `autoUpdate`, release channels) | `plugin-versioning-updates` |
| The SessionStart or SubagentStart payload: what it holds and why it is capped | `agent-dispatch-hooks` |
| Write, resume or archive a passover | `session-passover` |
| Writing a skill whose mechanics differ by harness or OS | `conventions` |
| Where to put an instruction an agent must act on, and how to word it (before the step it changes: system prompt, `CLAUDE.md` or a start hook; not advice in tool output or after a call) | `where-agents-listen` |
| A release incident, or how the pre-push parity guard works | `development-commands` |
| Open leftovers, decisions and questions of this repository | `codescout box` (the root view; ledgers `runtime` and `runtime-residuals`) |

## Config Dir Resolution

CC sets `CLAUDE_CONFIG_DIR` per profile. Plugin code must resolve config paths via `${CLAUDE_CONFIG_DIR:-$HOME/.claude}` — never bare `$HOME/.claude`.

- Unset → single-profile user, falls back to `~/.claude` (correct).
- Set → use the configured profile directory.

Same shape works for both. Hardcoding `$HOME/.claude` writes to the wrong profile for multi-profile users; the fallback pattern costs nothing.

For `.claude.json` (the file): single-profile users have it at `~/.claude.json`; multi-profile users have it inside the profile dir as `<profile>/.claude.json`. When code needs to read it, try `${CLAUDE_CONFIG_DIR:-$HOME/.claude}/.claude.json` first, fall back to `$HOME/.claude.json`. See `codescout-companion/scripts/detect.py` for the canonical implementation.

## Active Development Focus

**When "the plugin" is mentioned without qualification, it refers to `codescout-companion`.**

- `codescout-companion` — **actively developed**, primary focus of all plugin work
- `sdd` — **stable**, no active development expected

## codescout-companion

**Companion plugin for the codescout MCP server.**

Intentionally tightly coupled to codescout — calls its CLI
binary, and references its internal schema (project.toml, the root view of `codescout box --json`).
Update this plugin whenever codescout adds features that affect exploration workflows.

**What it does:**
- **SessionStart** (main agent): injects **pointers**, not content: memory-topic names (`CS_MEMORY_NAMES`) and a read-nudge. Design: `docs/superpowers/specs/2026-05-19-injection-budget-design.md`. Detail: memory `agent-dispatch-hooks`.
- **SubagentStart** (`subagent-guidance.mjs`): sends a **pointer** of about 3.4 KB: load the codescout tools with one `ToolSearch` call, enter the project, pick the tool by intent, read `.codescout/system-prompt.md` by path. Subagents do not receive codescout's `server_instructions` (`claude-code#29655`), so this hook is the only channel before their first tool call. **The payload size must not depend on any user file**: Claude Code cuts a hook payload of about 10 KB or more to a 2 KB preview, and `tests/test-subagent-guidance.sh` pins the cap (5000 B). Detail and measurement: memory `agent-dispatch-hooks`.
- Tool hooks: in Claude Code the mod `hooks/register.ts` runs them (the redirect answers a native call from codescout; the guards deny the rest), over pure cores in `hooks/core/` that must not import `node:`; Codex runs the command hooks of `hooks/codex-hooks.json`. PreToolUse routes native Read/Grep/Glob/Bash/Edit to Codescout where the guard applies. On Linux, a Codex Bash hook payload without per-call `sandbox_permissions` goes straight to Codex for execution and any native approval.
- Auto-reindexing: checks index staleness at session start, triggers `codescout index` in background
- **Export feedback** (skill `export-feedback`): writes every box as one redacted Markdown file that a colleague sends to the maintainers. It reads boxes through the codescout CLI, never through folder paths or SQL, so it covers any box. Privacy (default on; the file `codescout-companion-privacy-off` in the profile directory = raw) changes the export only, never recording. Redaction is a blacklist: a new leak class needs a regex and a case in `export-feedback.test.sh`. Design: `docs/superpowers/specs/2026-11-24-export-feedback-design.md`.

**Dependencies:** `node`, `git`, codescout binary on PATH or in MCP config


## buddy

**Himalayan-aesthetic companion plugin.**

Lives at `buddy/` in this repo. Provides mood-reactive statusline, 12 specialist personas (bodhisattvas), synchronous `[cs-hint]` advisories for codescout tool use, and a structured memory system shared across Claude Code instances.

**What it does:**
- SessionStart: mood reset, PPID index, memory consolidation nudges; on **compact** releases summoned specialists with a re-summon notice (reconnaissance kept). Specialists are **not** auto-reloaded on resume — they're already in the restored transcript.
- PostToolUse: signal tracking, plan-focus detection, CS heuristics (sync)
- Statusline: mood-reactive ASCII spirit animal with specialist eye expressions

**Dependencies:** `jq`, `python3` (3.13+), `PyYAML` (`consolidate.py` imports it at module level;
`hook_entry.run_session_start` guards that import, so a missing `yaml` costs the consolidation nudges
only, and silently).

The CI workflow installs PyYAML explicitly in each job; the incident is in memory `gotchas` (buddy CI entry).

On Codex, approve Buddy's `PostToolUse` hook for `[cs-hint]`. The separate `cs-hint-codex` package was removed from the marketplace and release targets. Its frozen source serves as a fixture for the Codex release tests.

## Version Management

The release scripts read profile rosters from the Git-ignored `.env` at the checkout root.
Set `CLAUDE_PROFILES` and `CODEX_PROFILES` as JSON arrays of absolute or `~`-relative directory
paths. For example:

```dotenv
CLAUDE_PROFILES=["~/.claude","~/profiles/alternate"]
CODEX_PROFILES=["~/.codex"]
```

An environment variable with the same name overrides the file. With no roster for a harness,
the scripts use its active config directory (`CLAUDE_CONFIG_DIR` or `CODEX_HOME`), then its
standard home directory.

**Single source of truth**: each plugin's `.claude-plugin/plugin.json` is the canonical version. **marketplace.json must NOT contain version fields**: Claude Code reads the version from plugin.json at install time, and a copy drifts.

### When bumping a plugin version

**One command runs the whole dance:**

```bash
./scripts/release.sh <plugin> [patch|minor|major|X.Y.Z]   # default: patch
#   ./scripts/release.sh buddy patch                 → bumps 0.7.21 → 0.7.22
#   ./scripts/release.sh codescout-companion 1.12.0  → explicit version
```

Each step is gated and aborts on the first failure. **The `release.sh` header is the authoritative step-by-step**, with the toggles (`NO_PUSH=1` dry-runs a release, `SKIP_TESTS=1`) and the sanity loop: read and edit it there, not here.

**Reload the plugin or cold-restart the Claude Code instances using it.** Claude Code
resolves hook commands and `installPath` at launch. Use `/reload-plugins` or fully quit and
relaunch. The SessionStart payload reports `source=startup` for a cold start.

**Never bump a version inline in a feature commit — use `release.sh`.** `check-versions.sh` never reads an install record, and `release.sh` runs `check-profile-parity.sh` before pushing, so a hand bump can strand a profile with every gate green. `scripts/pre-push-guard.sh` blocks a pushed version change while parity fails; install it once per clone with `./scripts/install-hooks.sh`. The incident and the guard detail are in memory `development-commands`.

## Development

**First thing in a fresh clone — install the local git hooks:**

```bash
./scripts/install-hooks.sh
```

Git hooks live in `.git/hooks/` and are never cloned or synced, so this is opt-in per
clone. It installs a `pre-commit` shim (the OSS boundary check) and a `pre-push` shim carrying three
guards (`scripts/pre-push-guard.sh` header; the third refuses plugin content pushed without a version
bump). Two of them: force-push protection on `main`,
and version-bump parity (a bump that skipped `release.sh` cannot reach `main` while the
profiles disagree about it). `./tests/run-all.sh` prints a notice when they are
missing — a guard that is not installed is otherwise indistinguishable from a guard
finding nothing wrong.

- The companion's hooks are Node (`node:sqlite` for SQLite, no `jq`); buddy's status line script uses `jq`
- Hook scripts use `${CLAUDE_PLUGIN_ROOT}` to reference files within the plugin install directory
- Test hooks locally in a throwaway project, with the state directories redirected. A hand run with a `session_id` from inside a live session stamps that session's codescout server with the id you gave, and every later `codescout box scratch` call of the session then writes into a box that does not exist.

  ```bash
  T=$(mktemp -d); mkdir -p "$T/proj/.codescout"; echo '[project]' > "$T/proj/.codescout/project.toml"
  echo '{"cwd":"'"$T"'/proj","session_id":"hand-test","source":"startup"}' \
    | XDG_STATE_HOME="$T/state" CODESCOUT_RESIDENT_ROOT="$T/resident" node codescout-companion/hooks/session-start.mjs
  ```

## Testing

Run before any version bump:

```bash
./tests/run-all.sh
cd buddy && pytest
```

`run-all.sh` leaves out an optional tier of slow suites and prints each one it skipped, with the change that calls for it. When your change matches a printed reason, run that suite (`bash <path>`) before you call the work done. `CS_TEST_ALL=1` runs everything; `release.sh` and CI set it.

**Write tests when you find issues.** If a design review, code review, or debugging session
reveals a bug or edge case — write a test for it before or alongside the fix. Don't rely on
manual verification for behavior that can be captured as an automated test.

**Test isolation: always clean up mutated state.** Each test that writes config, files, or
env vars must remove them before the next test runs — otherwise subsequent tests run in a
corrupted environment and produce false results. The pattern is: write config → test →
remove config. If test N establishes this pattern, make sure test N+1 doesn't silently
inherit leftover state.

## File on notice

File at once what you notice and will not fix in this session. A note in your reply is lost when the session ends.

- **A bug** goes in the bugs box. Search first: `codescout box bugs find "<words>"`. Then `codescout box bugs add --title "…" --severity <low|medium|high>`. The box readme holds the entry rules.
- **A friction** (a hook, deny message, skill or mod that costs an agent calls, work or trust) goes in this session's scratch box: `codescout box scratch add --kind friction --title "…" --text body -` (promoted to `quality/frictions` by the next `codescout box` in the main checkout).
- **A migration lesson** (moving a tracker or a query to a box cost you a step, a citation or a surprise, or a move worked and is worth repeating) goes in the one migration box, `context-migration`, which lives in the codescout checkout, not in this repository. From the Codescout checkout, run `codescout box context-migration add --kind friction|win|residual|lesson|script|decision --title "…"`, and list first with `codescout box context-migration list`. Commit only your own paths there. Filing it is part of the move, not a later chore.
- Not here: a typo (the commit message is enough), a feature idea, a dislike.

## Decision Conflicts — an Opus subagent proposes

A bug or friction fix, or any change that needs a decision, first searches the decisions recorded for its area: `codescout box find "<words>"` here, and `codescout box knowledge/adr find "<words>"` in the codescout checkout for the ADRs this repository follows (the IRON LAW above restates some of them). When the change conflicts with one of them or with a rule of this file, do not pick a side inline: dispatch a subagent with `model: "opus"`, give it the conflict, the decision keys and the evidence, and take back a proposal: keep the decision and change the fix, amend it, or supersede it. Show the proposal to the user before you change the decision or land the fix.

## Git Workflow

Commit your own finished work at once; do not ask. Several sessions share this checkout, so staged or uncommitted work is swept into a peer's commit: `git add` explicit paths, never `-A`. A path does not guard against a peer's edit of the same file, so run `git diff <path>` before you commit a file that a peer may touch, and use `git add -p` when it holds hunks you did not write. Push only when asked. `release.sh` pushes at its last step, so run it with `NO_PUSH=1` unless the operator asked for the push.

Write trackers, issues, memories, prompts and every other text of this repository in English, whatever language the conversation uses.

## Skill layout — core in `SKILL.md`, harness specifics in `references/`

A skill whose mechanics differ by harness or operating system keeps the shared rules in `SKILL.md` and each measured pair in `references/<harness>-<os>.md`. Add a pair file only after you measure that pair. Detail: memory `conventions`.

## A skill that makes a box also migrates its old tracker

A skill that makes a box from a bundled template (`codescout box new <skill dir>/<name>-box …`) owns the move of the flat tracker that the box replaces. Its `references/` holds a migration part, and `SKILL.md` points to it in one line: read it only when the old tracker file exists in the repository (`docs/trackers/<name>.md`). A skill with no old tracker needs no part.

The part holds:

- the order: make the box from the template, run `codescout trackers apply`, then `check`, then commit by exact names (skill `codescout-companion:migrating-trackers`);
- the mapping draft for that tracker, with the one decision it cannot settle alone;
- the line `/.codescout/derived.db*` in the `.gitignore` of a repository that has not opted in, committed before `box new`.

When the box has no kind for the old records, the part holds no mapping and no `apply`: it files each open record that is still true with its owner, then archives the file whole.

The skill's `description` names the old tracker file (`or when docs/trackers/<name>.md exists`). The description is the only text of a skill that is in the agent's context before it loads the skill, so it is what loads the skill when the file turns up. The skill `codescout-companion:migrating-trackers` tells the agent to load the owning skill before it touches such a tracker, and it does not run the move itself.

Test the part once on an old repository, in a worktree, before the release that ships the skill. A skill that still writes the old tracker by path blocks its migration, so change the skill first.

## Session Passover

Hand a live work thread to a fresh session. Manual and selective: write one only when a session is worth resuming. The author, resume and consume steps are in memory `session-passover`; the skeleton is `docs/templates/passover-template.md`.

**Discover (incoming session):** run, early in the session —

    codescout call doc '{"action":"find","kind":"tracker",
        "filter":{"and":[{"tags":{"contains":"passover"}},{"status":{"eq":"active"}}]}}'

**`contains`, not `in` — `in` on a tag array silently matches nothing.** A zero result needs a positive control before you trust it (memory `session-passover`).

## Plugin Install Path (directory-source gotcha)

A directory-source marketplace loads in place: Claude Code reads hooks and skills from the repo working tree. The docs say the same for commands and agents; not measured (memory `plugin-load-channels`).

| what | read from | a committed or unsaved edit reaches |
|---|---|---|
| hooks and mods | repo working tree | the next hook call or reload |
| skills | repo working tree | a session that starts afterwards |
| anything, in Codex or from a git-source install | versioned copy | nobody until a release |

`installPath` in `<profile>/plugins/installed_plugins.json` is still the profile's own cache dir: `install`, `update` and `release.sh` write it, the `code-status` mod reads buddy from there, and `check-profile-parity.sh` demands it. Repair a record with `./scripts/bump-cache.sh <plugin> <version>` and `./scripts/repoint-install-records.sh <plugin> <version>`, never by hand.

## Installing

The install commands are in `README.md`. The marketplace key is `sdd-misc-plugins`; `@claude-plugins` fails with "not found in marketplace" (verified 2026-11-09 on a clean profile).

For project-level setup, add to `.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "sdd-misc-plugins": {
      "source": { "source": "github", "repo": "mareurs/claude-plugins" }
    }
  },
  "enabledPlugins": {
    "codescout-companion@sdd-misc-plugins": true
  }
}
```
