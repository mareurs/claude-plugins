# Antigravity CLI (`agy`) adapter

Native `agy` plugin bundles for this repository.

## Available plugins

- `session-bridge/` — MCP server (`session-bridge serve`), hooks (`SessionStart`, `PreInvocation` and `Stop` via `session-bridge hook <event> --harness agy`), and the shared `coordinating-sessions` skill.
- `codescout-companion/` — all 11 `codescout-companion` skills, plus `SessionStart` (memory pointers, auto-reindex, drift warnings), `PreInvocation` (global constitution rules, and one reminder after each compaction), and `PreToolUse` (write-time guards for `call_mcp_tool` on `codescout`; native `agy` tool calls are never blocked).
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

## Status line

The repository includes an optional Python status line for Antigravity CLI. It shows the active directory and Git branch alongside model, usage and session information.

Set the following object in `~/.gemini/antigravity-cli/settings.json`. Replace the example path with the absolute path to this checkout and restart AGY.

```json
{
  "statusLine": {
    "type": "command",
    "command": "python3 '/absolute/path/to/claude-plugins/harnesses/agy/statusline.py'",
    "enabled": true
  }
}
```

## Tests

```bash
bash harnesses/agy/tests/test-agy-adapter.sh
```

This runner is discovered automatically by `./tests/run-all.sh` via `harnesses/*/tests/test-*.sh`.

## Capabilities and limits

- **`session-bridge`:**
  - Caller identity: `list_sessions` (repo-filtered, with `(you)`), `ask_session` (to Claude/Codex/OpenCode/agy), `send_message` (to Codex/OpenCode/agy), and `post_notice` work from inside `agy`.
  - Receiving notices: repo broadcasts (unfiltered via `agy-filter`) and addressed notices (`post_notice(to=<agy>)`) are injected on `SessionStart` and `PreInvocation`.
  - Asked by a peer: `ask_session` to an `agy` conversation posts the question as an addressed notice; the live conversation reads it at its next model call (an idle one wakes for it when its wait runs) and answers with `post_notice(to=<asker>)`. A fork cannot reuse the conversation's prompt cache, so the live conversation answers. Both sides must work in a git repository.
  - Woken when idle: the agent keeps `session-bridge agy-wait <conversation id>` running in the background; it ends when a message waits, and that starts a turn. The `Stop` hook asks for it when none runs (one more model step in that turn). `agy` shows it as a running background task. When a mode asks before each command, allow `command(session-bridge agy-wait)`.
- **`codescout-companion`:**
  - `PreToolUse` runs write-time guards (`codescout-companion/hooks/core/edit-guards.mjs`) on `call_mcp_tool` calls targeting `codescout` without duplicating rules. Native `agy` tool calls (`read_file`, `edit_file`, `write_file`, `run_command`) are left unblocked.
  - After a compaction, the next `PreInvocation` injects one block: the command that prints the session's open scratch entries (only when there are any), the language-server flush and `codescout box changes`. If the reconnaissance skill was loaded earlier in the conversation (the model opened it, or the user started `/codescout-companion:reconnaissance`), the block ends with its text, because `agy` drops it when it compacts (measured on 1.6.1). The constitution rules follow again. `agy` has no compaction event, so the hook looks for a new `CHECKPOINT` row in the file at `transcriptPath` (`hooks/checkpoint.mjs`). It keeps its read position per conversation in `${XDG_STATE_HOME:-~/.local/state}/codescout-companion/agy-checkpoint/`. If `agy` renames that row, the block stops without an error.
  - `SubagentStart`, `PreCompact`, and `asyncRewake` hooks do not exist in `agy`.
