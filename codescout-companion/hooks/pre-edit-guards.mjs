// PreToolUse hook — the write-time checks of one call, in one process.
//
// Each hook entry costs a process start (a shell plus node on Windows, 1-2 s on a VDI), and a
// codescout edit used to start five: worktree-write-guard, constitution-guard,
// pre-edit-dirty-check, principal-stamp and, for edit_code, pre-edit-hint. This entry runs them in
// one and sends one answer. The checks and their scope tests live in core/edit-guards.mjs
// (`editGuards`), which a Claude Code mod calls too; each check keeps its own standalone entry
// file, so its tests and the Codex manifest do not change.
//
// The answer joins what the checks said: every deny reason, every advice text, and the stamped
// input. A check that throws is skipped, so one failure never hides the others (FAIL-OPEN
// CONTRACT in lib.mjs).
import { readInput, emit } from './lib.mjs';
import { nodeIo } from './io-node.mjs';
import { detectFacts } from './core/lib-core.mjs';
import { editGuards } from './core/edit-guards.mjs';

const input = readInput();
if (!input) process.exit(0);

let res = {};
try {
  const io = nodeIo();
  const cwd = input.cwd || process.cwd();
  // Detection reads the big config files and only edit_code needs it: pass it lazily.
  res = await editGuards({ ...input, cwd }, io, () => detectFacts(cwd, io));
} catch {
  /* fail open */
}

const out = { hookEventName: 'PreToolUse' };
if (res.deny) {
  out.permissionDecision = 'deny';
  out.permissionDecisionReason = res.deny;
}
if (res.context) out.additionalContext = res.context;
if (res.updatedInput) out.updatedInput = res.updatedInput;
if (Object.keys(out).length > 1) emit({ hookSpecificOutput: out });
process.exit(0);
