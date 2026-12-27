// Shared helpers of the hook cores, over the io port (core/io.mjs).
// Async ports of the sync helpers in hooks/lib.mjs and the detection of hooks/detect.mjs.
// No `node:` import here: the cores run in a Node command hook and in a Claude Code mod.
import { join, dirname, isAbsolute, normalize } from './io.mjs';

/** The user's home as the hooks resolve it: HOME, then USERPROFILE, then the port's home. */
function homeOf(io) {
  return io.env('HOME') || io.env('USERPROFILE') || io.home;
}

/**
 * Nearest ancestor holding `.git` (a FILE in a linked worktree) or `.codescout/project.toml`;
 * `cwd` itself when none does. Same rule as lib.mjs resolveProjectRoot. An empty or relative cwd is
 * not absolutized (callers pass an absolute cwd).
 * @param {string} cwd
 * @param {object} io the Io port (core/io.mjs)
 */
export async function resolveProjectRoot(cwd, io) {
  if (!cwd) return cwd;
  const start = normalize(cwd);
  let dir = start;
  for (;;) {
    try {
      if (await io.exists(join(dir, '.git'))) return dir;
      if (await io.exists(join(dir, '.codescout', 'project.toml'))) return dir;
    } catch {
      return dir;
    }
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return start;
}

/**
 * The git layout of the repository holding `cwd`, read from `.git` in place (no process).
 * A `.git` directory: gitDir = commonDir = <top>/.git. A `.git` file `gitdir: <path>`: gitDir is
 * that path (relative to the top), commonDir comes from `<gitDir>/commondir` (gitDir when absent).
 * `null` outside a repository.
 * @param {string} cwd
 * @param {object} io the Io port (core/io.mjs)
 * @returns {Promise<{topLevel: string, gitDir: string, commonDir: string, isLinkedWorktree: boolean}|null>}
 */
export async function gitLayout(cwd, io) {
  if (!cwd) return null;
  const hit = await io.ancestor('.git', normalize(cwd));
  if (!hit) return null;
  const topLevel = hit.dir;
  const dotGit = join(topLevel, '.git');
  const st = await io.stat(dotGit);
  if (st && st.kind === 'dir') {
    return { topLevel, gitDir: dotGit, commonDir: dotGit, isLinkedWorktree: false };
  }
  const m = /^gitdir:[ \t]*(.+?)[ \t]*$/m.exec(hit.content || '');
  if (!m) return null;
  const gitDir = isAbsolute(m[1]) ? normalize(m[1]) : join(topLevel, m[1]);
  let commonDir = gitDir;
  const rel = await io.read(join(gitDir, 'commondir'));
  const text = rel === null ? '' : rel.trim();
  if (text) commonDir = isAbsolute(text) ? normalize(text) : join(gitDir, text);
  return { topLevel, gitDir, commonDir, isLinkedWorktree: gitDir !== commonDir };
}

/**
 * The repository holding `start` (a real path), as git discovers it: `.git` read in place (no process).
 * A `.git` DIRECTORY without a HEAD is no repository: git skips it and looks further up (an empty `.git`
 * left in a temp dir). A `.git` FILE whose gitdir has no HEAD ends the search with no repository: git
 * dies there ("not a git repository"), it does not look further up. `null` outside a repository.
 * @param {string} start
 * @param {object} io the Io port (core/io.mjs)
 * @returns {Promise<{topLevel: string, gitDir: string, commonDir: string, isLinkedWorktree: boolean}|null>}
 */
export async function repoLayout(start, io) {
  let from = start;
  for (;;) {
    const lay = await gitLayout(from, io);
    if (!lay) return null;
    if (await io.exists(join(lay.gitDir, 'HEAD'))) return lay;
    const st = await io.stat(join(lay.topLevel, '.git'));
    if (!st || st.kind !== 'dir') return null; // a broken gitfile
    const up = dirname(lay.topLevel);
    if (up === lay.topLevel) return null;
    from = up;
  }
}

// The context miner's agent type: `context-miner` and `<plugin>:context-miner`, nothing else (not
// `context-miner-v2`, not `a:b:context-miner`). It lives here, free of any `node:` import, because the explore-inject
// core, the SubagentStart hook and miner-guidance.mjs all ask it, and the first runs in a Claude Code mod.
export function isMinerAgent(agentType) {
  return typeof agentType === 'string' && /^(?:[A-Za-z0-9_.-]+:)?context-miner$/.test(agentType);
}

export function normalizedToolName(input) {
  const name = input && input.tool_name;
  if (name === 'read_file' || name === 'readFile' || name === 'read') return 'Read';
  if (name === 'search' || name === 'search_codebase' || name === 'grep') return 'Grep';
  if (name === 'find_files' || name === 'glob') return 'Glob';
  if (name === 'run_in_terminal' || name === 'run_command' || name === 'terminal' || name === 'bash' || name === 'shell') return 'Bash';
  if (name === 'replace_string_in_file' || name === 'replace_file_content' || name === 'edit' || name === 'apply_patch' || name === 'patch') return 'Edit';
  if (name === 'create_file' || name === 'write_file' || name === 'write') return 'Write';
  return name || '';
}

export function inputPath(input) {
  const toolInput = (input && input.tool_input) || {};
  return toolInput.path || toolInput.file_path || toolInput.filePath || toolInput.uri || '';
}

/**
 * The files that a call names: each file of a Codex `apply_patch`, whose input is the patch text alone, resolved against
 * `cwd`; for any other call the path of `inputPath` as it stands, or none.
 */
export function callPaths(input) {
  const patch = input?.tool_name === 'apply_patch' ? input.tool_input?.command : undefined;
  if (typeof patch !== 'string') return [inputPath(input)].filter(Boolean);
  const paths = new Set();
  let updating = false; // Codex takes an indented header too, but in an update a line with a space in front is context
  for (const line of patch.split('\n')) {
    const m = (updating ? line : line.trimStart()).match(/^\*\*\* (?:(Add|Update|Delete) File|Move to): (.+)$/s);
    if (!m) continue;
    if (m[1]) updating = m[1] === 'Update';
    const path = m[2].trimEnd();
    paths.add(isAbsolute(path) ? path : join(input.cwd || '', path));
  }
  return [...paths];
}

export function isCodescoutTool(input, toolNames) {
  const toolName = (input && input.tool_name) || '';
  return toolNames.some((name) =>
    toolName === name ||
    toolName.endsWith(`__${name}`) ||
    toolName === `codescout_${name}` ||
    toolName === `codescout/${name}` ||
    toolName === `codescout-${name}`,
  );
}

export function isWriteOperation(input) {
  const nativeTool = normalizedToolName(input);
  return nativeTool === 'Edit' ||
    nativeTool === 'Write' ||
    isCodescoutTool(input, ['edit_code', 'edit_file', 'create_file']);
}

/**
 * The redirect circuit-breaker counter file of a session; null without a session id, which
 * disables the breaker (a cwd-keyed counter would be shared by concurrent sessions).
 * Async because the port hashes asynchronously.
 * @returns {Promise<string|null>}
 */
export async function breakerFile(sessionId, io) {
  if (!sessionId) return null;
  const key = (await io.sha256(String(sessionId))).slice(0, 12);
  return join(io.tmp, `cs-redirect-${key}`);
}

const LIVENESS_THROTTLE_MS = 60_000;
let lastClaudeLivenessScan;

async function commOf(pid, io) {
  const t = await io.read(`/proc/${pid}/comm`);
  return t === null ? null : t.trim();
}

async function isClaudeProcess(pid, io) {
  const configDir = io.env('CLAUDE_CONFIG_DIR') || join(homeOf(io), '.claude');
  if (await io.exists(join(configDir, 'sessions', `${pid}.json`))) return true;
  if (io.platform !== 'linux') return false;
  return /^(claude|\d+\.\d+\.\d+)$/.test((await commOf(pid, io)) ?? ''); // the version: started through its versioned binary
}

async function isCodexProcess(pid, io) {
  if (io.platform !== 'linux') return false;
  return (await commOf(pid, io)) === 'codex';
}

async function isAgyProcess(pid, io) {
  if (io.platform !== 'linux') return false;
  return (await commOf(pid, io)) === 'agy';
}

// The parent pid, as lib.mjs parentOf: /proc/<pid>/stat on Linux (no process; field 4, read after the
// last `)` because the command name may hold spaces and parentheses), `ps` on darwin, nothing on win32.
async function parentOf(pid, io) {
  try {
    if (io.platform === 'linux') {
      const stat = await io.read(`/proc/${pid}/stat`);
      if (stat === null) return null;
      const rest = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
      const ppid = Number.parseInt(rest[1], 10);
      return Number.isNaN(ppid) ? null : ppid;
    }
    if (io.platform === 'win32') return null;
    const r = await io.run(['ps', '-o', 'ppid=', '-p', String(pid)], { timeoutMs: 2000 });
    if (!r || r.exitCode !== 0) return null;
    const ppid = Number.parseInt(r.stdout.trim(), 10);
    return Number.isNaN(ppid) ? null : ppid;
  } catch {
    return null;
  }
}

/**
 * The pid chain from `io.pid` up to the nearest agent host (a Claude Code, Codex or agy process),
 * capped at 10 hops. The set always starts with `io.pid`; parents come from /proc on Linux and `ps`
 * on darwin, and the set is just `{io.pid}` on win32. With `io.pid` undefined (a mod has no
 * pid) the set is empty, so nothing is stamped.
 * @returns {Promise<Set<number>>}
 */
export async function ownAncestry(io) {
  const seen = new Set();
  let pid = io.pid;
  if (pid === undefined) return seen;
  for (let hop = 0; hop < 10; hop++) {
    if (pid <= 1 || seen.has(pid)) break;
    seen.add(pid);
    if ((await isClaudeProcess(pid, io)) || (await isCodexProcess(pid, io)) || (await isAgyProcess(pid, io))) break;
    if (io.platform === 'win32') break;
    const parent = await parentOf(pid, io);
    if (parent === null) break;
    pid = parent;
  }
  return seen;
}

/**
 * Is this hook run by a Codex session? The nearest agent host above us decides: ownAncestry stops
 * at the first Claude Code, Codex or agy process. False when no host is found (a bare shell, a test, a
 * mod without a pid), which keeps the Claude Code wording. Same rule as lib.mjs isCodexHost.
 * @returns {Promise<boolean>}
 */
export async function isCodexHost(io) {
  if (io.platform !== 'linux') return false; // a Codex process is recognised on Linux only
  const host = [...(await ownAncestry(io))].pop();
  return host !== undefined && (await isCodexProcess(host, io));
}

/** Stage beside the target and rename when the port can; otherwise one direct write. */
async function writeAtomic(f, text, io) {
  if (!io.rename) {
    await io.write(f, text);
    return;
  }
  const tmp = io.claudePid === undefined ? `${f}.tmp` : `${f}.mod.tmp`;
  await io.write(tmp, text);
  await io.rename(tmp, f);
}

/**
 * Refresh `hook_at` on our rendezvous slots. A Claude mod matches its host PID and current session.
 *
 * INSTRUMENTATION ONLY. Nothing in codescout gates on this yet, deliberately.
 *
 * The server's `/clear`-detection gate latches open on the first SessionStart
 * stamp and never closes, so a companion that goes quiet mid-process leaves a
 * conversation change invisible. The obvious remedy — expire the gate when
 * `hook_at` gets old — was refuted by measurement: the companion stamps ONLY on
 * SessionStart, so `hook_at` records "when did this conversation last start or
 * resume", not "is the hook still answering". Measured 2026-08-27 across four
 * healthy stamped slots, `hook_at` predated its own server's start by 5.9-10.0
 * hours in every case (an `/mcp` reconnect inherits the predecessor's stamp), so
 * no threshold on it can separate a dead hook from a long conversation.
 *
 * This creates the missing quantity and gates nothing on it. After it has been
 * deployed a while, `hook_at` age becomes time-since-last-proof-of-life, and the
 * frequency question ("does a hook ever actually go quiet?") becomes answerable
 * with data instead of argument.
 *
 * codescout:docs/issues/2026-08-19-rendezvous-gate-latches-open-when-the-hook-goes-quiet.md
 *
 * Two invariants make this a no-op for behaviour, and both are load-bearing:
 *
 * 1. **Never opens the gate.** A slot with `hook_at: null` is skipped. The
 *    server reads any non-null `hook_at` as "a companion is present"
 *    (`Rendezvous::poll` sets `active = true` on it), so stamping an unstamped
 *    slot would flip a session from the blunt-clear path to the surgical one —
 *    a real behaviour change. Measured 2026-08-27: 3 of 7 live slots were
 *    unstamped, so that is not a hypothetical population. Opening the gate
 *    stays SessionStart's job.
 * 2. **Never writes `session`.** Doing so would make a `/clear` visible without
 *    a SessionStart, which would FIX the latch bug rather than measure it —
 *    out of scope until the frequency data says it is worth the change.
 *
 * Throttled to one write per minute per slot: the server's `poll()` skips
 * read+parse on an unchanged mtime, so an unthrottled stamp would turn a
 * metadata-only check into a parse on every tool call. A repeated stamp of the
 * same session is already silent server-side
 * (`poll_ignores_a_stamp_repeating_the_session_we_already_have`), which is what
 * makes the extra writes safe.
 * @returns {Promise<void>}
 */
export async function refreshLivenessStamp(io, now = Date.now(), sessionId = '') {
  try {
    const claudePid = io.claudePid;
    if (claudePid === undefined ? io.pid === undefined : !sessionId) return;

    const xdgStateHome = io.env('XDG_STATE_HOME');
    const stateHome = xdgStateHome && isAbsolute(xdgStateHome)
      ? xdgStateHome
      : join(homeOf(io), '.local', 'state');
    const rvDir = join(stateHome, 'codescout', 'servers');
    if (claudePid !== undefined) {
      // The mod sees every MCP reply. Claim the scan before IO so parallel
      // replies share this interval, even if the rendezvous directory is absent.
      const scope = JSON.stringify([rvDir, claudePid, sessionId]);
      const elapsed = now - (lastClaudeLivenessScan?.at ?? -Infinity);
      if (lastClaudeLivenessScan?.scope === scope && elapsed >= 0 && elapsed < LIVENESS_THROTTLE_MS) return;
      lastClaudeLivenessScan = { scope, at: now };
    }

    if (!(await io.exists(rvDir))) return;
    const ancestry = claudePid === undefined ? await ownAncestry(io) : new Set([claudePid]);
    if (ancestry.size === 0) return;
    const codexHost = claudePid === undefined && await isCodexHost(io);
    for (const name of await io.list(rvDir)) {
      if (!name.endsWith('.json')) continue;
      const f = join(rvDir, name);
      try {
        const text = await io.read(f);
        if (text === null) continue;
        const e = JSON.parse(text);
        if (!ancestry.has(e.ppid) || !e.hook_at) continue;
        if (claudePid !== undefined && e.session !== sessionId) continue;
        const age = now - Date.parse(e.hook_at);
        if (age >= 0 && age < LIVENESS_THROTTLE_MS) continue;
        if (codexHost && typeof e.session === 'string' && e.session !== '' && e.session !== sessionId) continue;
        if (claudePid !== undefined && await io.read(f) !== text) continue;
        e.hook_at = new Date(now).toISOString();
        await writeAtomic(f, JSON.stringify(e), io);
      } catch {
        /* skip unreadable, unparseable, or concurrently-removed slots */
      }
    }
  } catch {
    /* best-effort */
  }
}

const SERVER_NAME_RE = /codescout/;

async function isFile(p, io) {
  const st = await io.stat(p);
  return st !== null && st.kind === 'file';
}

async function loadJson(p, io) {
  try {
    const t = await io.read(p);
    if (t === null) return null;
    const data = JSON.parse(t);
    return data && typeof data === 'object' && !Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

function expandHome(value, home) {
  if (value.startsWith('~/')) return `${home}${value.slice(1)}`;
  if (value === '~') return home;
  return value;
}

function serverNameFromMcpConfig(cfg) {
  const servers = cfg.mcpServers;
  if (!servers || typeof servers !== 'object' || Array.isArray(servers)) return '';
  for (const [key, value] of Object.entries(servers)) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue;
    // A wrapper script can hide the word from command and args; the entry's own key still names it.
    if (SERVER_NAME_RE.test(key)) return key;
    const cmd = value.command || '';
    if (typeof cmd === 'string' && SERVER_NAME_RE.test(cmd)) return key;
    const args = value.args || [];
    if (Array.isArray(args) && args.some((a) => typeof a === 'string' && SERVER_NAME_RE.test(a))) {
      return key;
    }
  }
  return '';
}

/** The project routing config: the first of the two files that exists, unless a test opts out. */
async function findRoutingConfig(cwd, io) {
  if (io.env('CS_COMPANION_IGNORE_PROJECT_CONFIG')) return null;
  for (const p of [
    join(cwd, '.claude', 'codescout-companion.json'),
    join(cwd, '.claude', 'codescout-routing.json'),
  ]) {
    if (await isFile(p, io)) return p;
  }
  return null;
}

/**
 * Is codescout present, and do the guards block native reads? The detect.mjs decision over the
 * port, with the `CS_COMPANION_HOST_ARMED=1` rule of lib.mjs detectFor (forces presence only).
 * Fails open: any error reads as absent, with reads not blocked.
 * @returns {Promise<{HAS_CODESCOUT: 'true'|'false', BLOCK_READS: 'true'|'false', NATIVE_TOOLS: 'true'|'false'}>}
 */
export async function detectFacts(cwd, io) {
  try {
    const root = cwd || '';
    const home = homeOf(io);
    const claudeConfigDir = io.env('CLAUDE_CONFIG_DIR') || null;
    const mcpJson = join(root, '.mcp.json');

    let hasCodescout = false;
    let routingCfg = {};
    const routingPath = await findRoutingConfig(root, io);
    if (routingPath) {
      routingCfg = (await loadJson(routingPath, io)) || {};
      const override = routingCfg.server_name;
      if (typeof override === 'string' && override) hasCodescout = true;
    }

    if (!hasCodescout && (await isFile(mcpJson, io))) {
      const cfg = await loadJson(mcpJson, io);
      if (cfg && serverNameFromMcpConfig(cfg)) hasCodescout = true;
    }

    if (!hasCodescout) {
      const claudeDir = claudeConfigDir ? claudeConfigDir : join(home, '.claude');
      const userConfigs = [join(claudeConfigDir || home, '.claude.json'), join(claudeDir, 'settings.json')];
      for (const cfgPath of userConfigs) {
        if (!(await isFile(cfgPath, io))) continue;
        const cfg = await loadJson(cfgPath, io);
        if (!cfg) continue;
        if (serverNameFromMcpConfig(cfg)) {
          hasCodescout = true;
          break;
        }
      }
    }

    let blockReads = 'true';
    if (Object.keys(routingCfg).length) {
      const v = routingCfg.block_reads;
      if (v === false || v === 'false') blockReads = 'false';
    }

    let nativeTools = 'false';
    if (Object.keys(routingCfg).length) {
      const v = routingCfg.native_tools;
      if (v === true || v === 'true') nativeTools = 'true';
    }

    if (io.env('CS_COMPANION_HOST_ARMED') === '1' && !hasCodescout) hasCodescout = true;
    return { HAS_CODESCOUT: hasCodescout ? 'true' : 'false', BLOCK_READS: blockReads, NATIVE_TOOLS: nativeTools };
  } catch {
    return { HAS_CODESCOUT: 'false', BLOCK_READS: 'false', NATIVE_TOOLS: 'false' };
  }
}

/** The command of the codescout server entry `serverName` in an MCP config, or ''. */
function commandOf(cfg, serverName) {
  const servers = cfg.mcpServers;
  if (!servers || typeof servers !== 'object' || Array.isArray(servers)) return '';
  const entry = servers[serverName];
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return '';
  const cmd = entry.command || '';
  return typeof cmd === 'string' ? cmd : '';
}

/** The binary configured for the codescout server, as detect.mjs CS_BINARY resolves it. */
async function configuredBinary(root, io) {
  const home = homeOf(io);
  const claudeConfigDir = io.env('CLAUDE_CONFIG_DIR') || null;
  const claudeDir = claudeConfigDir ? claudeConfigDir : join(home, '.claude');
  const mcpJson = join(root, '.mcp.json');
  let serverName = '';
  const routingPath = await findRoutingConfig(root, io);
  if (routingPath) {
    const o = ((await loadJson(routingPath, io)) || {}).server_name;
    if (typeof o === 'string' && o) serverName = o;
  }
  if (!serverName && (await isFile(mcpJson, io))) {
    const cfg = await loadJson(mcpJson, io);
    if (cfg) serverName = serverNameFromMcpConfig(cfg);
  }
  if (!serverName) {
    const userConfigs = [join(claudeConfigDir || home, '.claude.json'), join(claudeDir, 'settings.json')];
    for (const p of userConfigs) {
      if (!(await isFile(p, io))) continue;
      const cfg = await loadJson(p, io);
      if (!cfg) continue;
      serverName = serverNameFromMcpConfig(cfg);
      if (serverName) break;
    }
  }
  if (!serverName) return '';
  for (const p of [mcpJson, join(claudeConfigDir || home, '.claude.json'), join(claudeDir, 'settings.json')]) {
    if (!(await isFile(p, io))) continue;
    const cfg = await loadJson(p, io);
    if (!cfg) continue;
    const cmd = commandOf(cfg, serverName);
    if (cmd) return expandHome(cmd, home);
  }
  return '';
}

/**
 * Locate the codescout binary: PATH dirs, the configured command, ~/.cargo/bin,
 * <cwd>/target/release. A candidate counts when it is a file (the port has no execute-bit test).
 * @returns {Promise<string|null>}
 */
export async function resolveCodescoutBinary(cwd, io) {
  const exe = io.platform === 'win32' ? 'codescout.exe' : 'codescout';
  const delim = io.platform === 'win32' ? ';' : ':';
  const usable = async (p) => isFile(p, io);
  for (const dir of (io.env('PATH') || '').split(delim)) {
    if (!dir) continue;
    const p = join(dir, exe);
    if (await usable(p)) return p;
  }
  const home = homeOf(io);
  const root = cwd || '';
  let detected = '';
  try {
    detected = await configuredBinary(root, io);
  } catch {
    /* fall through to fixed fallbacks */
  }
  for (const cand of [detected, join(home, '.cargo', 'bin', 'codescout'), join(root, 'target', 'release', 'codescout')]) {
    if (cand && (await usable(cand))) return cand;
  }
  return null;
}
