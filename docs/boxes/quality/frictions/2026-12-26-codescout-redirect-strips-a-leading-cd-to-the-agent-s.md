---
kind: entry
status: inbox
title: codescout-redirect strips a leading cd to the agent's worktree and runs the native Bash command in the main checkout
created: 2026-12-26
entry_kind: friction
log:
- '2026-12-26 inbox created codescout:dccb64c1-06b5-49a7-8584-974c28ba712f'
severity: med
status_since: 2026-12-26
---

**Symptom:** a subagent in a linked worktree, before its first `workspace(activate)`, ran native Bash `cd <worktree> && git merge --ff-only <sha> 2>&1 | tail -2; ...`. The redirect answered with `run_command(command="git merge ...")`: the `cd` was gone and the command ran in the MAIN checkout. The merge was a no-op there only because main already held the commit.

**Cost:** a write command aimed at a worktree reached the main checkout, and nothing in the answer said which root it used.

**Fix idea:** pass the directory of the stripped `cd` as `workspace`/`cwd`, or leave the command whole; name the root in the redirect line.

**Promoted from:** scratch box of session dccb64c1-06b5-49a7-8584-974c28ba712f, entry 2026-12-26-codescout-redirect-strips-a-leading-cd-to-the-agent-s
