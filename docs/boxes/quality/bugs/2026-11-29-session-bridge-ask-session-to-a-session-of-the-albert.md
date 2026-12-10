---
kind: entry
status: fixed
title: 'session-bridge: ask_session to a session of the albert profile fails with ''Not logged in'' in the fork'
closed: 2026-11-29
created: 2026-11-29
entry_kind: bug
log:
- '2026-11-29 open created codescout:8c541498-0714-4837-82e3-307dbc08b5d7'
- '2026-11-29 open -> fixed codescout:anonymous'
status_since: 2026-11-29
---

**What happens:** on 2026-11-29 about 12:34 UTC, `ask_session(target="2911e011-9d05-4bdb-8c72-b2ced8de2249", model="sonnet")` from a stef-profile session returned `the fork reported an error: Not logged in · Please run /login`. The target is live and busy: `list_sessions` shows it as `albert:1946311 … name=codescout-78 status=busy`. The same call to a kat-profile session (`c9d44e71`) answered in 7.7 s. `post_notice(to=…)` to the albert session queued normally (notice 375).

**Second instance:** about 12:47 UTC the same call to `b6c335ee` (`albert:2375455`, `codescout-a2`) failed the same way, while two asks to the kat session `c9d44e71` the same hour answered. Two of two albert targets fail, two of two kat targets answer.

**Hypothesis, not verified:** the albert profile authenticates through the environment variable `CLAUDE_CODE_OAUTH_TOKEN` (read from `~/.claude-albert/oauth-token` by the shell function `claude-albert`, per the operator's CLAUDE.md), not through credentials stored in the profile directory. A fork that the bridge starts with the profile's `CLAUDE_CONFIG_DIR` but without that variable finds no login. Check how the ask fork builds its environment before you change anything.

**Expected:** an ask to any live session of a configured profile works, or refuses with one line that names the cause (the profile has no stored login) and points to `post_notice(to=…)`.

**Workaround:** `post_notice(to=<session>)`; the receiver answers in a later turn.

## Fix provenance

- **SHA:** e5e80be111b63817fef32800c32b366ac357fdf8 (master)
- **patch-id:** 5971d3a1d45f525f8d926e8a27fb6ad7f3388c2f

## Closed

The live Albert process launched with `CLAUDE_CODE_OAUTH_TOKEN` and `ANTHROPIC_BASE_URL`. Its profile settings supplied only the base URL. The fork scrubbed inherited authentication and then read only the profile settings, so it skipped the target's token.

`session-bridge/mcp-server/src/endpoints.rs:115` now verifies the target config directory, session ID and Linux process start time before supplying launch variables. The ask copies only the authentication allowlist, with profile settings taking precedence. The regression at `session-bridge/mcp-server/tests/claude_auth.rs:28` failed before the change and passed after it. The full Rust suite and Clippy passed. An MCP smoke test against the live Albert target confirmed that the installed binary omitted the token and the rebuilt binary forwarded both target values to a local probe. No provider request was made.
