// codescout-companion/hooks/cs-verified-relocate.mjs
// PostToolUse (matcher mcp__codescout__.*): when a codescout result carries a
// top-level `advice` whose `verified` is the boolean `true`, remove `advice` from
// that one content block and deliver its text as `[cs-verified] <text>` hook
// context. In every other case print NOTHING (zero bytes) and exit 0.
//
// Contract (measured on Claude Code 2.1.318 and 2.1.311, see
// contracts/fixtures/cs-verified/results.md):
// - Host gate: the CLI sets CLAUDE_CODE_SESSION_ID over an inherited value and it
//   equals stdin `session_id`; CLAUDECODE, CLAUDE_CODE_ENTRYPOINT, AI_AGENT and
//   CLAUDE_PLUGIN_ROOT are constant or inheritable and are not used.
// - Only the codescout server is trusted to say "verified": the tool name must
//   start with exactly `mcp__codescout__`, and stdin `mcp_server.name` must be
//   exactly `codescout` (a missing or malformed `mcp_server` means do nothing).
// - `tool_response` is a list of content blocks; every block other than the one
//   holding the advice is echoed unchanged and in order.
// - Never `{}`, never exit 2, never stderr: exit 2 leaks hook text to the model.
// - The CLI stores hook stdout verbatim in the transcript; the size cap below
//   bounds that, and the input is never echoed when not acting.
//
// The hook never re-derives "verified": it reads the server's flag only.
// It changes nothing but the one block's text and, in it, the top-level `advice`.
//
// Accepted limits of the JSON.parse/JSON.stringify edit:
// - Duplicate keys: JSON.parse keeps the last one, so a block with two `advice`
//   keys is judged on the last. serde (the codescout server) never emits duplicates.
// - Numbers are re-printed by JS: field-equal as IEEE doubles (1.0 becomes 1,
//   1E5 becomes 100000). Values a round-trip would change are refused (see
//   roundTripUnsafe).
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readInput, emit } from './lib.mjs';
import { relocateVerifiedAdvice as relocate } from './core/verified-relocate.mjs';

// The decision and its constants live in core/verified-relocate.mjs; they are re-exported here
// because this module is the hook's public face (tests and cs-post-tool.mjs import it).
export {
  MARKER,
  CODESCOUT_TOOL_PREFIX,
  CODESCOUT_SERVER_NAME,
  MAX_ADVICE_CHARS,
  MAX_TOOL_RESPONSE_CHARS,
} from './core/verified-relocate.mjs';

/** The core's decision, over this command hook's environment unless `env` is given. */
export function relocateVerifiedAdvice(input, env = process.env) {
  return relocate(input, env);
}

async function main() {
  const out = relocateVerifiedAdvice(readInput());
  if (out) emit(out);
}

// Run only as the entry point, not when imported by tests. realpath: node resolves
// symlinks for the main module's import.meta.url but not for argv[1].
let isEntryPoint = false;
try {
  isEntryPoint = !!process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
} catch {
  isEntryPoint = false;
}
if (isEntryPoint) {
  // Load-bearing: a failed write to stdout (EPIPE when the reader is gone) is an
  // async 'error' event on process.stdout that main().catch cannot see; unhandled,
  // node would exit 1 and print the stack on stderr.
  process.on('uncaughtException', () => process.exit(0));
  main().catch(() => process.exit(0));
}
