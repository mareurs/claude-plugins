// PreToolUse hook — deny worktree-ambiguous git mutations from Bash.
// Port of git-worktree-guard.sh. Each Bash call spawns a fresh shell from CC's
// frozen PWD; a bare destructive git verb lands on whatever branch PWD points
// at, not the worktree the agent thinks they're in. Fires only when the repo
// has ≥2 worktrees (single-worktree carve-out).
//
// Detection is per-COMMAND, not per-string. The four original regexes ran over
// the whole command as one flat blob, which failed in both directions from one
// root: a heredoc body containing `git commit` was blocked (its content is data,
// not syntax), and — worse — any substring matching the `git -C <path> <verb>`
// escape exited the hook 0 for the ENTIRE call, so a bare `git commit` alongside
// it ran unguarded. A mere mention inside an `echo` string was enough to disarm
// the guard. See docs/issues/archive/2026-09-01-worktree-guard-scans-the-whole-command-
// so-a-heredoc-blocks-and-a-mention-disarms.md
//
// The decision is `worktreeDenyReason` in core/pre-tool.mjs (shared with pre-tool-guard.mjs and a Claude Code
// mod). This entry is the standalone run (the Codex manifest and the per-guard tests): stdin in,
// deny JSON out.
import { readInput, denyPreToolUse } from './lib.mjs';
import { nodeIo } from './io-node.mjs';
import { worktreeDenyReason } from './core/pre-tool.mjs';

// Fail open: a hook that throws must exit 0 with no output (a non-zero exit is a deny on Copilot CLI).
try {
  const reason = await worktreeDenyReason(readInput(), nodeIo());
  if (reason) denyPreToolUse(reason);
} catch {
  /* fail open */
}
process.exit(0);
