---
kind: entry
status: fixed-verified
title: codescout-redirect strips a leading cd to the agent's worktree and runs the native Bash command in the main checkout
closed: 2026-12-27
created: 2026-12-26
entry_kind: friction
log:
- '2026-12-26 inbox created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
- '2026-12-27 inbox -> fixed-verified codescout:d232d37f-fb13-4d7f-9929-f42d7324dd25'
severity: med
status_since: 2026-12-27
---

**Symptom:** a subagent in a linked worktree, before its first `workspace(activate)`, ran native Bash `cd <worktree> && git merge --ff-only <sha> 2>&1 | tail -2; ...`. The redirect answered with `run_command(command="git merge ...")`: the `cd` was gone and the command ran in the MAIN checkout. The merge was a no-op there only because main already held the commit.

**Cost:** a write command aimed at a worktree reached the main checkout, and nothing in the answer said which root it used.

**Fix idea:** pass the directory of the stripped `cd` as `workspace`/`cwd`, or leave the command whole; name the root in the redirect line.

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-26-codescout-redirect-strips-a-leading-cd-to-the-agent-s

## Closed

**Cause:** not the redirect. Claude Code drops a leading `cd` into the agent's own folder before a hook sees the command, because the native tool runs there already. codescout ran it in the session's project. So every Bash, Grep and Glob of a worktree subagent went to the main checkout until the subagent activated its worktree, with or without a `cd` (25 agents, 113 Bash calls since 2026-12-13).

**Fixed:** claude-plugins merge d10005da and 24ac8e85: the redirected command starts with `cd <folder> || exit 1; `, a search takes the folder as its path, and a refusal repeats the command with the `cd`. Seen live with Agent isolation "worktree": the file was made in the worktree. The first version passed its tests and failed the live run, because `$.session.cwd()` inside a subagent's call is the subagent's folder.

**Limit:** the mod keeps the project a subagent activated in memory. After a plugin reload a subagent that works in a project other than its own folder runs in its own folder until it activates again; the note of each call shows the `cd`.
