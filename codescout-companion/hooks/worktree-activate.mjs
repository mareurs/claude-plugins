// PostToolUse hook — after EnterWorktree: inject workspace guidance, create the
// .cs-worktree-pending marker (blocks writes until workspace()), write the
// codescout-active marker, and best-effort symlink .codescout/ into the worktree.
// Port of worktree-activate.sh. No-op if codescout is not configured. The work lives in
// core/post-tool.mjs (`worktreeActivateContext`), which a Claude Code mod calls too; this entry
// reads stdin and prints the guidance.
import { readInput, contextPostToolUse } from './lib.mjs';
import { nodeIo } from './io-node.mjs';
import { detectFacts } from './core/lib-core.mjs';
import { worktreeActivateContext } from './core/post-tool.mjs';

const input = readInput();
if (!input) process.exit(0);

// Fail open: a hook that throws must exit 0 with no output.
try {
  const io = nodeIo();
  // CWD here is the ORIGINAL project (before the worktree switch).
  const cwd = input.cwd || '';
  const text = await worktreeActivateContext(input, io, () => detectFacts(cwd || process.cwd(), io));
  if (text) contextPostToolUse(text);
} catch {
  /* fail open */
}
process.exit(0);
