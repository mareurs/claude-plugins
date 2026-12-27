// PreToolUse hook — the write-time checks of one call, in one process.
//
// Each hook entry costs a process start (a shell plus node on Windows, 1-2 s on a VDI), and an edit
// has several checks: worktree-write-guard, constitution-guard, pre-edit-dirty-check and
// principal-stamp. This entry runs them in one process and sends one answer. The checks and their
// scope tests live in core/edit-guards.mjs (`editGuards`), which a Claude Code mod calls too; each
// check keeps its own standalone entry file for its tests and the Codex manifest.
//
// The answer joins what the checks said: every deny reason, every advice text, and the stamped
// input. A check that throws is skipped, so one failure never hides the others (FAIL-OPEN
// CONTRACT in lib.mjs).
import { readInput, emit, isCodexHost } from './lib.mjs';
import { nodeIo } from './io-node.mjs';
import { editGuards } from './core/edit-guards.mjs';

const input = readInput();
if (!input) process.exit(0);

let res = {};
try {
  const io = nodeIo();
  const cwd = input.cwd || process.cwd();
  res = await editGuards({ ...input, cwd }, io);
} catch {
  /* fail open */
}

const out = { hookEventName: 'PreToolUse' };
if (res.deny) {
  out.permissionDecision = 'deny';
  out.permissionDecisionReason = res.deny;
}
if (res.context) out.additionalContext = res.context;
// Never beside a deny: Codex drops the whole answer then, and runs the call that was refused.
if (res.updatedInput && !res.deny) {
  out.updatedInput = res.updatedInput;
  // Codex drops an updatedInput without `allow`, and its own approval still runs after an `allow`.
  // In Claude Code `allow` approves the call: see core/edit-guards.mjs.
  if (isCodexHost()) out.permissionDecision = 'allow';
}
if (Object.keys(out).length > 1) emit({ hookSpecificOutput: out });
process.exit(0);
