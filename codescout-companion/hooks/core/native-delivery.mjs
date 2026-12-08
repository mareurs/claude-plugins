// What rests on the file a native Read, Edit or Write just touched, as `codescout box at` says it: the
// box entries and specs anchored there, once per principal. Advice only: the verb runs under a short
// timeout, and a missing or old binary, a non-zero exit, output that is not `{"blocks": [...]}` or a
// throw each yield '' and leave the native result as it is.
//
// No `node:` import here: the core runs in a Node command hook and in a Claude Code mod.

const VERB_TIMEOUT_MS = 2000;
const NATIVE = new Set(['Read', 'Edit', 'Write']);

/**
 * The blocks `codescout box at` delivers for the file of a native Read, Edit or Write, joined by a
 * blank line; '' for any other call and on any failure. Never throws.
 * @param {object} input the PostToolUse payload (`tool_name`, `tool_input.file_path`, `session_id`, `agent_id?`)
 * @param {object} io the Io port (core/io.mjs)
 * @returns {Promise<string>}
 */
export async function nativeDeliveryContext(input, io) {
  try {
    if (!input || !NATIVE.has(input.tool_name)) return '';
    const file = input.tool_input && input.tool_input.file_path;
    if (typeof file !== 'string' || !file) return '';
    // The principal as principalStampInput composes it: the session, and `<session>/<agent>` in a subagent.
    const agent = input.agent_id || '';
    const session = input.session_id || '';
    const principal = agent ? `${session}/${agent}` : session;
    const argv = [
      'codescout', 'box', '--json', 'at', file,
      '--kind', input.tool_name === 'Read' ? 'read' : 'write',
      '--tool', input.tool_name,
      '--principal', principal,
      ...(agent ? ['--agent', agent] : []),
    ];
    const res = await io.run(argv, { timeoutMs: VERB_TIMEOUT_MS });
    if (!res || res.exitCode !== 0) return '';
    const blocks = JSON.parse(res.stdout).blocks;
    if (!Array.isArray(blocks)) return '';
    return blocks.filter((b) => typeof b === 'string' && b !== '').join('\n\n');
  } catch {
    return '';
  }
}
