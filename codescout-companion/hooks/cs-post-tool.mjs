// PostToolUse hook — the two checks that follow a codescout call, in one process.
//
// Each hook entry costs a process start (a shell plus node on Windows, 1-2 s on a VDI), and
// nearly every codescout call used to start two: cs-liveness and cs-verified-relocate. This entry
// runs both and sends one answer.
//
//   - cs-liveness:           proof of life for the tool surface (clears the redirect breaker and
//                            stamps the rendezvous slot). Side effects only. Scope: the tool names
//                            of LIVENESS_TOOL on any MCP server, as its matcher was.
//   - cs-verified-relocate:  moves a verified `advice` from the tool result to hook context. It
//                            tests its own scope (codescout server, session id) and returns null
//                            outside it.
//
// A check that throws is skipped, so one failure never hides the other (FAIL-OPEN CONTRACT in
// lib.mjs). The relocated result can be large, so this entry never calls process.exit after the
// write: node ends when stdout has drained. A failed write (EPIPE, the reader is gone) ends the
// process with exit 0, as in cs-verified-relocate.mjs.
import { readInput, emit } from './lib.mjs';

process.on('uncaughtException', () => process.exit(0));

const input = readInput();
if (input) {
  let live = null;
  let reloc = null;
  try {
    live = await import('./cs-liveness.mjs');
  } catch {
    // skipped
  }
  try {
    reloc = await import('./cs-verified-relocate.mjs');
  } catch {
    // skipped
  }
  try {
    if (live && live.LIVENESS_TOOL.test(String(input.tool_name || ''))) await live.proofOfLife(input);
  } catch {
    // skipped
  }
  try {
    const out = reloc && reloc.relocateVerifiedAdvice(input);
    if (out) emit(out);
  } catch {
    // skipped
  }
}
