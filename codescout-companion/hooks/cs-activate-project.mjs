// PostToolUse hook — after a codescout workspace/activate_project call:
//   1. write the session-scoped codescout-active marker (statusline truth)
//   2. delete the .cs-worktree-pending marker (unblocks write tools) + confirm
// Port of cs-activate-project.sh. The work lives in core/post-tool.mjs (`activateProjectContext`),
// which a Claude Code mod calls too; this entry reads stdin and prints the confirmation.
import { readInput, contextPostToolUse } from './lib.mjs';
import { nodeIo } from './io-node.mjs';
import { activateProjectContext } from './core/post-tool.mjs';

const input = readInput();
if (!input) process.exit(0);

// Fail open: a hook that throws must exit 0 with no output.
try {
  const text = await activateProjectContext(input, nodeIo());
  if (text) contextPostToolUse(text);
} catch {
  /* fail open */
}
process.exit(0);
