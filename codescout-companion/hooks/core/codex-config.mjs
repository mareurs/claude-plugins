/**
 * The MCP servers of a Codex `config.toml`, in the shape of a Claude Code MCP config, so the
 * detectors read both with the same code. A server with `enabled = false` is left out, as Codex
 * does not start it. Reads the forms that Codex accepts for a name, a command and its arguments,
 * and nothing else of TOML. Pure: no `node:` import.
 */
const STRING = String.raw`"(?:[^"\\]|\\.)*"|'[^']*'`;
const KEY = String.raw`(?:[\w-]+|${STRING})`;
const PATH = String.raw`${KEY}(?:[ \t]*\.[ \t]*${KEY})*`;
const HEADER = new RegExp(String.raw`^[ \t]*\[[ \t]*(${PATH})[ \t]*\]`);
const ASSIGNMENT = new RegExp(String.raw`^[ \t]*(${PATH})[ \t]*=[ \t]*(.*)$`);

function unquote(token) {
  if (token.startsWith("'")) return token.slice(1, -1);
  if (!token.startsWith('"')) return token;
  try {
    return JSON.parse(token);
  } catch {
    return token.slice(1, -1); // an escape that JSON does not have
  }
}

const strings = (text) => (text.match(new RegExp(STRING, 'g')) ?? []).map(unquote);
const keys = (path) => path.match(new RegExp(KEY, 'g')).map(unquote);

/** The value of `key` in the source lines of one server: the text up to the next key. */
function valueOf(body, key) {
  const m = new RegExp(String.raw`(?:^|[\n{,])[ \t]*${key}[ \t]*=[ \t]*(\[[^\]]*\]|${STRING}|\w+)`).exec(body);
  return m ? m[1] : '';
}

/** @returns {{mcpServers: Record<string, {command: string, args: string[]}>}} */
export function codexMcpConfig(text) {
  // A multi-line string can hold a line that looks like a header.
  const flat = text.replace(/"""([\s\S]*?)"""|'''([\s\S]*?)'''/g, (_, a, b) => JSON.stringify(a ?? b));
  const bodies = new Map();
  let table = [];
  let open; // the server that an array over several lines belongs to
  for (const line of flat.split(/\r?\n/)) {
    const header = HEADER.exec(line);
    if (header) {
      table = keys(header[1]);
      open = undefined;
      if (table[0] === 'mcp_servers' && table.length === 2 && !bodies.has(table[1])) bodies.set(table[1], '');
      continue;
    }
    const assignment = ASSIGNMENT.exec(line);
    if (assignment) {
      const path = [...table, ...keys(assignment[1])];
      open = path[0] === 'mcp_servers' && (path.length === 2 || path.length === 3) ? path[1] : undefined;
      if (open === undefined) continue;
      const source = path.length === 3 ? `${path[2]} = ${assignment[2]}` : assignment[2];
      bodies.set(open, `${bodies.get(open) ?? ''}\n${source}`);
    } else if (open !== undefined) {
      bodies.set(open, `${bodies.get(open)}\n${line}`);
    }
  }
  const mcpServers = {};
  for (const [name, body] of bodies) {
    if (valueOf(body, 'enabled') === 'false') continue;
    mcpServers[name] = { command: strings(valueOf(body, 'command'))[0] ?? '', args: strings(valueOf(body, 'args')) };
  }
  return { mcpServers };
}
