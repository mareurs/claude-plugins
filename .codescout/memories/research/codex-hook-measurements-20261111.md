# Codex hooks: how to measure them, and what 0.167.1 did (2026-11-11)

Measured with Codex CLI 0.167.1 on Linux and a fake codescout MCP server. Only the input rewrite was measured again on a later version.

## Method

- Work in an isolated `CODEX_HOME`: `codex plugin marketplace add <this repo>`, then `codex plugin add codescout-companion@sdd-misc-plugins`. Link `auth.json` to the real one only when you need a model turn. Never edit `~/.codex/config.toml`: live sessions and the shared daemon run from it.
- Drive `codex app-server` (stdio JSON-RPC): `initialize`, `hooks/list` (cwds), `config/batchWrite`, `thread/start`, `turn/start`. Read the `hook/completed` notifications (`run.status`, `run.entries`) and `item/completed`. A working client is `scripts/sync-codex.py`. The schema of your version: `codex app-server generate-json-schema --out DIR`.
- A fake MCP server named `codescout` that logs its arguments shows exactly what Codex delivers after a hook.
- No login and no model cost: a `[model_providers.fake]` with `base_url` on 127.0.0.1 and `wire_api = "responses"`, whose server answers with `function_call` items (`namespace` `mcp__codescout`, or `multi_agent_v1` / `spawn_agent` for a subagent). Run it with `codex exec --dangerously-bypass-hook-trust` in the isolated `CODEX_HOME`, with your own hooks only.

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
