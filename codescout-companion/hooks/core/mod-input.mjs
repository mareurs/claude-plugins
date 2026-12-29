// The classic hook input, made of what Claude Code hands to a mod for a tool call: the cores read the same
// object in a Node command hook and in the mod. mod-input.test.mjs holds this against recordings: one session
// in which a command hook and a mod both saw each call (tests/fixtures/claude-code-payloads).
//
// No `node:` import here: this runs in a Claude Code mod.

// The envelope keys that are not the tool's arguments (ToolCallReserved, AgentLoop, ToolRequestMeta).
const RESERVED = new Set(['tool', 'tool_use_id', 'agentId', 'consent', 'requestMeta']);

/**
 * The classic hook input of a call: the tool's arguments are flat on the envelope, `agentId` is set
 * in a subagent's loop only.
 * @param {any} $ the mod's engine interface
 * @param {Record<string, unknown>} e the input of `tool.call`
 * @param {string} event the classic event name
 */
export async function toHookInput($, e, event) {
  const toolInput = {};
  for (const [k, v] of Object.entries(e)) if (!RESERVED.has(k)) toolInput[k] = v;
  const input = {
    hook_event_name: event,
    tool_name: String(e.tool),
    tool_input: toolInput,
    session_id: String(await $.session.id()),
    cwd: String(await $.session.cwd()),
    // The envelope and SessionInfo carry no permission mode. An unknown mode counts as auto, the safe
    // side: in auto mode any rewrite of a codescout call voids the server's review and the call is
    // refused with every retry, so principalStampInput stamps nothing here. The mod names the agent
    // by a record beside the call (writeAgentRecord).
    permission_mode: 'auto',
  };
  if (typeof e.agentId === 'string' && e.agentId) {
    input.agent_id = e.agentId;
    // The envelope names the agent, not its type: `$.agent.list()` joins the two (AgentInfo.id, .type).
    // A failed lookup leaves the type unset, so no type-based guard fires.
    try {
      const info = (await $.agent.list()).find((a) => a.id === e.agentId);
      if (info && typeof info.type === 'string') input.agent_type = info.type;
      // A worktree-isolated subagent works in its own folder: its calls carry that cwd, not the session's.
      if (info && typeof info.cwd === 'string' && info.cwd) input.cwd = info.cwd;
    } catch {
      // no type
    }
  }
  return input;
}

/**
 * A call that a Code Mode script makes is known by its id only: toolu_cc_<hex> in 2.1.358, repl_<uuid> until
 * 2.1.352 (a model's own: toolu_01…). script-read.json among the recordings holds the prefix of the recorded build.
 * @param {{ tool_use_id?: string }} e
 */
export const isScriptCall = (e) => /^(repl_|toolu_cc_)/.test(String(e.tool_use_id ?? ''));

/**
 * `mcp__<server>__<tool>`: the server is everything between the first and the last `__`, so a server
 * named `codescout__x` is not read as `codescout`.
 * @param {string} tool
 * @returns {string|null}
 */
export function mcpServerOf(tool) {
  const parts = tool.split('__');
  return parts.length >= 3 && parts[0] === 'mcp' ? parts.slice(1, -1).join('__') : null;
}

/**
 * What a PostToolUse hook reads as `tool_response`: for an MCP tool, its content blocks (core's
 * `result` is that array; else the text it read, as one block); for a built-in tool, its record.
 * @param {any} r the result of `tool.call`
 * @param {boolean} isMcp
 */
export function toolResponseOf(r, isMcp) {
  if (!isMcp || Array.isArray(r.result)) return r.result;
  const text = typeof r.result === 'string' ? r.result : typeof r.text === 'string' ? r.text : null;
  return text === null ? r.result : [{ type: 'text', text }];
}
