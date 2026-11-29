// PostToolUse hook — proof of life for the codescout tool surface.
//
// Clears pre-tool-guard's redirect circuit breaker whenever a codescout tool answers, which re-arms
// the guard (without it the breaker would trip on the first three blocks of any normal session and
// never reset), and stamps the rendezvous slot. The rules, and why an ERROR payload counts as proof
// of life and why the match is narrow, live in core/post-tool.mjs (`proofOfLife`, `LIVENESS_TOOL`),
// which a Claude Code mod calls too. This module keeps the Node-facing surface: cs-post-tool.mjs runs
// `proofOfLife(input)` in its own process, and started directly it reads stdin and prints nothing.
//
// See docs/issues/archive/2026-08-26-companion-blocks-bash-after-codescout-disconnect.md.
import { readInput, isMain } from './lib.mjs';
import { nodeIo } from './io-node.mjs';
import { proofOfLife as proofOfLifeCore, LIVENESS_TOOL } from './core/post-tool.mjs';

// The tool names whose answer counts as proof of life; the entry's matcher in hooks.json must cover them.
export { LIVENESS_TOOL };

// The check as a function, so cs-post-tool.mjs can run it in its own process. It only has side
// effects (the breaker file, the liveness stamp) and returns nothing.
export async function proofOfLife(input) {
  await proofOfLifeCore(input, nodeIo());
}

// Standalone run (the hook entry in the Codex manifest and the tests): stdin in, nothing out.
if (isMain(import.meta.url)) {
  try {
    await proofOfLife(readInput());
  } catch {
    /* fail open */
  }
  process.exit(0);
}
