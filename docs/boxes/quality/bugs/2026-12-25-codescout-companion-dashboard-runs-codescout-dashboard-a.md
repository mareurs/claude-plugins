---
kind: entry
status: fixed
title: 'codescout-companion: /dashboard runs `codescout dashboard`, a subcommand the default build does not have, and reads config from a hard-coded ~/.claude'
closed: 2026-12-26
created: 2026-12-25
entry_kind: bug
log:
- '2026-12-25 open created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-26 open -> fixed codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
severity: medium
status_since: 2026-12-26
---

**Summary:** the command `codescout-companion/commands/dashboard.md` cannot work with a codescout built with default features, and it names no fix. Every session carries its description.

**Symptom:** `codescout dashboard --help` → `error: unrecognized subcommand 'dashboard'` (codescout 0.15.0 on PATH and in `~/.cargo/bin`). dashboard.md:27 tells the agent to run `<binary> dashboard --project <cwd> [--host <host>] [--port <port>]`.

**Reproduction:** HEAD 6670b914. `codescout dashboard --help`.

**Root cause:** in the codescout checkout `dashboard` is an optional cargo feature and `default = ["remote-embed", "http"]`. dashboard.md:21 also reads `~/.claude/.claude.json` and `~/.claude/settings.json`, against CLAUDE.md § Config Dir Resolution (`${CLAUDE_CONFIG_DIR:-$HOME/.claude}`).

**Evidence:** the two outputs above, run by the coordinator on 2026-12-26.

**Fix:** not made. Either the command says how to get a binary with the feature and resolves the config dir, or the command is removed. The text eval cc-context-miner case-03 requires the old line.

**Tests added:** none.

**Known to the checker:** `scripts/check-codescout-surface.py` holds an exemption for this command; it reports the exemption when the text is gone.

**Resume:** ask the operator whether the dashboard is still wanted in the default build.

## Closed

The operator chose removal on 2026-12-26; done in c2da05d9.
