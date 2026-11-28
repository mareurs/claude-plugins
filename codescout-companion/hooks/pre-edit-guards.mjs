// PreToolUse hook — the write-time checks of one call, in one process.
//
// Each hook entry costs a process start (a shell plus node on Windows, 1-2 s on a VDI), and a
// codescout edit used to start five: worktree-write-guard, constitution-guard,
// pre-edit-dirty-check, principal-stamp and, for edit_code, pre-edit-hint. This entry runs them in
// one and sends one answer.
// Each check keeps its own scope test and its own standalone entry, so its tests and the Codex
// manifest do not change.
//
//   - principal-stamp:       every call to a tool of the codescout server (rewrites the input)
//   - worktree-write-guard:  codescout edit tools (deny)
//   - constitution-guard:    native and codescout edits (deny, once per rule and session)
//   - pre-edit-dirty-check:  native and codescout edits (advice, once per file and session)
//   - pre-edit-hint:         mcp__codescout__edit_code (advice, once per session)
//
// The answer joins what the checks said: every deny reason, every advice text, and the stamped
// input. A check that throws is skipped, so one failure never hides the others (FAIL-OPEN
// CONTRACT in lib.mjs). A check is loaded only when its scope matches, so a read-only codescout
// call loads principal-stamp and nothing else.
import { readInput, emit, isCodescoutTool, isWriteOperation } from './lib.mjs';

const input = readInput();
if (!input) process.exit(0);

async function run(file, fn) {
  try {
    const mod = await import(file);
    return mod[fn](input);
  } catch {
    return null;
  }
}

const toolName = String(input.tool_name || '');
const reasons = [];
const advice = [];
let updatedInput = null;

if (isCodescoutTool(input, ['edit_code', 'edit_file', 'create_file'])) {
  const reason = await run('./worktree-write-guard.mjs', 'worktreeWriteDenyReason');
  if (reason) reasons.push(reason);
}
if (isWriteOperation(input)) {
  const reason = await run('./constitution-guard.mjs', 'constitutionDenyReason');
  if (reason) reasons.push(reason);
  const text = await run('./pre-edit-dirty-check.mjs', 'dirtyCheckContext');
  if (text) advice.push(text);
}
if (toolName === 'mcp__codescout__edit_code') {
  const text = await run('./pre-edit-hint.mjs', 'preEditHintContext');
  if (text) advice.push(text);
}
if (toolName.startsWith('mcp__')) {
  updatedInput = await run('./principal-stamp.mjs', 'principalStampInput');
}

const out = { hookEventName: 'PreToolUse' };
if (reasons.length) {
  out.permissionDecision = 'deny';
  out.permissionDecisionReason = reasons.join('\n\n');
}
if (advice.length) out.additionalContext = advice.join('\n\n');
if (updatedInput) out.updatedInput = updatedInput;
if (Object.keys(out).length > 1) emit({ hookSpecificOutput: out });
process.exit(0);
