# Workspace Conventions

## Commits

`feat(scope): …`, `fix(scope): …`, `chore(scope): …`; the scope is a plugin or a component. The type decides the release: `scripts/plan-bumps.sh` (used by `auto-bump.yml`) gives `feat` a minor, `type!:` a major, and any other type a patch, except `docs`, `test` and `chore`, which release nothing. So never commit a change of behaviour as one of those three.

## Hook output and failure

- Inject: `{hookSpecificOutput: {hookEventName, additionalContext}}`. Block: `permissionDecision: "deny"` with `permissionDecisionReason`, in the same object.
- A hook never breaks a session: on any error it exits 0 and prints nothing. A deny goes through the JSON, never through an exit code. The one deliberate exit 2 is `wake-on-job-end.mjs`, whose wake needs it.

## Skill layout — core in `SKILL.md`, harness specifics in `references/`

A skill whose mechanics differ by harness (Claude Code, Codex, OpenCode) or by operating system keeps what holds everywhere in `SKILL.md`. Each measured pair gets its own file, `references/<harness>-<os>.md`, so a session loads the core and then only the file for its own pair.

- `SKILL.md` holds the rules, the decision steps, how a session tells which pair it runs in, and one pointer per measured pair: "on Codex on Linux, read `references/codex-linux.md` before Step N". A last pointer sends every unmeasured pair to `references/unmeasured.md`, which says "stop and ask the operator".
- A core rule never names one harness's tool or path, except inside a pointer. A pair file never repeats a core rule.
- **Add a pair file only after you measure that pair.** A guessed block that finds nothing looks like a true zero.
- **Split only when a skill has real harness or OS content.** Examples: `sdd-flow` (`references/opencode.md`, by harness only) and `transcripts-miner` (`references/claude-code-linux.md`, the transcript format). The other skills have at most a few such lines and stay whole; count them before you split one.
- The same `references/` folder also splits long detail by topic (`reconnaissance`, `tracker-hygiene`, `coordinating-sessions`), with a pointer that says when to read each file.

## Plugin settings are marker files in the profile directory

A setting is a file in the host's profile directory: `$CLAUDE_CONFIG_DIR` (default `~/.claude`) or `$CODEX_HOME` (default `~/.codex`). Node hooks read it with `markerSet(name)` in `codescout-companion/hooks/lib.mjs`. OpenCode's directory is `$OPENCODE_CONFIG_DIR`, then `$XDG_CONFIG_HOME/opencode`, then `~/.config/opencode`.

- **Polarity.** The file's presence is the non-default state: `<plugin>-<feature>` opts in, `<plugin>-<feature>-off` opts out.
- **Content.** An empty file is a switch. A valued setting is one trimmed line; an absent file or a line that does not parse means the default. A secret file has mode 0600.
- **One way.** When a setting moves to a file, remove the old environment variable in the same change.
- **Not settings:** identity, loop guards, test hooks, and paths or binaries stay environment variables.
- A program that cannot tell its host looks in both profile directories (`export_feedback.py`, `ask.rs`).

Examples: `codescout-companion-privacy-off` (switch), `session-bridge-ask-bound-usd` (valued: `off` or a number). Inventory and open choices: bugs box entry `2026-11-25-plugin-settings-are-env-vars-a-plugin-file-and-a-profile`.

## Skill and prompt work loads prompt-hamsa and skill-creator

When a task designs, reviews or rewrites a prompt or a skill, load `buddy:prompt-hamsa` and `skill-creator` (its prefix depends on the install) beside the other process skills. File the audit in the box `codescout/prompt-hamsa`. Measure the change with skill-creator's eval loop (test prompts against an old-skill baseline), not by inspection. Operator's request, 2026-12-13.

## A skill that makes a box also migrates its old tracker

A skill that makes a box from a bundled template (`codescout box new <skill dir>/<name>-box …`) owns the move of the flat tracker that the box replaces. Its `references/migration.md` holds the move, and `SKILL.md` points to it in one line: read it only when `docs/trackers/<name>.md` exists. A skill with no old tracker needs no part.

The part holds:

- the order: make the box from the template, run `codescout trackers apply`, then `check`, then commit by exact names (skill `codescout-companion:migrating-trackers`);
- the mapping draft for that tracker, with the one decision it cannot settle alone;
- no step for `.gitignore`: `box new` adds its lines. The part stops when `box new` warns that the file holds other changes.

When the box has no kind for the old records, the part holds no mapping and no `apply`: it files each open record that is still true with its owner, then archives the file whole.

The skill's `description` names the old tracker file (`or when docs/trackers/<name>.md exists`): it is the only text of a skill that is in the context before the skill loads. `migrating-trackers` sends the agent to the owning skill and does not run the move itself.

Test the part once on an old repository, in a worktree, before the release that ships the skill. A skill that still writes the old tracker by path blocks its migration, so change the skill first.
