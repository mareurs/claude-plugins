---
kind: entry
status: fixed-verified
title: After EnterWorktree the companion hook tells the agent to activate another session's worktree
closed: 2026-12-29
created: 2026-12-20
entry_kind: friction
friction_kind: other
log:
- '2026-12-20 inbox created codescout:ed4fc7b4-ee55-4681-b51b-c8fc01684e32'
- '2026-12-23 inbox -> fixing codescout:1dc07a26-147e-42aa-b3b1-9be0e2cfda7b'
- '2026-12-29 fixing -> fixed-verified codescout:e617abb0-2813-43ef-9fc7-99fef57f2ad2'
severity: low
status_since: 2026-12-29
tool: EnterWorktree
---

The hook that runs after EnterWorktree said to call workspace(action="activate") on the worktree batched-worktree-20261124 and that the MCP write tools stay blocked until then. The session had entered box-template-bundles-20261124. The named worktree belongs to a peer session (branch feat/batched-worktree-20261124). A session that follows the text writes into the peer worktree. The agent activated the worktree it had entered, with read_only=false: the first activation came back read-only (a foreign root opens read-only by default), which would have blocked every subagent edit. Expected: the hook names the path that EnterWorktree returned, and says that a foreign root opens read-only unless read_only=false is given.

**Moved from:** codescout `quality/frictions` entry `2026-11-24-after-enterworktree-the-companion-hook-tells-the-agent-to` (2026-12-20): the text or hook named here lives in this repository.

## Root cause (reproduced 2026-12-23)

`worktreeActivateContext` (`codescout-companion/hooks/core/post-tool.mjs:252`) reads `tool_response.worktree_path || tool_response.path`. The four EnterWorktree and ExitWorktree results in the transcripts since 2026-12-10 (Claude Code 2.1.340 to 2.1.347) all carry `worktreePath`. So the named path is never read, and the fallback takes the newest linked worktree by mtime.

Reproduced with two worktrees, `mine` (entered) and `peer` (newer): a response with `worktreePath` = `mine` gives `Call workspace(action="activate", path=".../peer")`; the same response with `worktree_path` gives `.../mine`. The codescout-active marker and `.cs-worktree-pending` go to the wrong worktree by the same path. The fixtures use `worktree_path`, so the tests stay green.

**Fix:** read `worktreePath` first, and change the fixtures to the real field. Add a case with a newer peer worktree.

## Fix provenance

- **SHA:** 37f225223c2aa1f194a7da8804033815329ad64b (main)
- **patch-id:** 4d61cc447a9708370eceae342577483c32fa87a6

The hook reads `worktreePath`; the two guessed names are gone. Test: `post-tool.test.mjs`, "the guidance and both markers name the entered worktree, not a newer worktree of a peer" (red before the change). Not observed in a live EnterWorktree yet: when one names the entered path, close as fixed-verified.

## Closed

Fixed by 37f22522. **Measured live 2026-12-29** (Claude Code 2.1.358, headless, a throwaway repository with two linked worktrees): the session entered `mine`, the older one, and the hook said `workspace(action="activate", path=".../worktrees/mine")`; the old code took the newest, `peer`. The request for a word on `read_only` is moot: `workspace` has no such parameter now.
