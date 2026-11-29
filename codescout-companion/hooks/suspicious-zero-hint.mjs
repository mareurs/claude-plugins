// PostToolUse hook — when a line-oriented search returns nothing AND its
// selector encodes an assumption about line structure, say so.
//
// `grep`, `awk` and `sed` match LINE BY LINE: a phrase that wraps across a newline cannot match
// however present the text is, and the zero reads as "not present" when it means "the selector could
// not express the target" (codescout IC-18). The rules, the limits and the measurements behind them
// live in core/post-tool.mjs (`zeroHintContext`), which a Claude Code mod calls too; this entry
// reads stdin and prints the advisory.
import { readInput, contextPostToolUse } from './lib.mjs';
import { nodeIo } from './io-node.mjs';
import { zeroHintContext } from './core/post-tool.mjs';

const input = readInput();
if (!input) process.exit(0);

// Fail open: a hook that throws must exit 0 with no output.
try {
  const text = await zeroHintContext({ ...input, cwd: input.cwd || process.cwd() }, nodeIo());
  if (text) contextPostToolUse(text);
} catch {
  /* fail open */
}
process.exit(0);
