// PreToolUse hook on mcp__codescout__edit_code — emit a recon-for-shape-changes
// pointer on the first shape-changing edit this session (dedup via
// .buddy/<sid>/hint-emitted-recon-edit). Port of pre-edit-hint.sh.
//
// The decision lives in core/edit-guards.mjs; this file keeps its standalone entry for its tests
// and the Codex manifest.
import { readInput, emit, contextPreToolUse, isMain } from './lib.mjs';
import { nodeIo } from './io-node.mjs';
import { detectFacts } from './core/lib-core.mjs';
import { preEditHintContext as core } from './core/edit-guards.mjs';

// Returns the hint text on the first call of a session, null otherwise (no codescout, no
// session, already shown).
export async function preEditHintContext(input) {
  if (!input) return null;
  const io = nodeIo();
  return core(input, await detectFacts(input.cwd || '', io), io);
}

// Standalone run: stdin in, advice JSON ({} when there is nothing to say) out; nothing without
// codescout.
if (isMain(import.meta.url)) {
  const input = readInput();
  if (input) {
    try {
      const io = nodeIo();
      const facts = await detectFacts(input.cwd || '', io);
      if (facts.HAS_CODESCOUT !== 'false') {
        const text = await core(input, facts, io);
        if (text === null) emit({});
        else contextPreToolUse(text);
      }
    } catch {
      /* fail open */
    }
  }
  process.exit(0);
}
