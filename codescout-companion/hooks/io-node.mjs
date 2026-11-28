// Io port for the Node command hooks. Contract: core/io.mjs.
import {
  readFileSync, writeFileSync, existsSync, statSync, realpathSync, readdirSync,
  rmSync, mkdirSync, symlinkSync, renameSync,
} from 'node:fs';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { homedir, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

/** @returns {import('./core/io.mjs').Io} */
export function nodeIo() {
  const platform = process.platform === 'win32' ? 'win32' : process.platform === 'darwin' ? 'darwin' : 'linux';
  return {
    async read(p) {
      try { return readFileSync(p, 'utf8'); } catch { return null; }
    },
    async write(p, t) {
      mkdirSync(dirname(p), { recursive: true });
      writeFileSync(p, t);
    },
    async exists(p) { return existsSync(p); },
    async stat(p) {
      try {
        const s = statSync(p);
        return { kind: s.isFile() ? 'file' : s.isDirectory() ? 'dir' : 'other', mtimeMs: s.mtimeMs, size: s.size };
      } catch { return null; }
    },
    async realpath(p) {
      try { return realpathSync(p); } catch { return p; }
    },
    async list(p) {
      try { return readdirSync(p); } catch { return []; }
    },
    async remove(p) { rmSync(p, { recursive: true, force: true }); },
    async rename(from, to) { renameSync(from, to); },
    async create(p, t) {
      try {
        writeFileSync(p, t, { flag: 'wx' });
        return true;
      } catch (e) {
        if (e && e.code === 'EEXIST') return false;
        throw e;
      }
    },
    async symlink(target, path) {
      symlinkSync(target, path, platform === 'win32' ? 'junction' : undefined);
    },
    async ancestor(name, of) {
      let dir = of;
      for (;;) {
        const hit = join(dir, name);
        if (existsSync(hit)) {
          let content = null;
          try { if (statSync(hit).isFile()) content = readFileSync(hit, 'utf8'); } catch { /* unreadable */ }
          return { dir, content };
        }
        const up = dirname(dir);
        if (up === dir) return null;
        dir = up;
      }
    },
    run(argv, opts = {}) {
      return new Promise((resolve) => {
        let child;
        try {
          child = spawn(argv[0], argv.slice(1), { cwd: opts.cwd, timeout: opts.timeoutMs, stdio: ['ignore', 'pipe', 'pipe'] });
        } catch { resolve(null); return; }
        let stdout = '';
        let stderr = '';
        child.stdout.setEncoding('utf8').on('data', (d) => { stdout += d; });
        child.stderr.setEncoding('utf8').on('data', (d) => { stderr += d; });
        child.on('error', () => resolve(null));
        child.on('close', (code) => resolve({ exitCode: code ?? -1, stdout, stderr }));
      });
    },
    pid: process.pid,
    env(name) { return process.env[name]; },
    home: homedir(),
    tmp: tmpdir(),
    platform,
    async sha256(t) { return createHash('sha256').update(t).digest('hex'); },
  };
}
