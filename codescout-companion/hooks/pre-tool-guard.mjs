// PreToolUse hook — enforcer for codescout tool routing. Port of pre-tool-guard.sh.
// Blocks native Bash/Grep/Glob/Read/Edit/Write in favour of codescout tools via
// permissionDecision:deny + a guidance reason. The rules, the texts and the two merged Bash guards
// (worktree-ambiguous git, door-shell hazard) live in core/pre-tool.mjs (`preToolGuard`), which a
// Claude Code mod calls too; this entry reads stdin, hands detection over lazily (the Bash guards
// apply with or without codescout, so detection runs only when they stay silent), and prints the
// answer.
import { readInput, denyPreToolUse, contextPreToolUse } from './lib.mjs';
import { nodeIo } from './io-node.mjs';
import { detectFacts } from './core/lib-core.mjs';
import { norm } from './core/guard-rules.mjs';
import { preToolGuard, sddCleanupGuard } from './core/pre-tool.mjs';

const input = readInput();
if (!input) process.exit(0);

// Fail open: a hook that throws must exit 0 with no output (a non-zero exit is a deny on Copilot CLI).
try {
  const io = nodeIo();
  const sdd = input.tool_name === 'Bash' ? await sddCleanupGuard(input, io).catch(() => ({})) : {};
  const res = sdd.deny ? sdd : await preToolGuard(input, io, () => detectFacts(norm(input.cwd || '') || process.cwd(), io));
  if (res.deny) denyPreToolUse(res.deny);
  else if (res.context) contextPreToolUse(res.context);
} catch {
  /* fail open */
}
process.exit(0);
