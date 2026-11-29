// PreToolUse hook on Agent — emit a reconnaissance pointer on the first Agent
// dispatch this session (dedup via .buddy/<sid>/hint-emitted-recon).
// Port of pre-task-hint.sh. The decision lives in core/agent-hooks.mjs (`preTaskHintContext`), which a
// Claude Code mod calls too; this entry reads stdin and prints the answer: nothing when codescout is
// absent, `{}` when the hint was shown already, else the hint as context.
import { readInput, emit, contextPreToolUse } from './lib.mjs';
import { nodeIo } from './io-node.mjs';
import { detectFacts } from './core/lib-core.mjs';
import { preTaskHintContext } from './core/agent-hooks.mjs';

const input = readInput();
if (!input) process.exit(0);

// Fail open: a hook that throws must exit 0 with no output.
try {
  const io = nodeIo();
  const cwd = input.cwd || '';
  const hint = await preTaskHintContext(input, io, () => detectFacts(cwd || process.cwd(), io));
  if (typeof hint === 'string') contextPreToolUse(hint);
  else if (hint === null) emit({});
} catch {
  /* fail open */
}
process.exit(0);
