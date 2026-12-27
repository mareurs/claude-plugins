# Claude Plugins Marketplace

Plugin marketplace for Claude Code and Codex. "The plugin" without a name means `codescout-companion`; `sdd` is stable.

## IRON LAW — build for the agent

Agents are the main users of every surface this repository ships: tool schemas and descriptions, hook text, deny messages, skills and scripts. These outrank completeness and cleverness:

1. **Simplicity.** One method per job. Replace an old way; never add a second.
2. **Natural for an agent.** The right call is the one an agent would guess.
3. **Known patterns.** Prefer what git, the shell, markdown and common CLIs already teach.
4. **Token economy.** Every byte an agent reads costs.
5. **Few turns.** One call that answers beats a call and a follow-up. A refusal names the fix.
6. **Lenient.** Do what the agent meant, and say in one line what you understood. Refuse only what you cannot read or undo. Teach a limit up front, in the schema and the description.

A design that adds a surface, a mode, a format or a skill names which of these it costs, and why the cost is worth it.

Agent-facing text states the current situation only, with no history ("was removed", "formerly"). History belongs in commit messages, trackers and issues.

## What belongs in this file

A line stays here only if a session that never opens another doc would act wrongly without it. Measurements go to a memory topic, incident history to `docs/` or a tracker. Scripts and docs cite the sections of this file by name (`tests/test-claude-md-citations.sh`).

## Where things live

Read a memory topic with `memory(action="read", topic=…)`.

| Before you | Read |
|---|---|
| run a hook by hand, set the release profiles (`.env`), handle a failed release or the parity guard, or push | `development-commands` |
| change the wiring of a hook, or look for the file that handles an event | `architecture` |
| change the SessionStart or SubagentStart payload | `agent-dispatch-hooks` |
| write or test a hook: what the harness really sends to it | `tests/fixtures/claude-code-payloads/`, for Codex `tests/fixtures/codex-payloads/`; start the test from them, never from a payload written by hand |
| tell anybody which copy of a plugin a harness reads, or how a git-hosted plugin updates | `plugin-load-channels`, `plugin-versioning-updates` |
| write a skill that differs by harness or operating system, or that makes a box | `conventions` |
| place or word an instruction that an agent must act on | `where-agents-listen` |
| write, resume or archive a passover | `session-passover`; skeleton `docs/templates/passover-template.md` |
| pick open work | `codescout box` |

## Config Dir Resolution

Plugin code resolves the config directory as `${CLAUDE_CONFIG_DIR:-$HOME/.claude}`, never as bare `$HOME/.claude`: users have several profiles. The file `.claude.json` is the exception: Claude Code reads `${CLAUDE_CONFIG_DIR:-$HOME}/.claude.json` and ignores a stray `~/.claude/.claude.json`.

## codescout-companion

Tightly coupled to codescout on purpose: it calls the CLI and reads its schema. Update it when codescout adds a feature that affects exploration.

- **SessionStart and SubagentStart send pointers, not content. The payload size must not depend on any user file:** Claude Code cuts a hook payload of about 10 KB or more to a 2 KB preview.
- **Tool hooks exist twice:** Claude Code runs the mod `hooks/register.ts`, Codex the commands in `hooks/codex-hooks.json`. Both use the pure cores in `hooks/core/`, which must not import `node:`.
- **`export-feedback`** reads boxes through the codescout CLI only, never through folder paths or SQL. Its redaction is a blacklist: a new leak class needs a regex and a case in `export-feedback.test.sh`.

## buddy

Rules: `buddy/CLAUDE.md`. It needs `jq`, Python 3.13+ and PyYAML; without PyYAML the consolidation nudges stop silently.

## Version Management

`<plugin>/.claude-plugin/plugin.json` holds the version. A `marketplace.json` never has a version field.

**Never bump a version by hand or in a feature commit.** One command does the whole release; its header explains the steps and toggles:

```bash
NO_PUSH=1 ./scripts/release.sh <plugin> [patch|minor|major|X.Y.Z]   # default: patch
```

`NO_PUSH=1` is no dry run: it commits the bump and updates the profiles, and leaves out only the push. Keep it always: the script's own push goes to the upstream of the branch, not where § Git Workflow says. Afterwards, `/reload-plugins` or restart the Claude Code instances that use the plugin.

## Plugin Install Path

From a directory-source marketplace (this machine) Claude Code reads the working tree, so an edit is live before you commit it: a hook or mod at the next call or reload, a skill in a session that starts afterwards. Codex and a git-source install read a versioned copy: nothing reaches them before a release.

Never edit `installed_plugins.json` by hand. Repair a record with `./scripts/bump-cache.sh <plugin> <version>` and `./scripts/repoint-install-records.sh <plugin> <version>`. The marketplace key is `sdd-misc-plugins`, not `claude-plugins`.

## Development

In a fresh clone run `./scripts/install-hooks.sh` once: git does not clone the pre-commit and pre-push guards.

Never pipe a payload into a hook by hand without redirected state directories: it re-keys the codescout server of your live session. The safe command is in memory `development-commands` § Manual Hook Testing.

## Testing

Before a version bump: `./tests/run-all.sh` and `cd buddy && pytest`. `run-all.sh` skips slow suites and prints each one with the change that calls for it; when your change matches, run that suite before you call the work done.

A bug found in a review or while debugging gets a test together with its fix.

## File on notice

File at once what you notice and will not fix in this session; a note in your reply is lost.

- **A bug:** `codescout box bugs find "<words>"`, then `codescout box bugs add --title "…" --severity <low|medium|high>`.
- **A friction** (a retry, a workaround, a refusal that did not name the fix; not your own slips): `codescout box scratch add --kind friction --title "…" --text body -`.
- **A lesson from moving a tracker or a query to a box** is part of the move: `codescout box context-migration add --kind friction|win|residual|lesson|script|decision --title "…"`, run in the codescout checkout, not here.
- Not here: a typo, a feature idea, a dislike.

## Decision Conflicts — an Opus subagent proposes

Before a fix or a change that needs a decision, search the recorded ones: `codescout box find "<words>"` here, and `codescout box knowledge/adr find "<words>"` in the codescout checkout. When the change conflicts with one of them or with a rule of this file, do not pick a side inline: give a subagent with `model: "opus"` the conflict, the decision keys and the evidence. It proposes to keep the decision, amend it or supersede it. Show the proposal to the user before you change the decision or land the fix.

## Git Workflow

Commit your own finished work at once; do not ask. Several sessions share this checkout: `git add` explicit paths, never `-A`, and run `git diff <path>` first on a file that a peer may touch (`git add -p` when it holds hunks you did not write).

Push only when asked, and to `experiments-micurs`, not to `main`: `git push origin <sha>:refs/heads/experiments-micurs`.

Every text of this repository is in English, whatever language the conversation uses.

## Session Passover

Early in a session, look for a thread handed to you:

    codescout call doc '{"action":"find","kind":"tracker","filter":{"and":[{"tags":{"contains":"passover"}},{"status":{"eq":"active"}}]}}'
