// PreToolUse hook — enforce path-scoped constitution rules via a one-time-
// per-session deny. Port of constitution-guard.sh. The decision lives in core/edit-guards.mjs;
// this file is the Node entry. constitution-epoch-bump resets exposure after a compaction.
import { readInput, denyPreToolUse, isMain } from './lib.mjs';
import { nodeIo } from './io-node.mjs';
import { constitutionDenyReason as core } from './core/edit-guards.mjs';

// Returns the deny reason, or null to allow. It records the rules it surfaced, so a rule is
// denied once a session.
export const constitutionDenyReason = (input) =>
  core(input && { ...input, cwd: input.cwd || process.cwd() }, nodeIo());

// Standalone run (the hook entry in the Codex manifest and the tests): stdin in, deny JSON out.
if (isMain(import.meta.url)) {
  let reason = null;
  try {
    reason = await constitutionDenyReason(readInput());
  } catch {
    /* fail open */
  }
  if (reason) denyPreToolUse(reason);
  process.exit(0);
}
