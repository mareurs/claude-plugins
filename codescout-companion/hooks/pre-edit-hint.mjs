// PreToolUse hook on mcp__codescout__edit_code — emit a recon-for-shape-changes
// pointer on the first shape-changing edit this session (dedup via
// .buddy/<sid>/hint-emitted-recon-edit). Port of pre-edit-hint.sh.
//
// The decision is a function, so pre-edit-guards.mjs can run it in its own process; this file
// keeps its standalone entry for its tests and the Codex manifest.
import { readInput, detectFor, emitSkillHint, skillHintText, isMain } from './lib.mjs';

const TOPIC = 'recon-edit';
const HINT =
  "Before this shape-changing edit (edit_code): if the change touches struct fields, function signatures, or API contracts not yet scouted this session, call Skill('codescout-companion:reconnaissance') first to capture friction and wins.";

// Returns the hint text on the first call of a session, null otherwise (no codescout, no session,
// already shown).
export function preEditHintContext(input) {
  if (!input) return null;
  const cwd = input.cwd || '';
  if (detectFor(cwd).HAS_CODESCOUT === 'false') return null;
  return skillHintText(cwd, input.session_id || '', TOPIC, HINT);
}

// Standalone run: stdin in, advice JSON ({} when there is nothing to say) out.
if (isMain(import.meta.url)) {
  const input = readInput();
  if (input) {
    const cwd = input.cwd || '';
    if (detectFor(cwd).HAS_CODESCOUT !== 'false') emitSkillHint(cwd, input.session_id || '', TOPIC, HINT);
  }
  process.exit(0);
}
