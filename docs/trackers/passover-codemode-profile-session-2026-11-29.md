---
kind: tracker
status: active
title: Passover — codemode profile session (code-status, session-bridge 0.5.0, codemode box) — 2026-11-29
tags:
- passover
topic: codemode-profile-session
time_scope: dated:2026-11-29
branch: master
origin_session_id: eac98f85-e112-4de3-a572-c77c448636b6
---

# Passover — codemode profile session — 2026-11-29

## State

The session `claude-plugins-d2` (profile `~/.claude-codemode`, Sonnet 5.5) built the `code-status` plugin and reworked `session-bridge`. `session-bridge` 0.5.0 is released **locally** (commit `08dc0758`, caches seeded in all 6 profiles and Codex, nothing pushed). `code-status` 0.1.0 is **not** released through `release.sh` yet. The box `codemode` (new template `knowledge`, 5 entries) holds what was verified about Code Mode. One question is open: the profile has `CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1` and both opt-in flags accepted, yet that session had no `REPL` tool. The user restarts in a fresh session to test it (`/model` told them a new session is needed).

## Next actions

1. Read this doc, then **VERIFY**: `git status -sb`, `git log --oneline -8`, `jq -r .version session-bridge/.claude-plugin/plugin.json` (expect 0.5.0), `./scripts/check-profile-parity.sh` (expect OK). Peers commit to this checkout, so HEAD has moved.
2. **Settle the open question** (box `codemode`, entry "Does this session run Code Mode proper…"): in the new session, is there a `REPL` tool (`ToolSearch` query `select:REPL`, or read the tool list)? The profile default model is Sonnet 5.5 (the last `/model` saved it). If no `REPL`: switch with `/model` to Opus 5.5 and look again. Then run `claude --debug` once and grep the log for "Code Mode". File the result: `codescout box codemode add --kind fact …` and close the question with `close <entry> done`.
3. Try `researcher`: the server was added to `~/.claude-codemode/.claude.json` and `mcp__researcher__*` to its `permissions.allow`; the tool `mcp__researcher__research` was in the list, no call made. One `research("test", mode="quick")` shows whether the keys work.
4. Release `code-status`: `NO_PUSH=1 ./scripts/release.sh code-status 0.2.0` with a clean tree (about 10 minutes; do not edit the repo while it runs). The roster in `.env` now lists `~/.claude-codemode`, so its cache gets seeded.
5. Ask the user before: any `git push`; closing the friction `2026-11-29-session-bridge-an-addressed-notice-reaches-only-the-model-s` (the user now sees the notice: `92f1e5e9`, released in 0.5.0; it is not our entry).

## Working state

- Branch master, last head seen `5d24293e`, tree clean at last check. No upstream is configured; nothing was pushed.
- No uncommitted work of this session.
- Backups of profile files, in the session scratchpad `/tmp/claude-1000/-home-marius-work-claude-claude-plugins/eac98f85-e112-4de3-a572-c77c448636b6/scratchpad/`: `codemode-installed_plugins.before.json`, `stef-installed_plugins.before.json`, `codemode-claude.json.before`, `codemode-settings.json.before`.
- Peers alive in this repo: `claude-plugins-57` (albert), `claude-plugins-d6` (kat). A peer just committed `fix(codescout-display): draw cards for calls made inside a REPL script` (`92a035e6`): someone else is working with REPL scripts.
- After a `session-bridge` update every session needs `/mcp` reconnect (or a cold restart) before it uses the new `serve`.

## Anti-goals

- Do not remove the `statusline` plugin: it is installed in `~/.claude`, `~/.claude-sdd`, `~/.claude-kat`. It is marked superseded in README and marketplace instead.
- Do not write the raw `cc-socks` protocol into the bridge. `SendMessage(to="uds:<path>")` with the `uds=` of a `list_sessions` row is the way to reach an idle Claude Code session; the skill test pins that `ListAgents` and `cc-socks` stay out of the skill.
- Do not run `release.sh` while the parity check fails, and do not touch the `sdd` pins of `~/.claude-stef` again (repointed to 3.0.3 on 2026-11-29, backup above).
- Do not read "code mode" as Code Mode proper (scripts and `REPL`) until the open question is settled: what was observed (`code-status`, `ui.render`, `sec-default`) belongs to the mods API.

## Open threads

- Not filed: `workspace(status)` of codescout shows no branch or worktree; `list_sessions` lists the caller's own row with a `uds=` that `SendMessage` refuses.
- After the last `/reload-plugins` the tools `mcp__plugin-authoring__scan_secrets` and `WebFetch` disappeared, the MCP server `plugin-authoring` showed as disconnected, and an agent type `web-fetch` appeared. Cause not investigated.
- Whether `cc-plugin-sec-default`'s `deny` follows the organization policy or Code Mode: run the same probe in `~/.claude-stef` (same account, no variable). See box `codemode`.

## Pointers

- Box `codemode` (`codescout box codemode`), box `claude-mod/scratchpad`, bugs box.
- Commits: `session-bridge` `08dc0758` (0.5.0), `92628f8b` (`uds=`), `02d09ed4` (caller fix), `66c6aeea` (reply hint), `1aba921b`; `code-status` `cdc9f46f`; box `f0cc8405`…`cf8f5dbe`.
- Transcript: `~/.claude-codemode/projects/-home-marius-work-claude-claude-plugins/eac98f85-e112-4de3-a572-c77c448636b6.jsonl`; state `.buddy/eac98f85-e112-4de3-a572-c77c448636b6/`.
