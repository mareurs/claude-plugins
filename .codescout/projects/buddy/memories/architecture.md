# Architecture — buddy

## Layers

- **BONES** (`scripts/statusline.py`, `scripts/statusline-composed.sh`): the statusline. Reads state and catalogs, prints text. No model call.
- **WITNESS** (`hooks/`, `scripts/hook_entry.py`, `scripts/hook_helpers.py`): the hooks. They write signals to `state.json`. No model call.
- **SOUL** (`commands/*.md`, `skills/*/SKILL.md`): prompts that the model follows.

## Hook flow

`hooks/hooks.json` → `node hooks/run.mjs <event>` (finds a Python) → `hooks/hook_dispatch.py` → `DISPATCH` in `scripts/hook_entry.py` → handlers in `scripts/hook_helpers.py`.

- A new event needs three edits: `hooks.json`, `EVENTS` in `run.mjs`, `DISPATCH` in `hook_entry.py`. Without the second, the launcher exits 0 before Python starts (`tests/test_no_judge.py` compares the two lists).
- PostToolUse and PostToolUseFailure run with `async: true`, so they must print nothing for the model: a background hook delivers late. The other events print context and stay synchronous (`tests/test_real_payloads.py`).
- There is no PreToolUse hook and no LLM judge.
- Codex installs the same `hooks.json`. OpenCode runs the same `run.mjs` from `harnesses/opencode/plugins/buddy.js`; the event mapping is in `harnesses/opencode/README.md` § buddy.

## Where state lives

- **Session:** `<project>/.buddy/<session_id>/`: `state.json` (signals, `active_specialists`), `active_plan.json` (`/buddy:focus`), `loaded_skills.json` (skill ledger), `summon-payload-<dir>.md`, and the recon markers (contract: `buddy/CLAUDE.md`).
- **Global:** `${BUDDY_HOME:-~/.buddy}/`: `skills/`, `memory/`, `fragments/`, `summons.log`, `identity.json`. All profiles share it. Take the paths from `scripts/buddy_paths.py`; never build a per-profile path.
- **Project:** `<project>/.buddy/skills/`, `memory/` and `fragments/`. Precedence is project > global > builtin.
- SessionStart deletes a session directory with a UUID name after 30 days without a write, unless git tracks it or a live process owns it (`state.prune_session_dirs`).

## Which session a command changes

A slash command has no hook payload, so `state.resolve_session_id_for_command` looks for the id in this order: `$OPENCODE_SESSION_ID`; `.buddy/by-ppid/<pid>/` for the parent process and its ancestors, with a check of the process start time; `$CODEX_THREAD_ID`, then `$CODEX_SESSION_ID`; `.buddy/.current_session_id`; the only session directory. `.current_session_id` names the session that prompted last, which can be a peer: do not read it when the resolver is available.

## SessionStart rules

- An event with `agent_id` comes from a subagent and must not touch the parent's state.
- `resume` and `fork` restore the transcript: `active_specialists` is carried over and no persona text is printed.
- `compact` drops the persona texts: the specialists are released with a notice, and the user summons again. Only the `reconnaissance` skill is sent again, and not on Claude Code, which restores invoked skills itself.

## Summon flow

The UserPromptSubmit hook (`scripts/summon_bootstrap.py`) resolves `/buddy:summon <arg>` before the command runs. It writes the whole payload to `summon-payload-<dir>.md` and prints a pointer, because Claude Code cuts large hook output. The load steps in `commands/summon.md` are the fallback for an ambiguous argument or a missing lens: a change to the payload must go into both.

A `SKILL.md` can declare `advisors`, `fragments`, `inject_trackers` and `inject_memory_topics`. The frontmatter parser (`reload.parse_frontmatter`) reads only flat keys and inline arrays (`key: [a, b]`); it ignores a YAML block list without an error.
