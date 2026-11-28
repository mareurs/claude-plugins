// Io port for a Claude Code mod, over the mod's `$` interface. Contract: core/io.mjs.
// No Node module import, no dynamic import, no CommonJS require: a mod cannot load
// them (tests/test-core-purity.sh asserts it).
import { join, dirname } from './core/io.mjs';

// The tail of the `create` chain of each path in this process (see `create`). Module level: every modIo shares it.
const createChains = new Map();

// The temp folder of each plugin root, asked once per module: `<CLAUDE_PLUGIN_DATA>/tmp`, the plugin's
// data folder that `$.process.hookEnv()` names (kept across updates, never the checkout or the
// versioned install folder); `<plugin root>/.tmp` when it cannot be had.
const tmpOfRoot = new Map();
function tmpOf($) {
  const root = $.plugin.root;
  if (!tmpOfRoot.has(root)) {
    tmpOfRoot.set(root, (async () => {
      try {
        const data = (await $.process.hookEnv()).CLAUDE_PLUGIN_DATA;
        if (typeof data === 'string' && data) return join(data, 'tmp');
      } catch { /* no data folder: fall back */ }
      return `${root}/.tmp`;
    })());
  }
  return tmpOfRoot.get(root);
}

/**
 * @param {any} $ the mod's interface
 * @returns {Promise<object>} an Io, see core/io.mjs
 */
export async function modIo($) {
  // `$.env.get` takes string LITERALS only, so every name a core reads is spelled
  // out here, read once. A later task that reads a new variable adds its literal
  // call to this snapshot; an unlisted name answers undefined.
  const snapshot = {
    HOME: await $.env.get('HOME'),
    USERPROFILE: await $.env.get('USERPROFILE'),
    CLAUDE_CONFIG_DIR: await $.env.get('CLAUDE_CONFIG_DIR'),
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
  const tmp = await tmpOf($);

  const stat = async (p) => {
    try {
      const s = await $.fs.stat(p);
      return { kind: s.kind, mtimeMs: s.mtimeMs, size: s.size };
    } catch { return null; }
  };
  const exists = async (p) => {
    try { return await $.fs.exists(p); } catch { return false; }
  };
  // `$.fs.read` rejects an answer over 4 MiB. A larger file is read in byte ranges and
  // decoded once, so a range that cuts a multi-byte character does not corrupt it.
  const MAX_READ = 4194304;
  const read = async (p) => {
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
  const run = async (argv, opts) => {
    try {
      const r = await $.process.run(argv, opts);
      return { exitCode: r.exitCode, stdout: r.stdout, stderr: r.stderr };
    } catch { return null; }
  };

  return {
    read,
    async write(p, t) { await $.fs.write(p, t); },
    // Exclusive create. Parallel tool calls of a session run in this one process, so the creates of one
    // path run one after the other: each waits for the previous one, then checks and writes. That makes
    // the claim atomic here, and a file that vanished is taken again by the next create. A rejection
    // reaches the caller that caused it; the chain goes on.
    create(p, t) {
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
      try { return (await $.fs.stat(p, { resolve: true })).realPath ?? p; } catch { return p; }
    },
    async list(p) {
      try { return (await $.fs.list(p)).map((e) => e.name); } catch { return []; }
    },
    // The mod's `$.fs` has no remove: delegate to the platform tool.
    async remove(p) {
      if (platform === 'win32') {
        const s = await stat(p);
        await run(s && s.kind === 'dir' ? ['cmd', '/c', 'rmdir', '/s', '/q', p] : ['cmd', '/c', 'del', '/f', '/q', p]);
      } else {
        await run(['rm', '-rf', p]);
      }
    },
    async symlink(target, path) {
      const argv = platform === 'win32' ? ['cmd', '/c', 'mklink', '/J', path, target] : ['ln', '-s', target, path];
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
    platform,
    async sha256(t) {
      const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
      return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, '0')).join('');
    },
  };
}
