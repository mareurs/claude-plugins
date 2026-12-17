---
kind: entry
status: open
title: 'session-bridge hooks.json holds a modules key that Codex rejects: no notice hook runs under Codex'
created: 2026-12-17
entry_kind: bug
log:
- '2026-12-17 open created codescout:20871b4a-2d99-4824-9cc9-df21314702e7'
severity: high
status_since: 2026-12-17
---

**Observed (live check, 2026-12-17):** a Codex thread (TUI, v0.177.3) never received an addressed notice. `post_notice(to=<codex>)` answered "Warning: no hook has run for that session", and the thread answered NONE to "did you receive a message?". The same notice to an agy conversation arrived at its next prompt. No endpoint state file exists for the Codex thread under `~/.local/state/session-bridge/endpoints/`.

**Cause (verified):** Codex prints at startup: `failed to parse plugin hooks config ~/.codex/plugins/cache/sdd-misc-plugins/session-bridge/0.8.10/hooks/hooks.json: unknown field 'modules', expected 'description' or 'hooks'`. `session-bridge/hooks/hooks.json` carries `"modules": ["./dm.ts"]` since e1904d7b (2026-11-30, direct message by SendMessage). Claude Code reads the key; Codex refuses the whole file, so none of the SessionStart, UserPromptSubmit, PostToolUse or watch hooks run there. Tests did not catch it: they run the binary, not Codex's parser.

**Works under Codex (live):** `list_sessions`, `sessions --json`, `send_message` (status observed; the idle thread ran a turn: this is Codex's only wake), `ask_session` (fork answered READY), and sending a notice from Codex to Claude. **Broken:** receiving a notice, broadcast or addressed.

**Fix options:** (1) add `session-bridge/.codex-plugin/plugin.json` with `"hooks": "./hooks/codex-hooks.json"`, as `codescout-companion` does, and a `codex-hooks.json` without `modules` and without the two `watch`/`asyncRewake` entries (they do nothing under Codex); (2) move `modules` out of `hooks.json`. Test first: a test that parses the Codex hook file with the keys Codex accepts (`description`, `hooks`). Then release, reinstall in the Codex profile, and re-trust the hooks in the Codex UI.

**Side findings of the same check:** (a) the notice reaches agy only after its user's next prompt, as documented; (b) the receiver text "create session-bridge-wake" was wrong for Codex and agy (fixed in a27f7390).

## Now

2026-12-17, commit 4900f0cf: fix in the repository, not yet live. `.codex-plugin/plugin.json` points Codex to `hooks/codex-hooks.json` (SessionStart, UserPromptSubmit, PostToolUse; no `watch`) and to `.codex-plugin/mcp.json`. Test: tests/test-codex-hooks-file-parses.sh (every Codex marketplace plugin: only the keys description and hooks); it failed on session-bridge before the fix. Checked in a scratch CODEX_HOME: the MCP server stays enabled and the migrated `sessions` command skill is still produced. NOT checked: that Codex loads the hooks without the startup warning (the scratch home has no login). Resume: release (`NO_PUSH=1 ./scripts/release.sh session-bridge patch`), restart Codex, trust the new hooks in its hook UI, start a Codex thread, and confirm the warning is gone and `post_notice(to=<thread>)` no longer warns "no hook has run" and arrives at the next prompt. Close as fixed only after that.
