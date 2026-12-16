---
kind: entry
status: fixed
title: 'Antigravity CLI: SessionStart seeds scratch box under ANTIGRAVITY_CONVERSATION_ID, but bare codescout box scratch reads stale/missing CLAUDE_CODE_SESSION_ID'
closed: 2026-12-16
created: 2026-12-16
entry_kind: bug
log:
- '2026-12-16 open created codescout:83373140-65e2-44d4-93d2-a4118af51a70'
- '2026-12-16 open -> fixed codescout:cebf5401-8975-42c1-bc0e-814375671972'
severity: medium
status_since: 2026-12-16
---

**Summary:** In Antigravity CLI (`agy`), the `SessionStart` hook seeds the session's scratch box under `ANTIGRAVITY_CONVERSATION_ID` (passing it via `CLAUDE_CODE_SESSION_ID` in the hook's child env) and instructs the agent to run bare `codescout box scratch list` / `add` / `close`. However, in the agent's shell (`run_command`), Antigravity exports `ANTIGRAVITY_CONVERSATION_ID` (not `CLAUDE_CODE_SESSION_ID`). Because `codescout` ignores `ANTIGRAVITY_CONVERSATION_ID`, bare `codescout box scratch ...` commands cannot see the seeded scratch box — and when `agy` is launched from inside a Claude Code shell, they silently target the inherited parent `CLAUDE_CODE_SESSION_ID` instead.

**Symptom:**
- `SessionStart` injected:
  ```
  Scratch box of this session, made by the start hook:
  $ codescout box scratch add --kind plan --title "Plan of this session"
  2026-12-16-plan-of-this-session
  $ codescout box scratch list
  2026-12-16-plan-of-this-session  open  Plan of this session
  ```
- Running bare `codescout box scratch list` in the same session returned:
  `no scratch box for this session yet; codescout box scratch add --title <t> makes it`
- Running `codescout box scratch --session a0672dc2-1cbe-4df9-bfd2-94763b1f57a5 list` (using `ANTIGRAVITY_CONVERSATION_ID`) returned:
  ```
  2026-12-16-plan-of-this-session  open  Plan of this session
  1 live of 1 entries; 0 terminal and 0 archived are not shown (--all)
  ```
- Even creating this bug entry stamped `log:` with the stale parent `CLAUDE_CODE_SESSION_ID` (`codescout:83373140-65e2-44d4-93d2-a4118af51a70`) instead of `ANTIGRAVITY_CONVERSATION_ID` (`a0672dc2-1cbe-4df9-bfd2-94763b1f57a5`).

**Reproduction:**
- `claude-plugins` HEAD: `5a3ce1e00c05d0c9d651e5d6b656e04eba56171e`
- Launch an Antigravity CLI session (`agy`, `ANTIGRAVITY_LS_VERSION=cli-1.5.32`) in a repo with `codescout-companion` enabled (optionally from a terminal where a parent `CLAUDE_CODE_SESSION_ID` is already exported).
- Observe the `SessionStart` payload reporting `2026-12-16-plan-of-this-session`.
- Run `codescout box scratch list` vs `codescout box scratch --session "$ANTIGRAVITY_CONVERSATION_ID" list`.

**Root cause:** Two-sided mismatch between `codescout-companion` and `codescout`:
1. `codescout-companion/hooks/scratch-pointer.mjs:23-29` (`scratchChildEnv`) strips `CLAUDE_CODE_SESSION_ID` / `CODEX_SESSION_ID` and injects the hook payload's `sessionId` (`ANTIGRAVITY_CONVERSATION_ID`) into `CLAUDE_CODE_SESSION_ID` for the hook's own child `codescout` calls (`scratchSeed` at `scratch-pointer.mjs:52-60`).
2. Inside the agent's `run_command` shell, `ANTIGRAVITY_CONVERSATION_ID` is set, while `CLAUDE_CODE_SESSION_ID` is either absent or inherited from a parent Claude Code shell. `codescout`'s `Session::from_env` only reads `CLAUDE_CODE_SESSION_ID` / `CODEX_SESSION_ID` (and does not prefer or read `ANTIGRAVITY_CONVERSATION_ID`), so bare `codescout box scratch` never resolves the seeded box.
- Measured by inspecting `env`, `codescout box scratch list`, `codescout box scratch --session a0672dc2-1cbe-4df9-bfd2-94763b1f57a5 list`, and reading `codescout-companion/hooks/scratch-pointer.mjs:22-60`.

**Evidence:**
- `env` in `run_command`:
  - `ANTIGRAVITY_AGENT=1`
  - `ANTIGRAVITY_CONVERSATION_ID=a0672dc2-1cbe-4df9-bfd2-94763b1f57a5`
  - `CLAUDE_CODE_SESSION_ID=83373140-65e2-44d4-93d2-a4118af51a70` (inherited from parent shell in `/home/marius/agents/system`)
- `codescout box scratch list`: `no scratch box for this session yet; codescout box scratch add --title <t> makes it`
- `codescout box scratch --session a0672dc2-1cbe-4df9-bfd2-94763b1f57a5 list`: `2026-12-16-plan-of-this-session  open  Plan of this session`

**Fix:** Two parts (not yet implemented):
1. In `codescout` (`Session::from_env`): recognize `ANTIGRAVITY_CONVERSATION_ID` (and when `ANTIGRAVITY_AGENT=1`, prefer `ANTIGRAVITY_CONVERSATION_ID` over an inherited `CLAUDE_CODE_SESSION_ID` so nested launches don't collide).
2. In `codescout-companion/hooks/scratch-pointer.mjs`: once `codescout` supports `ANTIGRAVITY_CONVERSATION_ID`, pass it (or check `scratchChildEnv` parity) — and in the meantime, also check `SessionStart` host-specific phrasing (`ToolSearch`, `Agent(subagent_type="codescout-companion:context-miner")`) when running under Antigravity CLI.

**Tests added:** None yet (bug logged only).

**Resume:** Update `Session::from_env` in `codescout` to support `ANTIGRAVITY_CONVERSATION_ID` (with precedence when `ANTIGRAVITY_AGENT=1`), add a unit test covering inherited `CLAUDE_CODE_SESSION_ID` + `ANTIGRAVITY_CONVERSATION_ID`, and align `scratchChildEnv` in `codescout-companion/hooks/scratch-pointer.mjs`.

## Closed

Fixed on both sides. codescout `bbf181064` (merged into `experiments`, not pushed): `Session::from_env` reads `ANTIGRAVITY_CONVERSATION_ID` when `ANTIGRAVITY_AGENT=1`, and that id outranks an inherited `CLAUDE_CODE_SESSION_ID` or `CODEX_SESSION_ID`. An agy subagent uses the `rootConversationId` of `ANTIGRAVITY_SOURCE_METADATA`; unreadable metadata or an id that is not one path component gives no session. Companion: the agy bridge marks its hook children with `CS_COMPANION_HARNESS=agy`, and `scratchChildEnv` then names the agy conversation instead of `CLAUDE_CODE_SESSION_ID`.

Verified end to end with the new binary in a temporary repository: the hook seed, then a bare `scratch list` and `scratch add` in a shell with `ANTIGRAVITY_AGENT=1` and an inherited Claude id, saw the seeded box; the old binary printed `no scratch box for this session yet`. A subagent shell saw its root's box; a Claude-only shell was unchanged.

Follow-up 2026-12-16 (codescout working tree, not committed): the commit hooks now accept the pair. `bundled/session_context.py` (`_native_context`) lets the agy id win over an inherited `CLAUDE_CODE_SESSION_ID` or `CODEX_SESSION_ID` when `ANTIGRAVITY_AGENT=1`; before, `scripts/publish-identity.py` exited 2 (`conflicting context`) on that pair, and it now prints `agy:<id>`. Three tests in `tests/test_session_context.py` fail without the change. Without the flag, two native ids still conflict. The `no session id (...)` refusals of `scratch`, `changes` and `flush` now name `ANTIGRAVITY_CONVERSATION_ID`; `cargo test --lib` on the box modules passed (332).

Open limits: the fix reaches an agy session only with a codescout binary that holds `bbf181064`. A Claude Code session that an agy agent starts inherits `ANTIGRAVITY_AGENT=1` and reads as the agy conversation. The messages of the shell scripts `commit-mine.sh`, `git-safe-reset.sh`, `mutation-probe.sh` and `pre-commit-foreign-index.sh` still name only the Claude and Codex variables.
