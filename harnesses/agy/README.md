# Antigravity CLI (`agy`) adapter

Native `agy` plugin bundles for this repository.

## Available plugins

- `session-bridge/` — MCP server (`session-bridge serve`), notice hooks (`SessionStart` and `PreInvocation` via `session-bridge hook <event> --harness agy`), and the shared `coordinating-sessions` skill.

## Install

Build the `session-bridge` binary first, then link the plugin into `~/.gemini/config/plugins/`:

```bash
./session-bridge/scripts/build.sh
./harnesses/agy/install.sh
```

Validate the plugin bundle at any time with:

```bash
agy plugin validate ./harnesses/agy/session-bridge
```

## Capabilities and limits

- **Caller identity:** `list_sessions` (repo-filtered, with `(you)`), `ask_session` (to Claude/Codex/OpenCode), `send_message` (to Codex/OpenCode), and `post_notice` work from inside `agy`.
- **Receiving notices:** repo broadcasts (unfiltered via `agy-filter`) and addressed notices (`post_notice(to=<agy>)`) are injected on `SessionStart` and `PreInvocation`.
- **Not yet supported:** `ask_session` and `send_message` targeting an `agy` conversation still return a named refusal (pending an ACP read-only fork channel).
