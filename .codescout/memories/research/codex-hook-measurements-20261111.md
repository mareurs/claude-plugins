# Codex hooks: how to measure them, and what 0.167.1 did (2026-11-11)

Measured with Codex CLI 0.167.1 on Linux and a fake codescout MCP server. The input rewrite and the sections that name 0.180.0 were measured on that version.

## What Codex sends, matches and accepts is recorded

`scripts/record-hook-payloads.py --codex` (free, 20 seconds) writes `tests/fixtures/codex-payloads/`: one payload for each case, `matches.json` (the tools for which each matcher of ours ran) and `accepts.json` (the output forms that Codex acts on). `tests/test_codex_payloads.py` runs our hooks on them. Read these files for the tables; the notes here hold what they do not say. Measured on 0.180.0 with `gpt-6.3-astra` and a scripted model (2026-12-27):

- The payload of a failed Bash call has no exit code and no other mark: `tool_response` is the printed text. Codex has no `PostToolUseFailure`, and ignores a group of that event without a warning.
- `apply_patch` carries only `tool_input.command`, the patch text. There is no path field: `callPaths` (`hooks/core/lib-core.mjs`) reads the files from the patch. Codex takes a header with a space in front, except in the lines of an update, where it is context. `apply_patch <<'EOF'` in a shell call sends a `Bash` event and then an `apply_patch` event. A matcher on `Edit` or `Write` matches it.
- The answer of an MCP tool is `{"content": [...]}`, where Claude Code sends the list itself.
- `updatedInput` beside a deny fails the whole answer (`hook: PreToolUse Failed`), and the refused call RUNS.
- A Stop answer with a key that Codex does not know (`reason_to_continue`) fails the hook.
- `asyncRewake` is ignored: Codex waits for such a hook as for any other. `hooks/list` shows `async: true` as async (buddy).
- A plugin without `.codex-plugin/plugin.json` (buddy) is read from its `hooks/hooks.json`.
- A hook gets `PLUGIN_ROOT`, `CLAUDE_PLUGIN_ROOT` and `CODEX_HOME`. `CLAUDE_PROJECT_DIR` is there only when Codex inherited it, for example from Claude Code.

## The subagent tool has two names, and one of them hides the brief

- The model decides. `gpt-6.3-astra` and `gpt-6-luna` have `collaborationspawn_agent`, which the matcher `Agent` does not match. `gpt-5.6-luna`, `gpt-5.4` and an unknown model have `spawn_agent` (namespace `multi_agent_v1`), which `Agent` matches. The brief is in `message` in both.
- With each of them `explore-inject.mjs` rewrote a plain-text brief and the subagent got the rewritten one.
- The schema of `collaborationspawn_agent` marks `message` as encrypted. OpenAI's service sends it as ciphertext (read in openai/codex PR 26210, not run: the scripted model sends plain text), so there the hook finds no path and adds nothing.

## Method

- Work in an isolated `CODEX_HOME`: `codex plugin marketplace add <this repo>`, then `codex plugin add codescout-companion@sdd-misc-plugins`. Link `auth.json` to the real one only when you need a model turn. Never edit `~/.codex/config.toml`: live sessions and the shared daemon run from it.
- Drive `codex app-server` (stdio JSON-RPC): `initialize`, `hooks/list` (cwds), `config/batchWrite`, `thread/start`, `turn/start`. Read the `hook/completed` notifications (`run.status`, `run.entries`) and `item/completed`. A working client is `scripts/sync-codex.py`. The schema of your version: `codex app-server generate-json-schema --out DIR`.
- A fake MCP server named `codescout` that logs its arguments shows exactly what Codex delivers after a hook.
- No login and no model cost: a `[model_providers.fake]` with `base_url` on 127.0.0.1 and `wire_api = "responses"`, whose server answers with `function_call` items (`namespace` `mcp__codescout`, or `multi_agent_v1` / `spawn_agent` for a subagent). Run it with `codex exec --dangerously-bypass-hook-trust` in the isolated `CODEX_HOME`, with your own hooks only.
- Every `codex` command writes to its `CODEX_HOME`, `codex --version` too (0.180.0: a folder below `tmp/arg0-linux`). A new `CODEX_HOME` also starts `/usr/bin/git fetch https://github.com/openai/plugins.git`, which can outlive the run; `[features] plugins = false` in `config.toml` stops it.

## Hook state is keyed by position

- The key is `<plugin>@<marketplace>:<hooks file>:<event>:<group>:<handler>`, for example `codescout-companion@sdd-misc-plugins:hooks/codex-hooks.json:pre_tool_use:0:0`.
- **A new group before an old one moves every saved record to another hook.** A saved `enabled = false` then turns off the hook that now has that position, and renewed hashes make it look `trusted`. The moved hook is `untrusted`. Repair: write `enabled = false` under the new key and null-edit it out of the old key.
- `currentHash` of `hooks/list` is `declaration/content`. The config holds the halves as `trusted_hash` and `trusted_content_hash`.

## An input rewrite needs `allow`, and `allow` approves nothing

Measured on 0.167.1 and again on 0.180.0 (2026-12-27).

- `updatedInput` without `permissionDecision: "allow"`: the call reaches the server with the ORIGINAL arguments. With `allow` it arrives rewritten.
- `allow` does not skip Codex's own approval: a tool that needs one was refused in `codex exec` with and without it (`approval_policy` `on-request`, and `default_tools_approval_mode = "prompt"`). Claude Code differs: there `allow` approves the call.
- `pre-edit-guards.mjs` therefore adds `allow` to the principal stamp when its host is Codex. With a real subagent the stamp reached the server.
- A parent call has no `agent_id`; the hook stays silent.

## Daemon version

`initialize` answers `userAgent` = `<originator>/<version> (...)`. The originator is the name of the FIRST client of that server process, whoever asks later. `parseCodexDaemonVersion` (`background-wake/compatibility.mjs`) accepts any originator.
