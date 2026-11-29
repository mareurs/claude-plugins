// PreToolUse hook on Agent — explore/foreign-project bootstrap injector.
// Port of explore-inject.sh. When a subagent dispatch's prompt names an absolute
// path in a DIFFERENT git repo than the session cwd, prepend a compact bootstrap
// directive (foreign CLAUDE.md + memories + codescout-pinned tools) to the prompt
// via hookSpecificOutput.updatedInput.prompt. Otherwise no-op. The decision lives in
// core/agent-hooks.mjs (`exploreInjectInput`), which a Claude Code mod calls too; this entry reads
// stdin and prints the answer.
//
// Testing seams: `node explore-inject.mjs --is-foreign <cwd> <path>` prints
// inject|skip (unit + corpus layers); CS_EXPLORE_INJECT_FORCE=1 bypasses the
// codescout gate (e2e layer).
import { readInput, emit } from './lib.mjs';
import { nodeIo } from './io-node.mjs';
import { detectFacts } from './core/lib-core.mjs';
import { isForeign, exploreInjectInput } from './core/agent-hooks.mjs';

// --- Test seam: --is-foreign <cwd> <path> ---
if (process.argv[2] === '--is-foreign') {
  let foreign = false;
  try {
    foreign = await isForeign(process.argv[3] || '', process.argv[4] || '', nodeIo());
  } catch {
    /* skip */
  }
  process.stdout.write(foreign ? 'inject\n' : 'skip\n');
  process.exit(0);
}

const input = readInput();
if (!input) process.exit(0);

// Fail open: a hook that throws must exit 0 with no output.
try {
  const io = nodeIo();
  const cwd = input.cwd || '';
  const updated = await exploreInjectInput(input, io, () => detectFacts(cwd || process.cwd(), io));
  if (updated) {
    emit({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'allow',
        updatedInput: updated,
      },
    });
  }
} catch {
  /* fail open */
}
process.exit(0);
