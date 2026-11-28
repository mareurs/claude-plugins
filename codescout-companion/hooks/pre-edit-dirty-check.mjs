// PreToolUse hook — warn before editing a file that carries uncommitted changes that no edit
// through this hook accounts for. Why, and what it does not cover: core/edit-guards.mjs, which
// holds the check; this file is the Node entry. It warns; it never denies. Fail-open: exit 0.
import { readInput, contextPreToolUse, isMain } from './lib.mjs';
import { nodeIo } from './io-node.mjs';
import { dirtyCheckContext as core } from './core/edit-guards.mjs';

// Returns the advisory text, or null for no advice. It records the file as seen, so it speaks
// once per file.
export const dirtyCheckContext = (input) =>
  core(input && { ...input, cwd: input.cwd || process.cwd() }, nodeIo());

// Standalone run (the hook entry in the Codex manifest and the tests): stdin in, advice JSON out.
if (isMain(import.meta.url)) {
  let text = null;
  try {
    text = await dirtyCheckContext(readInput());
  } catch {
    /* fail open */
  }
  if (text) contextPreToolUse(text);
  process.exit(0);
}
