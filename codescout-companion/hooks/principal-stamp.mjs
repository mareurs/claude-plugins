// PreToolUse hook — stamp the calling principal onto codescout tool arguments, so the server can
// tell a subagent from its parent. No permissionDecision (pre-edit-guards.mjs, the entry that Codex
// runs, adds the one Codex needs), and nothing in auto mode: the reasons are in
// core/edit-guards.mjs, which holds the logic; this file is the Node entry.
import { readInput, emit, isMain } from './lib.mjs';
import { nodeIo } from './io-node.mjs';
import { principalStampInput as core } from './core/edit-guards.mjs';

// Returns the tool input with the principal added, or null for no change.
export const principalStampInput = (input) => core(input, nodeIo());

// Standalone run (the hook entry in the Codex manifest and the tests): stdin in, rewrite JSON out.
if (isMain(import.meta.url)) {
  let updated = null;
  try {
    updated = await principalStampInput(readInput());
  } catch {
    /* fail open */
  }
  if (updated) emit({ hookSpecificOutput: { hookEventName: 'PreToolUse', updatedInput: updated } });
  process.exit(0);
}
