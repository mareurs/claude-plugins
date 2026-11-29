// PreToolUse hook — block codescout write tools when in a worktree without
// workspace() having been called. Port of worktree-write-guard.sh.
// State: .cs-worktree-pending in worktree root (created by worktree-activate, deleted by
// cs-activate-project). The decision lives in core/edit-guards.mjs; this file is the Node entry.
import { readInput, denyPreToolUse, isMain } from './lib.mjs';
import { nodeIo } from './io-node.mjs';
import { worktreeWriteDenyReason as core } from './core/edit-guards.mjs';

// Returns the deny reason, or null to allow.
export const worktreeWriteDenyReason = (input) => core(input, nodeIo());

// Standalone run (the hook entry in the Codex manifest and the tests): stdin in, deny JSON out.
if (isMain(import.meta.url)) {
  let reason = null;
  try {
    reason = await worktreeWriteDenyReason(readInput());
  } catch {
    /* fail open */
  }
  if (reason) denyPreToolUse(reason);
  process.exit(0);
}
