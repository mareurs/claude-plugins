---
kind: tracker
status: active
title: Passover — codemode profile session (code-status, session-bridge 0.5.0, codemode box) — 2026-11-29
tags:
- passover
topic: codemode-profile-session
time_scope: dated:2026-11-29
branch: main
origin_session_id: eac98f85-e112-4de3-a572-c77c448636b6
---

# Passover — codemode profile session — 2026-11-29

## State

The session `claude-plugins-d2` (profile `~/.claude-codemode`, Sonnet 5.5) built the `code-status` plugin and reworked `session-bridge`. `session-bridge` 0.5.0 is released **locally** (commit `08dc0758`, nothing pushed). `code-status` 0.1.0 is **not** released through `release.sh`. The box `codemode` holds what was verified about Code Mode.

Updated 2026-11-30 by session `4aeeff76` (`claude-plugins-b9`, same profile):
- The open question is closed: Code Mode proper runs here (a `REPL` tool exists on Sonnet 5.5 with the variable set). `tools.list()` inside a script does not name `REPL`, so the tool list cannot show it. `claude -p` does not start it from the profile settings. The cause of the missing `REPL` in the first session is not settled (box `codemode`, the entries of 2026-11-29).
- `researcher` works: one report was fetched through a Haiku subagent.
- The companion redirect now answers every Bash call, and a REPL script's Read, Write and Edit on any path (commits `4c961637`, `74030e9c` and, by session `87b3af9e`, `ede0f7ef`, `8c64e32e`). A script's `$` reads text; it cannot see a failed command's exit code or stderr (bug filed in the bugs box).
- The branch `master` is gone: it was merged into `main` and deleted on 2026-11-30 at the owner's request. Nothing is pushed and the owner asked that nobody push.
- `release.sh` is on hold: the owner said new commits are coming.

## Next actions

1. Read this doc, then **VERIFY**: `git status -sb`, `git log --oneline -8` (the branch is `main`), `./scripts/check-profile-parity.sh`. On 2026-11-30 it reported `STALE: codescout-companion in Codex at 1.24.0` (cache differs at `hooks/lib.mjs`); `codescout-companion` 1.25.0 was released locally since, so re-run it before acting on that line. Peers commit to this checkout, so HEAD moves.
2. Release `code-status` only when the owner lifts the hold: `NO_PUSH=1 ./scripts/release.sh code-status 0.2.0` with a clean tree (about 10 minutes; do not edit the repo while it runs). The roster in `.env` lists `~/.claude-codemode`. Do not push.
3. Open leads, box `codemode`: the question with the unverified third-party claims (2.1.323, 2.1.327, an `ask` rule for `REPL`, hooks on `REPL`): read the official pages whole, then test in a throwaway profile.
4. Not done: a rule for agents about a script's `$` (text, `@cmd_*` handles, `run_command` direct for the exit code), to put in `tool.describe` or `prompt.compose`. Test it first with a fresh subagent.
5. Ask the user before: any `git push`; closing the friction `2026-11-29-session-bridge-an-addressed-notice-reaches-only-the-model-s` (it is not our entry).

## Working state

- Branch `main` (`master` was merged into it and deleted), no uncommitted work of this session. `main` tracks `origin/main` and is about 500 commits ahead of it; nothing is pushed.
- Backups of profile files, in the session scratchpad of `eac98f85` (`/tmp/claude-1000/-home-marius-work-claude-claude-plugins/eac98f85-e112-4de3-a572-c77c448636b6/scratchpad/`; a reboot may clear it): `codemode-installed_plugins.before.json`, `stef-installed_plugins.before.json`, `codemode-claude.json.before`, `codemode-settings.json.before`. In `~/.claude-codemode/` itself: `settings.json.bak-20261129` and `settings.json.bak-20261129-plugindirs`.
- Peers alive in this repo on 2026-11-30: `claude-plugins-1c` (`87b3af9e`, REPL file calls, auto-update design) and `claude-plugins-0c` (`8c541498`, the scratch pointer).
- After a `session-bridge` update every session needs `/mcp` reconnect (or a cold restart) before it uses the new `serve`.
- `CLAUDE_CODE_PLUGIN_DIRS` was tried and removed from `~/.claude-codemode/settings.json`: the engine then writes an untracked `codescout-companion/tsconfig.json` into the repo, and no reload followed an edit. An installed plugin whose marketplace is a folder is read from that folder; `/reload-plugins` re-reads it.

## Anti-goals

- Do not remove the `statusline` plugin: it is installed in `~/.claude`, `~/.claude-sdd`, `~/.claude-kat`. It is marked superseded in README and marketplace instead.
- Do not write the raw `cc-socks` protocol into the bridge. `SendMessage(to="uds:<path>")` with the `uds=` of a `list_sessions` row is the way to reach an idle Claude Code session; the skill test pins that `ListAgents` and `cc-socks` stay out of the skill.
- Do not run `release.sh` while the parity check fails, and do not touch the `sdd` pins of `~/.claude-stef` again (repointed to 3.0.3 on 2026-11-29, backup above).
- Keep "code mode" (the profile) apart from Code Mode proper (scripts and `REPL`): `code-status`, `ui.render` and `sec-default` belong to the mods API.
- Do not commit `codescout-companion/tsconfig.json`: the engine writes it into a plugin folder it loads.

## Open threads

- Not filed: `workspace(status)` of codescout shows no branch or worktree; `list_sessions` lists the caller's own row with a `uds=` that `SendMessage` refuses.
- After the last `/reload-plugins` the tools `mcp__plugin-authoring__scan_secrets` and `WebFetch` disappeared, the MCP server `plugin-authoring` showed as disconnected, and an agent type `web-fetch` appeared. Cause not investigated.
- Whether `cc-plugin-sec-default`'s `deny` follows the organization policy or Code Mode: run the same probe in `~/.claude-stef` (same account, no variable). See box `codemode`.

## Pointers

- Box `codemode` (`codescout box codemode`), box `knowledge-log/claude-mod-session-log`, bugs box.
- Commits: `session-bridge` `08dc0758` (0.5.0), `92628f8b` (`uds=`), `02d09ed4` (caller fix), `66c6aeea` (reply hint), `1aba921b`; `code-status` `cdc9f46f`; box `f0cc8405`…`cf8f5dbe`.
- Transcript: `~/.claude-codemode/projects/-home-marius-work-claude-claude-plugins/eac98f85-e112-4de3-a572-c77c448636b6.jsonl`; state `.buddy/eac98f85-e112-4de3-a572-c77c448636b6/`.
