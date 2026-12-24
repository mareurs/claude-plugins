// What the companion keeps about the agent behind a call. No `node:` import: the Claude Code mod
// loads this file.
//
//   - writeAgentRecord: the files the codescout server reads to learn which agent calls
//     (codescout src/tools/agent_records.rs): `agent_calls/<tool_use_id>` holds
//     `<session_id>/<agent_id>`, `agent_links/<session_id>` holds the parent session id.
//   - recordAgentRoot / readAgentRoot: the project a subagent activated for itself, for the write
//     guards that resolve a relative path.
//   - recordAgentPin / readAgentPin: the last `workspace=` a subagent gave, for relative-write-guard.
import { join, isAbsolute } from './io.mjs';

// The server's limits: a safe file name, and one line of at most 512 bytes.
const KEY = /^[A-Za-z0-9_-]{1,128}$/;
const MAX_RECORD_BYTES = 512;

/**
 * Write `<state home>/codescout/<sub>/<key>`: a temp file (its dots keep it out of the key
 * pattern), then a rename, so the server never reads half a record. Only the server creates the
 * `<sub>` directory: without it nothing is written.
 * @param {{exists(p: string): Promise<boolean>, write(p: string, t: string): Promise<unknown>,
 *   rename(a: string, b: string): Promise<unknown>}} fs
 * @param {{xdgStateHome?: string, home?: string}} env
 * @returns {Promise<boolean>} false when nothing was written: an unusable value, or no directory
 */
export async function writeAgentRecord(fs, env, sub, key, value) {
  if (!KEY.test(key) || !value || /[\r\n]/.test(value)) return false;
  if (new TextEncoder().encode(value).length > MAX_RECORD_BYTES) return false;
  // XDG: a relative XDG_STATE_HOME counts as unset (stateHome in lib.mjs).
  const xdg = env.xdgStateHome;
  const base = xdg && isAbsolute(xdg) ? xdg : env.home ? join(env.home, '.local', 'state') : '';
  if (!isAbsolute(base)) return false;
  const dir = join(base, 'codescout', sub);
  if (!(await fs.exists(dir))) return false;
  const tmp = join(dir, `.${key}.${Math.random().toString(36).slice(2, 10)}.tmp`);
  await fs.write(tmp, value);
  await fs.rename(tmp, join(dir, key));
  return true;
}

const safe = (s) => String(s).replace(/[^A-Za-z0-9_-]/g, '_');

// Under io.tmp: held in memory in the mod, a temp file under Node.
function agentFile(kind, input, io) {
  if (!input.agent_id || !input.session_id) return null;
  return join(io.tmp, kind, safe(input.session_id), safe(input.agent_id));
}
const rootFile = (input, io) => agentFile('cs-agent-roots', input, io);
const pinFile = (input, io) => agentFile('cs-agent-pins', input, io);

/**
 * Keep the directory a subagent activated. Any other activation target forgets the last one. The
 * activation is newer than every pin, so the kept pin goes.
 */
export async function recordAgentRoot(input, path, io) {
  const file = rootFile(input, io);
  if (!file) return;
  const pin = pinFile(input, io);
  if (await io.exists(pin)) await io.remove(pin);
  if (isAbsolute(path) && (await io.stat(path))?.kind === 'dir') await io.write(file, path);
  else if (await io.exists(file)) await io.remove(file);
}

/** The directory this call's subagent activated, or null (the parent, or no activation). */
export async function readAgentRoot(input, io) {
  const file = rootFile(input, io);
  return (file && (await io.read(file))) || null;
}

/** Keep the `workspace=` of a subagent's codescout call, when it has an absolute one. */
export async function recordAgentPin(input, io) {
  const file = pinFile(input, io);
  const pin = input.tool_input && input.tool_input.workspace;
  if (!file || typeof pin !== 'string' || !isAbsolute(pin)) return;
  if ((await io.read(file)) !== pin) await io.write(file, pin);
}

/** The last directory this call's subagent pinned since its last activation, or null. */
export async function readAgentPin(input, io) {
  const file = pinFile(input, io);
  return (file && (await io.read(file))) || null;
}
