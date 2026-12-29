---
kind: entry
status: done
title: 'codescout warns repo_name_unconfirmed for claude-plugins: the repo name is not confirmed'
closed: 2026-12-29
created: 2026-12-23
entry_kind: residual
log:
- '2026-12-23 open created codescout:168eeee2-0dad-42e3-b499-e332aecc7bf6'
- '2026-12-29 open -> done codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
source: codex exec check of the codescout MCP server, 2026-12-23
status_since: 2026-12-29
topics:
- plugins
---

**What is open:** `workspace` activate of claude-plugins, seen in a `codex exec` run of 2026-12-23, answered `repo_name_unconfirmed: Ask the user to confirm or edit the repo name claude-plugins, then run codescout onboard --repo-name <name>; the command writes the committed file` (the rest of the line was cut in the read). Not run.

**Done when:** the operator confirms the name, `codescout onboard --repo-name <name>` has run, its file is committed, and activate gives no such warning.

**From:** the Codex setup of 2026-12-23

## Now

2026-12-29: `.codescout/repo.toml` exists on the Linux workstation (`name = "claude-plugins"`) and `activate` prints no warning there. The file is git-ignored (`git check-ignore` names it), so another clone still gets the warning. Left: un-ignore it and commit it, or say that each clone confirms its own name.

## Closed

a5c58769 commits `.codescout/repo.toml` (`name = "claude-plugins"`, the name of the GitHub repository; the file is on this workstation since 2026-11-14), so every clone has it. `activate` gives no warning (checked 2026-12-29).
