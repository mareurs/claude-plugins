# Antigravity CLI (`agy`) adapter

Native `agy` plugin bundles for this repository.

## Available plugins

- `session-bridge/` — MCP server (`session-bridge serve`), notice hooks (`SessionStart` and `PreInvocation` via `session-bridge hook <event> --harness agy`), and the shared `coordinating-sessions` skill.
- `codescout-companion/` — all 10 `codescout-companion` skills, plus `SessionStart` (memory pointers, auto-reindex, drift warnings), `PreInvocation` (global constitution rules), and `PreToolUse` (source-file routing guards for `read_file`/`edit_file`/`write_file`/`run_command` and write-time guards for `call_mcp_tool` on `codescout`).
- `buddy/` — all 12 specialist skills (`architecture-snow-lion`, `codescout-pika`, `data-leakage-snow-pheasant`, `debugging-yeti`, `docs-lotus-frog`, `ml-training-takin`, `performance-lammergeier`, `planning-crane`, `prompt-hamsa`, `refactoring-yak`, `security-ibex`, `testing-snow-leopard`).
- `legible/` — the `explain` skill (STE rewrite / self-contained HTML diagram page).

## Install

Build the `session-bridge` binary (if installing `session-bridge`), then link the plugins into `~/.gemini/config/plugins/`:

```bash
./session-bridge/scripts/build.sh
./harnesses/agy/install.sh                        # installs all agy plugins
./harnesses/agy/install.sh codescout-companion    # or one plugin
```

Validate each plugin bundle with:

```bash
agy plugin validate ./harnesses/agy/session-bridge --strict
agy plugin validate ./harnesses/agy/codescout-companion --strict
```

## Tests

```bash
node --test harnesses/agy/tests/codescout-companion.test.mjs
```

## Capabilities and limits

- **`session-bridge`:**
  - Caller identity: `list_sessions` (repo-filtered, with `(you)`), `ask_session` (to Claude/Codex/OpenCode), `send_message` (to Codex/OpenCode), and `post_notice` work from inside `agy`.
  - Receiving notices: repo broadcasts (unfiltered via `agy-filter`) and addressed notices (`post_notice(to=<agy>)`) are injected on `SessionStart` and `PreInvocation`.
  - Not yet supported: `ask_session` and `send_message` targeting an `agy` conversation still return a named refusal (pending an ACP read-only fork channel).
- **`codescout-companion`:**
  - `PreToolUse` translates `read_file`, `edit_file`, `write_file`, `run_command`, and `call_mcp_tool` (`ServerName` matching `codescout`) into `codescout-companion/hooks/core/{pre-tool,edit-guards}.mjs` without duplicating rules.
  - `SubagentStart`, `PreCompact`, and `asyncRewake` hooks do not exist in `agy`.
