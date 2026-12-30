// Io port for a Claude Code mod, over the mod's `$` interface. Contract: core/io.mjs.
// No Node module import, no dynamic import, no CommonJS require: a mod cannot load
// them (tests/test-core-purity.sh asserts it).
import { join, dirname, normalize } from './core/io.mjs';

// The tail of the `create` chain of each path in this process (see `create`). Module level: every modIo shares it.
const createChains = new Map();

// `cmd /c` parses its command line again, so a path holding one of these characters could run a second
// command: a win32 process is never started with such a path.
export const cmdUnsafe = (p) => /[&|<>^%]/.test(p);

// The mod's temp state: every path under `io.tmp` (window markers, the redirect breaker) lives here,
// never on disk, so nothing piles up in the persistent data folder and no process removes it. One Map
// per mod process, keyed by the full normalized path: every modIo of the process shares it, so the
// breaker the pre-tool group writes is the one the post group clears. Value: { text, mtimeMs }.
const tmpState = new Map();

/** Drop the temp state: `register` calls it, so a reload (and each test of the mod) starts clean. */
export function clearTmpState() {
  tmpState.clear();
  hookProcessOfRoot.clear();
}

// The Claude host PID, the folder the session was launched in and the temp folder are read together once per
// plugin load. A mod must ask `hookEnv` for CLAUDE_PROJECT_DIR: `$.env` is the environment Claude Code was
// started with, which lacks the variable or holds that of a parent session. The temp folder is
// `<CLAUDE_PLUGIN_DATA>/tmp`, the plugin's
// data folder that `$.process.hookEnv()` names (kept across updates, never the checkout or the
// versioned install folder); `<plugin root>/.tmp` when it cannot be had. It names the paths of the
// temp state only: what lies under it is held in `tmpState`, and the folder is never created.
const hookProcessOfRoot = new Map();
function hookProcessOf($) {
  const root = $.plugin.root;
  if (!hookProcessOfRoot.has(root)) {
    hookProcessOfRoot.set(root, (async () => {
      try {
        const { CLAUDE_PLUGIN_DATA: data, CLAUDE_PID: rawPid, CLAUDE_PROJECT_DIR: projectDir } = await $.process.hookEnv();
        const pid = typeof rawPid === 'string' && /^[1-9]\d*$/.test(rawPid) ? Number(rawPid) : 0;
        return {
          tmp: typeof data === 'string' && data ? join(data, 'tmp') : `${root}/.tmp`,
          claudePid: Number.isSafeInteger(pid) && pid > 1 ? pid : undefined,
          projectDir,
        };
      } catch { /* no data folder: fall back */ }
      return { tmp: `${root}/.tmp`, claudePid: undefined, projectDir: undefined };
    })());
  }
  return hookProcessOfRoot.get(root);
}

/**
 * @param {any} $ the mod's interface
 * @returns {Promise<object>} an Io, see core/io.mjs
 */
export async function modIo($) {
  const { tmp, claudePid, projectDir } = await hookProcessOf($);
  // `$.env.get` takes string LITERALS only, so every name a core reads is spelled
  // out here, read once. A later task that reads a new variable adds its literal
  // call to this snapshot; an unlisted name answers undefined.
  const snapshot = {
    HOME: await $.env.get('HOME'),
    USERPROFILE: await $.env.get('USERPROFILE'),
    CLAUDE_CONFIG_DIR: await $.env.get('CLAUDE_CONFIG_DIR'),
    CODEX_HOME: await $.env.get('CODEX_HOME'),
    CLAUDE_PROJECT_DIR: projectDir,
    CS_COMPANION_HOST_ARMED: await $.env.get('CS_COMPANION_HOST_ARMED'),
    TMPDIR: await $.env.get('TMPDIR'),
    TEMP: await $.env.get('TEMP'),
    PATH: await $.env.get('PATH'),
    XDG_STATE_HOME: await $.env.get('XDG_STATE_HOME'),
    CLAUDE_CODE_SESSION_ID: await $.env.get('CLAUDE_CODE_SESSION_ID'),
    CS_EXPLORE_INJECT_FORCE: await $.env.get('CS_EXPLORE_INJECT_FORCE'),
    CS_PRINCIPAL_STAMP_SERVER: await $.env.get('CS_PRINCIPAL_STAMP_SERVER'),
    CS_COMPANION_IGNORE_PROJECT_CONFIG: await $.env.get('CS_COMPANION_IGNORE_PROJECT_CONFIG'),
  };
  const raw = (await $.session.info()).platform;
  const platform = raw === 'windows' ? 'win32' : raw === 'macos' ? 'darwin' : 'linux';
  // `$.fs.write` creates parent directories and is not confined to the plugin root.

  // Paths under `tmp` (and `tmp` itself) are served by `tmpState`.
  const tmpKey = normalize(tmp);
  const keyOf = (p) => {
    if (typeof p !== 'string' || p === '') return null;
    const k = normalize(p);
    return k === tmpKey || k.startsWith(`${tmpKey}/`) || k.startsWith(`${tmpKey}\\`) ? k : null;
  };
  const childOf = (k, dir) => (k.startsWith(`${dir}/`) || k.startsWith(`${dir}\\`) ? k.slice(dir.length + 1) : null);
  const tmpIsDir = (k) => k === tmpKey || [...tmpState.keys()].some((x) => childOf(x, k) !== null);
  const tmpStat = (k) => {
    const f = tmpState.get(k);
    if (f) return { kind: 'file', mtimeMs: f.mtimeMs, size: new TextEncoder().encode(f.text).length };
    return tmpIsDir(k) ? { kind: 'dir', mtimeMs: 0, size: 0 } : null;
  };
  const tmpWrite = (k, t) => { tmpState.set(k, { text: String(t), mtimeMs: Date.now() }); };

  const stat = async (p) => {
    const k = keyOf(p);
    if (k) return tmpStat(k);
    try {
      const s = await $.fs.stat(p);
      return { kind: s.kind, mtimeMs: s.mtimeMs, size: s.size };
    } catch { return null; }
  };
  const exists = async (p) => {
    const k = keyOf(p);
    if (k) return tmpStat(k) !== null;
    try { return await $.fs.exists(p); } catch { return false; }
  };
  // `$.fs.read` rejects an answer over 4 MiB. A larger file is read in byte ranges and
  // decoded once, so a range that cuts a multi-byte character does not corrupt it.
  const MAX_READ = 4194304;
  const read = async (p) => {
    const k = keyOf(p);
    if (k) { const f = tmpState.get(k); return f ? f.text : null; }
    try { return await $.fs.read(p); } catch { /* missing, unreadable or too large */ }
    const s = await stat(p);
    if (!s || s.kind !== 'file' || s.size <= MAX_READ) return null;
    try {
      const out = new Uint8Array(s.size);
      let at = 0;
      while (at < s.size) {
        const length = Math.min(MAX_READ, s.size - at);
        const { base64 } = await $.fs.read(p, { as: 'bytes', offset: at, length });
        const bin = atob(base64);
        for (let i = 0; i < bin.length; i++) out[at + i] = bin.charCodeAt(i);
        at += bin.length;
        if (bin.length === 0) break;
      }
      return new TextDecoder('utf-8', { ignoreBOM: true }).decode(out.subarray(0, at));
    } catch { return null; }
  };
  // Each process gets 5 s unless the caller names its limit: a hanging git must not hold the tool call.
  // A process past its limit rejects in `$.process.run`, answered here as null (a core fails open).
  const run = async (argv, opts) => {
    try {
      const r = await $.process.run(argv, { ...opts, timeoutMs: opts?.timeoutMs ?? 5000 });
      return { exitCode: r.exitCode, stdout: r.stdout, stderr: r.stderr };
    } catch { return null; }
  };

  return {
    read,
    async write(p, t) {
      const k = keyOf(p);
      if (k) { tmpWrite(k, t); return; }
      await $.fs.write(p, t);
    },
    async rename(from, to) {
      if (keyOf(from) || keyOf(to)) throw new Error('Atomic rename requires disk paths');
      await $.fs.rename(from, to);
    },
    // Exclusive create. A temp path is checked and set in one synchronous step, which is atomic here.
    // For any other path: parallel tool calls of a session run in this one process, so the creates of one
    // path run one after the other: each waits for the previous one, then checks and writes. That makes
    // the claim atomic here, and a file that vanished is taken again by the next create. A rejection
    // reaches the caller that caused it; the chain goes on.
    create(p, t) {
      const k = keyOf(p);
      if (k) {
        if (tmpState.has(k)) return Promise.resolve(false);
        tmpWrite(k, t);
        return Promise.resolve(true);
      }
      const prev = createChains.get(p) || Promise.resolve();
      const run = prev.then(async () => {
        if (await exists(p)) return false;
        await $.fs.write(p, t);
        return true;
      });
      const tail = run.catch(() => {});
      createChains.set(p, tail);
      tail.then(() => { if (createChains.get(p) === tail) createChains.delete(p); });
      return run;
    },
    exists,
    stat,
    async realpath(p) {
      if (keyOf(p)) return p;
      try { return (await $.fs.stat(p, { resolve: true })).realPath ?? p; } catch { return p; }
    },
    async list(p) {
      const k = keyOf(p);
      if (k) {
        const names = new Set();
        for (const x of tmpState.keys()) {
          const rest = childOf(x, k);
          if (rest !== null) names.add(rest.split(/[\\/]/)[0]);
        }
        return [...names];
      }
      try { return (await $.fs.list(p)).map((e) => e.name); } catch { return []; }
    },
    // The mod's `$.fs` has no remove: a temp path is dropped from memory (with what is under it);
    // any other path is removed by the platform tool.
    async remove(p) {
      const k = keyOf(p);
      if (k) {
        for (const x of [...tmpState.keys()]) if (x === k || childOf(x, k) !== null) tmpState.delete(x);
        return;
      }
      if (platform === 'win32') {
        if (cmdUnsafe(p)) return;
        const s = await stat(p);
        await run(s && s.kind === 'dir' ? ['cmd', '/c', 'rmdir', '/s', '/q', p] : ['cmd', '/c', 'del', '/f', '/q', p]);
      } else {
        await run(['rm', '-rf', '--', p]);
      }
    },
    async symlink(target, path) {
      if (platform === 'win32' && (cmdUnsafe(target) || cmdUnsafe(path))) {
        throw new Error('symlink failed: a path holds a character cmd would parse again');
      }
      const argv = platform === 'win32' ? ['cmd', '/c', 'mklink', '/J', path, target] : ['ln', '-s', '--', target, path];
      const r = await run(argv);
      if (r === null || r.exitCode !== 0) throw new Error(`symlink failed: ${r ? r.stderr.trim() : 'cannot start'}`);
    },
    // `$.fs.ancestors` finds `.md` instruction files only, so a `.git` directory or any
    // other name is found by walking up with exists/stat.
    async ancestor(name, of) {
      let dir = of;
      for (;;) {
        const hit = join(dir, name);
        if (await exists(hit)) {
          const s = await stat(hit);
          return { dir, content: s && s.kind === 'file' ? await read(hit) : null };
        }
        const up = dirname(dir);
        if (up === dir) return null;
        dir = up;
      }
    },
    run,
    env(name) { return snapshot[name]; },
    home: snapshot.HOME ?? snapshot.USERPROFILE ?? '',
    tmp,
    claudePid,
    platform,
    async sha256(t) {
      const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
      return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('');
    },
  };
}
