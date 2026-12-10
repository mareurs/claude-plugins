---
kind: entry
status: fixed
title: 'companion mod: no liveness stamp and no subagent cwd in Claude Code'
closed: 2026-12-08
created: 2026-11-28
entry_kind: bug
log:
- '2026-11-28 open created codescout:9cdd7e7e-6106-4e24-ae0b-afe592be19bb'
- '2026-12-08 edited:severity codescout:7e1e8036-5985-4b9b-8ddd-1812f9cf971c'
- '2026-12-08 open -> fixed codescout:anonymous'
severity: low
status_since: 2026-12-08
---

**Open consequences of running the cores in the mod (tool-call-mods branch, final review; both accepted for the merge, to be measured later).**
1. `refreshLivenessStamp` never stamps in Claude Code: `io.pid` is undefined in a mod, so the ancestry set is empty and codescout's `hook_at` instrumentation goes quiet there. It still lists and reads every rendezvous JSON on every codescout call. Either skip the work when the ancestry is empty or find the Claude pid (for example through `$.session.info`) and stamp.
2. `toHookInput` uses `$.session.cwd()` also for subagent calls: a worktree-isolated subagent gets the main session's cwd. It affects the dirty check's project root, the constitution `--project` and the worktree-write guard. Measure `$.agent.list()` `AgentInfo.cwd` and use it for calls that carry `agentId`.
3. principal-stamp is dormant in the mod (the envelope has no permission mode; the mod forces `permission_mode: 'auto'`): codescout re-delivers its guide about twice per dispatch. Measure whether an `agent.spawn` hook reaches a user-tier mod and carries `permissionMode` per agent; then record agentId -> mode and stamp when it is not auto.

**2026-12-06, item 2 fixed and verified.** `AgentInfo.cwd` exists in Claude Code 2.1.337. `toHookInput` already joins the agent through `$.agent.list()` for its type, and now also takes `info.cwd` as the call's `cwd` (a failed or empty lookup keeps the session cwd). The test 'a worktree subagent is judged by its own cwd, not the session cwd' fails without the line and passes with it (mod suite 181 pass): a subagent in a pending linked worktree gets WORKTREE WRITE BLOCKED naming its worktree, the main agent in the main checkout does not. Not measured live with a real `isolation: worktree` subagent. Items 1 (liveness stamp: `io.pid` undefined in the mod) and 3 (principal-stamp dormant: no permission mode in the envelope) stay open.

**2026-12-06, item 1 fixed and verified; item 3 measured on paper only.** `refreshLivenessStamp` now computes the ancestry before it touches the rendezvous folder and returns when the ancestry is empty (a mod has no `io.pid`), so a mod no longer lists and reads every rendezvous JSON on each codescout call. Test 'refreshLivenessStamp: without a pid it lists and reads nothing' fails before the change and passes after it (core suites lib-core, hot-path, post-tool: 103 pass; mod suite 181 pass). The stamp itself is still not written in Claude Code; finding the Claude pid (for example through `$.session.info`) is the other half of item 1 and stays open.

Item 3, facts from the 2.1.337 types: `AgentSpawnInput` carries `permissionMode`, `AgentSpawnResult` carries `agentId`, and `AgentInfo` carries neither a mode nor a cwd of the permission kind. So a mod could record agentId -> mode in an `agent.spawn` hook (read the mode from the input, the id from `await next(e)`) and set `permission_mode` per call. Not done: stamping a call in a non-auto session rewrites the codescout input, which changes every subagent call, so it needs a live measurement that a user-tier mod receives `agent.spawn` and that the server accepts the stamp.

## Resolution

- Claude Code reads `CLAUDE_PID` from the plugin host and matches both the slot's parent PID and the current session ID. It scans at most once per minute for that scope and atomically refreshes only already-stamped slots. The fixture confirms that other slots and the current slot's session and source fields stay intact.
- The worktree current-directory fix is already in `3e48444e`. Subagent attribution is supplied by the call record introduced in `5a1af4b7`: the mod writes it under the tool-use ID and the CodeScout server resolves it from MCP metadata. This supplies the principal without changing the model's MCP arguments.
- Core, Claude mod and OpenCode adapter tests passed. An isolated Claude Code host probe verified the host PID, rename and timestamp refresh against a fixture slot. The separate end-to-end attempt with a real MCP server required a login, so that attempt did not exercise the full reply path.

## Fix provenance

- **SHA:** d743dc234343f783e8cc332e0138e4bf04f4855c (main)
- **patch-id:** 741e4b393b068892930866e94dc6744e1b708762

## Closed

The Claude mod refreshes the current session's rendezvous stamp using the host PID. Existing changes supply the subagent cwd and record its principal by tool-use ID. The mod, shared-core and adapter tests verified the current paths.
