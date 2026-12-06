---
kind: entry
status: open
title: 'companion mod: no liveness stamp and no subagent cwd in Claude Code'
created: 2026-11-28
entry_kind: bug
log:
- '2026-11-28 open created codescout:9cdd7e7e-6106-4e24-ae0b-afe592be19bb'
status_since: 2026-11-28
---

**Open consequences of running the cores in the mod (tool-call-mods branch, final review; both accepted for the merge, to be measured later).**
1. `refreshLivenessStamp` never stamps in Claude Code: `io.pid` is undefined in a mod, so the ancestry set is empty and codescout's `hook_at` instrumentation goes quiet there. It still lists and reads every rendezvous JSON on every codescout call. Either skip the work when the ancestry is empty or find the Claude pid (for example through `$.session.info`) and stamp.
2. `toHookInput` uses `$.session.cwd()` also for subagent calls: a worktree-isolated subagent gets the main session's cwd. It affects the dirty check's project root, the constitution `--project` and the worktree-write guard. Measure `$.agent.list()` `AgentInfo.cwd` and use it for calls that carry `agentId`.
3. principal-stamp is dormant in the mod (the envelope has no permission mode; the mod forces `permission_mode: 'auto'`): codescout re-delivers its guide about twice per dispatch. Measure whether an `agent.spawn` hook reaches a user-tier mod and carries `permissionMode` per agent; then record agentId -> mode and stamp when it is not auto.

**2026-12-06, item 2 fixed and verified.** `AgentInfo.cwd` exists in Claude Code 2.1.337. `toHookInput` already joins the agent through `$.agent.list()` for its type, and now also takes `info.cwd` as the call's `cwd` (a failed or empty lookup keeps the session cwd). The test 'a worktree subagent is judged by its own cwd, not the session cwd' fails without the line and passes with it (mod suite 181 pass): a subagent in a pending linked worktree gets WORKTREE WRITE BLOCKED naming its worktree, the main agent in the main checkout does not. Not measured live with a real `isolation: worktree` subagent. Items 1 (liveness stamp: `io.pid` undefined in the mod) and 3 (principal-stamp dormant: no permission mode in the envelope) stay open.
