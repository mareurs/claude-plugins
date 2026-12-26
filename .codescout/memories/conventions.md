# Workspace Conventions

## Commit Style

Conventional commits: `feat(scope): message`, `chore(scope): message`, `fix(scope): message`.
Scope = plugin name or component (e.g., `codescout-companion`, `buddy`, `stop-hook`).

## PR / Merge Process

`scripts/release.sh` runs the tests and bumps the versions; on GitHub, `auto-bump.yml` does it on a merge to `main`. By hand, the same checks are:
- root: `./tests/run-all.sh` exits 0
- buddy: `cd buddy && pytest` exits 0
- Then: `./scripts/check-versions.sh` to verify consistency

## Shared Hook Contract

Both plugins share the same Claude Code hook output protocol:
- Inject guidance: `{hookSpecificOutput: {additionalContext: "..."}}`
- Hard block: `{hookSpecificOutput: {permissionDecision: "deny", permissionDecisionReason: "..."}}`
- codescout-companion: always exit 0 (hooks must not break sessions)
- buddy: always exit 0 (no PreToolUse hook, no blocking)

## Fail-Open Principle

Both plugins: hook failures are silent, never fatal. codescout-companion hooks are Node and exit 0 on an error; buddy wraps all Python in `try/except Exception: pass`.

## Per-Project Conventions

`codescout-companion/`: hook stdin parsing, deny/context patterns, block_reads gotcha, testing approach.
`buddy/`: Python fail-open, atomic writes, lazy imports, specialist SKILL.md structure, memory entry format.

## Skill layout — core in `SKILL.md`, harness specifics in `references/`

A skill whose mechanics differ by harness (Claude Code, Codex, OpenCode) or by operating system (Linux, macOS, Windows) keeps what holds everywhere in `SKILL.md`. Each measured pair of harness and operating system gets its own file, `references/<harness>-<os>.md`. This is progressive disclosure: a session loads the core, then reads only the file for its own pair. `reconnaissance` and `tracker-hygiene` already split their detail this way by topic, with a pointer that says when to read each file.

- `SKILL.md` holds the rules, the decision steps, and how a session tells which harness and operating system it runs in. It holds one pointer per measured pair: "on Codex on Linux, read `references/codex-linux.md` before Step N". One last pointer sends every unmeasured pair to `references/unmeasured.md`.
- A core rule never names one harness's tool or path, except inside a pointer. A pair file never repeats a core rule.
- A session reads the file for its own pair only. Do not inline another pair's mechanics "for completeness".
- **Add a pair file only after you measure that pair.** A guessed macOS or Windows block is worse than none: a block that finds nothing looks like a true zero. `references/unmeasured.md` says "stop and ask the operator" until a measured file exists.
- **Split only when a skill has real harness or OS content.** Measured 2026-11-10 over 22 skills: the peer-session skill of this repository had the most (67 harness lines, 21 tool-name lines, `/proc` and `/run/user` paths). It was retired on 2026-11-17: `session-bridge`'s own tools list the live sessions, so its replacement, `coordinating-sessions`, holds no per-harness mechanics. `sdd-flow` already splits by harness: `references/opencode.md` holds the OpenCode command names. Every other skill has 5 or fewer such lines, and those name plugin paths such as `CLAUDE.md`, or one 2-row dispatch table in `research-subagent`. Re-measure before you split another skill, and measure after `git pull`: a first measurement here ran on a checkout that lacked the OpenCode work on `origin`.
- No skill is split by operating system now. `sdd-flow` splits by harness only. `session-bridge/skills/coordinating-sessions` splits by topic: `references/commit-backup.md` holds the backup rules, and `tests/test-session-bridge-skill.sh` pins its facts.

## Plugin settings are marker files in the profile directory

A plugin setting lives in the relevant host's profile directory. In Claude Code that is `$CLAUDE_CONFIG_DIR` (default `~/.claude`), and in Codex it is `$CODEX_HOME` (default `~/.codex`). Node hooks read these with `markerSet(name)` and `profileDir()` in `codescout-companion/hooks/lib.mjs`. The OpenCode installer selects `$OPENCODE_CONFIG_DIR`, then `$XDG_CONFIG_HOME/opencode`, then `~/.config/opencode`. Session Bridge reads `session-bridge-opencode-recent-hours` from that OpenCode directory for discovery by any caller.

- **Polarity.** The file's presence is the non-default state. `<plugin>-<feature>` opts in to a feature that is off by default. `<plugin>-<feature>-off` opts out of a feature that is on by default.
- **Content.** An empty file is a switch. A valued setting is one trimmed line; the reader uses the default when the file is absent or the line does not parse. A secret file has mode 0600.
- **One way.** When a setting moves to a file, the old environment variable is removed in the same change, not kept beside it.
- **Not settings.** Identity, loop guards, test hooks, and paths or binaries stay environment variables.

Migration examples: `codescout-companion-scribe-nudge-off` (was `CS_SCRIBE_NUDGE=false`) and `codescout-companion-privacy-off` (was `CS_PRIVACY=off`; Python, `export_feedback.py` checks the Claude Code and the Codex profile directory, because it cannot tell its host) and `session-bridge-ask-bound-usd` (was `SESSION_BRIDGE_ASK_BOUND_USD`; a valued setting: one trimmed line, `off` or a positive number; Rust `ask.rs` looks in both profile directories). Valued example: absent or empty file means the default, and an unparseable line means the default plus a note. Inventory and open choices: bugs box entry `2026-11-25-plugin-settings-are-env-vars-a-plugin-file-and-a-profile`.

## Skill and prompt work loads prompt-hamsa and skill-creator

When a task designs, reviews or rewrites a prompt or a skill, load `buddy:prompt-hamsa` and `anthropic-skills:skill-creator` as well as the other process skills (brainstorming, architecture-snow-lion). File the hamsa audit in `codescout/prompt-hamsa`; measure the change with skill-creator's eval loop (test prompts against an old-skill baseline), not by inspection. Operator's request, 2026-12-13.

## A skill that makes a box also migrates its old tracker

A skill that makes a box from a bundled template (`codescout box new <skill dir>/<name>-box …`) owns the move of the flat tracker that the box replaces. Its `references/` holds a migration part, and `SKILL.md` points to it in one line: read it only when the old tracker file exists in the repository (`docs/trackers/<name>.md`). A skill with no old tracker needs no part.

The part holds:

- the order: make the box from the template, run `codescout trackers apply`, then `check`, then commit by exact names (skill `codescout-companion:migrating-trackers`);
- the mapping draft for that tracker, with the one decision it cannot settle alone;
- the line `/.codescout/derived.db*` in the `.gitignore` of a repository that has not opted in, committed before `box new`.

When the box has no kind for the old records, the part holds no mapping and no `apply`: it files each open record that is still true with its owner, then archives the file whole.

The skill's `description` names the old tracker file (`or when docs/trackers/<name>.md exists`). The description is the only text of a skill that is in the agent's context before it loads the skill, so it is what loads the skill when the file turns up. The skill `codescout-companion:migrating-trackers` tells the agent to load the owning skill before it touches such a tracker, and it does not run the move itself.

Test the part once on an old repository, in a worktree, before the release that ships the skill. A skill that still writes the old tracker by path blocks its migration, so change the skill first.
