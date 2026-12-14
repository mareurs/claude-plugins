---
kind: entry
status: fixed
title: 'session-bridge ask: a fork of a session that loaded deferred tools rebuilds another tool list, so it misses the parent''s prompt cache (cache_read 0 of an 84k context)'
closed: 2026-12-14
created: 2026-12-13
entry_kind: bug
log:
- '2026-12-13 open created codescout:2cf78296-eb3e-4fb3-bfcd-e2faa2606c01'
- '2026-12-14 open -> landed codescout:4d967597-d8b8-4428-a36a-0f76d744d8d6'
- '2026-12-14 landed -> fixed codescout:4d967597-d8b8-4428-a36a-0f76d744d8d6'
severity: high
status_since: 2026-12-14
---

**Severity high:** a Claude fork (`session-bridge operator ask`, `ask_session`) of a long-lived session that used `ToolSearch` to load deferred tools reads little or none of the parent's prompt cache. It pays the whole context as a cache write (87 k tokens, 0.70 USD per fork on opus) instead of about 0.05 USD. This blocks the overseer's "oracle" (a kept, primed project agent that is forked for answers), and every fork of a session that loaded a deferred tool.

**Measured (OBSERVED 2026-12-14, overseer branch `oracle`, script `scripts/oracle-measure.ts` at 862602f7, command `node scripts/oracle-measure.ts /home/marius/work/claude/overseer --max-usd 3`):** the parent is an Agent SDK session (model `claude-opus-5-5`, TTL 1h, `settingSources: []`, the codescout MCP server and plugin, no `tools` option), primed by reading a repository. Context 83,979 tokens. Two forks through `session-bridge operator ask`, seconds apart, no model named:

| fork | cache_read | cache_write | cost |
|---|---|---|---|
| 1 | 0 | 87,207 | 0.698 USD |
| 2 | 23,533 | 63,739 | 0.515 USD |

The same fork argv re-run by hand without `--no-session-persistence` (so the fork wrote its own transcript) gave cache_read 0, cache_creation 83,840.

**Cause found in the transcripts (`api-request-shape` records; OBSERVED, not yet confirmed as the only cause):**

- The parent's tool list, requests 1 to 10: `...,search_by_description,symbols,DeferredToolPlaceholder,tree,advisor`. The parent loaded `symbols` and `tree` with `ToolSearch` while it read the project.
- The fork's tool list: `...,search_by_description,tree,DeferredToolPlaceholder,symbols`, with no `advisor`. A resume rebuilds the list in another order. Tools are the first block of the cache prefix, so everything after the 20th tool misses.
- The system prompt has the same text but another block layout: parent 3 blocks (94, 2025, 8326 chars, `cache_control` on `system.1` global scope and `system.2`), fork 2 blocks (94, 10353).
- NOT explained: why fork 2 read only 23,533 of the 87,207 tokens that fork 1 wrote.

**What does NOT reproduce it (OBSERVED 2026-12-14, spikes outside the repo, same parent options):**

- A parent primed with text only (no deferred tool loaded), opus or haiku: fork cache_read 121,597 of a 121,600 parent; 28,079 of about 31 k with one `ToolSearch` + `tree` call on opus (cache_write 3 k, the fork's own addition). So the bridge's fork shares the cache when the tool lists match.
- A parent with a restricted `tools` option: cache_read 0 (already known, lesson in the overseer box `context-engineering/lessons`).
- `ENABLE_TOOL_SEARCH=false` in the parent's env and in the env of the `session-bridge operator ask` process: it does NOT repair it. Fork 1 read 0 and wrote 34,916; fork 2 read 33,926 (a first-fork miss, then a hit). Whether the variable reaches the fork at all is unknown: the bridge builds the fork's env.

**Where to look:** `session-bridge/mcp-server/src/ask.rs` `fork_argv` (`claude -p --resume <id> --fork-session --no-session-persistence --permission-mode dontAsk --allowedTools Read,Grep,Glob --strict-mcp-config --setting-sources ""`). Candidates, to test, not verified: `--allowedTools Read,Grep,Glob` changes the fork's deferred-tool set against the parent's; `--strict-mcp-config` or `--setting-sources ""` changes the prefix once the parent holds deferred tools; the resume rebuilds the list from the transcript's `tool_reference` blocks in another order.

**Expected (the operator, 2026-12-14):** a fork of a session reads the parent's cache (cache_read at least 90 % of the parent's context, as in the text-only spike), whatever tools the parent loaded.

**Done when:** `node scripts/oracle-measure.ts <repo> --max-usd 3` on overseer branch `oracle` (or a text-plus-`ToolSearch` parent of 80 k tokens) exits 0: both forks read at least 90 % of the parent's context.

**Evidence:** overseer box `overseer/design`, entry `2026-12-13-oracle-measurement-no-go-fork-cacheread-0-and-23533-of-a`; the earlier bug `2026-12-13-session-bridge-ask-a-claude-fork-with-no-model-runs-on-haiku` (fixed in 4fec2471) is the model-name cause of the same symptom.

**Findings 2026-12-14 (second session; OBSERVED unless marked):**

- **The two forks differ from the real parent in two features that my emulations never had.** Real transcripts in `~/.config/overseer/claude/projects/-home-marius--config-overseer-claude-agent-cwd-73bba23fcb6d/`: the parent `22fff2cf-…` sent system blocks `[94, 2025, 8326]` (split at char 2027, before "When you use a pronoun") and a last tool `advisor` (`advisor_20260301`, `defer_loading: true`, model opus-5-5). The bridge fork `b274bc80-…` sent `[94, 10353]` (the same text in one block) and no `advisor`. The other real parents (`8edbe475-…`, `8847949c-…`) show the same split and `advisor`.
- **Why the text is the same:** `claude --help` documents `--system-prompt-snapshot <on|off>` (default on): the system prompt is recorded on the first request and replayed verbatim on resume. The replay gives the text, not the block split.
- **Emulations hit the cache.** Settings-free CLI parents (haiku) and SDK parents with the brain's options (`settingSources: []`, inline `settings`, preset + the real 1988-char append, the codescout MCP server, the codescout-companion plugin; haiku and opus) forked with the bridge argv read 87 to 99 % of the context (cache_read 21,223 of 24,368 on opus; 31,482 of 34,960 on haiku with the real append and plugin). Their system prompt stays `[94, N]` in parent and fork, and neither has `advisor`.
- **So the cause sits in what the real parent has and the emulations lack.** The emulations ran on the `albert` profile, which authenticates with `CLAUDE_CODE_OAUTH_TOKEN` (scope `user:inference` only; the debug log says "Missing user:mcp_servers scope"). The overseer brain runs on its own stored login (`brainEnv` drops the token and sets `CLAUDE_CONFIG_DIR`). The advisor tool and the split system prompt are most likely account features of a full login. NOT verified.
- **Flags measured (settings-free parents, clean runs):** `--permission-mode dontAsk` costs nothing; `--allowedTools Read,Grep,Glob` adds `Glob` and `Grep` to the fork's tool list and costs about 4.4 k tokens written; `--strict-mcp-config` and `--setting-sources ""` cost nothing when the parent has none. With a parent that loads settings (an interactive session), `--setting-sources ""` and `--strict-mcp-config` each end the shared prefix after the system prompt (cache_read 22 to 27 k of 64 k).
- **`cache_read 0` also happens at random:** the same configuration gave 0 (W2) and 26,517 (X2) on haiku. A single 0 is not evidence for a flag.
- **Next test (needs the overseer login):** a small parent and forks on `CLAUDE_CONFIG_DIR=~/.config/overseer/claude`, comparing the shapes with `--exclude-dynamic-system-prompt-sections`, `--system-prompt-snapshot off` and the bridge argv; then the acceptance command.

**Findings 2026-12-14 (third session; OBSERVED, scripts and logs in the session scratchpad, not in the repository):**

- **Overseer login reproduced the parent's features.** An Agent SDK parent with the brain's options on `CLAUDE_CONFIG_DIR=~/.config/overseer/claude` (the `albert` token dropped) sends system blocks `[94, 2025, N]` and `advisor`. The client debug log says only `[AdvisorTool] Server-side tool enabled with claude-opus-5-5 as the advisor model`. No settings file of any profile, and no environment variable, names `advisor`. The model never called it (0 `advisor_tool_result`). It matters only as the last tool of the cached prefix.
- **Haiku forks hit; opus forks miss.** With the bridge argv, the forks of a haiku parent keep the parent's layout and `advisor` and read about 92 % (38,273 of 41.8 k). The forks of an opus parent read 23,577 tokens (about 50 %) and write 17 k.
- **Opus fork vs parent, same run (tool lists):** parent `…search_by_description, symbols, DeferredToolPlaceholder, tree, advisor`; fork `…search_by_description, tree, DeferredToolPlaceholder, symbols, advisor`. The two tools that the parent loaded with `ToolSearch` swap places. The real transcripts show the same swap (parent `22fff2cf-…`: `symbols, DeferredToolPlaceholder, tree, advisor`; fork `b274bc80-…`: `tree, DeferredToolPlaceholder, symbols`). The first differing tool ends the shared prefix, which fits the 23.5 k that opus forks read.
- **`ANTHROPIC_BASE_URL` is a second way to miss, not the cause in the real flow.** A fork with `ANTHROPIC_BASE_URL=http://localhost:8082` (llm-proxy) loses the system block split and `advisor` (`[94, 13003]`, cache_read 0 then 34,831). `https://api.anthropic.com` does not change the shape. In the real flow, a wrapper that I put in `SESSION_BRIDGE_CLAUDE_BIN` showed that the bridge hands the fork no `ANTHROPIC_BASE_URL`, no API key and no token. So the real fork's lost split and `advisor` are NOT explained yet.
- **Not the cause:** `CLAUDE_AGENT_SDK_VERSION` in the fork's environment; `--model` on the fork; `ENABLE_TOOL_SEARCH=false` (fork 1 still reads 0); the order of the loaded tools (a parent that loads no deferred tool has the same tool list as its fork, and the fork still misses); `thinking.display` (`updates` in the SDK parent, `omitted` in the fork: the fork misses with the parent set to `omitted`, and hits with the same client). An earlier line of this entry said that the client version was not the cause; that was a wrong reading of single runs (see the next section).
- **Acceptance command, run 2026-12-14:** `no-go`, shares `[0, 0.2756]`, priming 0.99 USD.
- **Next:** find why a resume orders the loaded tools differently from the parent (the client rebuilds the list from the `tool_reference` blocks of the transcript), and why the real fork has no split and no `advisor`. A fix in `fork_argv` is not known yet.

**Root cause and fix 2026-12-14 (OBSERVED on raw request bodies, `OTEL_LOG_RAW_API_BODIES=file:<dir>`):**

- **The fork runs another client build than the target.** An Agent SDK session runs the `claude` that its package bundles (here `@anthropic-ai/claude-agent-sdk-linux-x64/claude`, 2.1.332). The bridge started `claude` from PATH (2.1.346). The two builds send other `anthropic-beta` lists (`message-threads-2026-08-12` against `message-threads-2026-12-01`, and `thread` `continue` against `create`). Tools, the system blocks (but the billing header, which changes on every request and carries no `cache_control`) and the first four messages were byte-identical, yet the fork read only the `tools` and `system` floor (23,577 tokens) and rewrote the messages.
- **Measured, opus, same prompt, the fork with the bridge argv:** fork on PATH 2.1.346: cache_read 23,577 of 40,617 (miss). Fork on the SDK's own 2.1.332: 37,167 of 39,660 (93 %), with the parent's `thinking.display` at its default or at `omitted` (no difference).
- **Acceptance, run in the real flow 2026-12-14:** `SESSION_BRIDGE_CLAUDE_BIN` set to the SDK's `claude`: verdict `go`, forks read 88,730 and 90,944 of a 88,732-token context (0.036 and 0.018 USD, against 0.70). With the fixed bridge and no override: verdict `go`, 78,556 and 80,759 of 78,558 (0.033 and 0.016 USD).
- **Fix:** `fork_binary` in `session-bridge/mcp-server/src/ask.rs`: `SESSION_BRIDGE_CLAUDE_BIN` wins, else the program that the target session runs (`target_exe` in `endpoints.rs`: `/proc/<pid>/exe`, read only while the process still matches its registration), else `claude` on PATH as before. A program that is gone (` (deleted)`), a relative path and an interpreter (`node`, `bun`) fall back. Test: `a_fork_runs_the_binary_that_the_target_runs`.
- **Open:** the installed `~/.cargo/bin/session-bridge` is still the old build until a release (`./scripts/release.sh session-bridge`). A target whose program an update removed falls back to PATH, so its fork may still miss. Upstream knows resume cache misses and has no cause or fix for them (anthropics/claude-code issues 42338, 67497, 63930, 88444).

## Closed

Fixed in cf3dd701 and released as session-bridge 0.8.7 (c7d089e3, local, not pushed): a Claude fork runs the program that its target session runs. Acceptance, run 2026-12-14 with the installed 0.8.7 and no override: oracle-measure verdict go, forks read 84,875 and 87,148 of a 84,877-token context (0.035 and 0.018 USD).
