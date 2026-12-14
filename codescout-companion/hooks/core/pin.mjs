// The codescout tools whose schema the Claude Code mod places in the prompt list (`isDeferred: false`),
// and the rules that decide when it does. Pure: no `node:` import, so the mod and the command hooks share it.

// Behind ToolSearch a subagent pays a request to load a tool. A/B of 2026-12-06 (codescout box `harnesses`,
// 40 headless runs, Sonnet 5.5): with `memory` pinned a subagent used 2.2 requests for a memory read, unpinned
// 3.0-3.6; `tree` went unused in both arms (the subagent listed files with Bash), so `tree` is not pinned.
export const PIN = ['run_command', 'read_file', 'edit_file', 'create_file', 'grep', 'symbols', 'edit_code', 'memory'];

// The project files that hold `block_reads`, in order: the FIRST one that exists decides.
export const ROUTING_FILES = ['codescout-companion.json', 'codescout-routing.json'];

// `block_reads` is off when the deciding file sets it to false or "false". `text` is that file's text,
// or null when no file exists. A file that does not parse leaves the guard on.
export function blockReadsOffOf(text) {
  if (text == null) return false;
  try {
    const v = JSON.parse(text).block_reads;
    return v === false || v === 'false';
  } catch {
    return false;
  }
}

// `native_tools` is on when the deciding file sets it to true or "true". `text` is that file's text, or
// null when no file exists. A file that does not parse leaves it off.
export function nativeToolsOnOf(text) {
  if (text == null) return false;
  try {
    const v = JSON.parse(text).native_tools;
    return v === true || v === 'true';
  } catch {
    return false;
  }
}

// The tools the SessionStart line offers to load with ToolSearch. A pinned tool is already in the
// tool list, so naming it would send the agent, or the brief it writes, to search for it again.
const SESSION_SELECT = ['symbols', 'references', 'workspace'];

export function sessionSelect(pinned) {
  return SESSION_SELECT.filter(n => !(pinned && PIN.includes(n))).map(n => `mcp__codescout__${n}`).join(',');
}
