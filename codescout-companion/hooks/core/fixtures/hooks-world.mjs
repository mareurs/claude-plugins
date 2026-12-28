// The throw-away world of one agent-hooks.json / post-tool.json case: pre-tool-world's repos and files
// plus the few operations these hooks need (rendezvous slots, breaker counters, modification times),
// a snapshot of everything the hooks may write, and the hook environment. Shared by the two core
// tests and by the recorder that produced the expectations from the hooks as they ran before the port.
// Node only (a test helper).
import {
  mkdirSync, writeFileSync, readdirSync, lstatSync, readFileSync, readlinkSync, utimesSync, symlinkSync,
  mkdtempSync, realpathSync, rmSync, existsSync, statSync,
} from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { buildWorld, sub } from './pre-tool-world.mjs';
import { nodeIo } from '../../io-node.mjs';
import { modIo } from '../../io-mod.mjs';
import { detectFacts } from '../lib-core.mjs';

export { sub };

const put = (p, c) => {
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, c);
};

/** Apply the `setup` list of a case under `root`; `pid` fills the ppid of a rendezvous slot. */
export function buildHooksWorld(root, setup = [], pid = process.pid) {
  // An empty `.git` at the root, as /tmp and the temp dir of a developer machine often hold: it stops
  // every project-root walk inside the world (no marker lands outside it) and is not a repository.
  mkdirSync(join(root, '.git'), { recursive: true });
  for (const s of setup) {
    if (s.slot) {
      // A codescout rendezvous slot under $XDG_STATE_HOME/codescout/servers.
      put(join(root, 'state', 'codescout', 'servers', `${s.slot}.json`), JSON.stringify({
        pid: 999999, ppid: s.ppid === 'self' ? pid : s.ppid, started_at: '2026-01-01T00:00:00Z',
        cwd: '/tmp', session: s.session || 'conv-A',
        hook_at: s.hook_at === undefined ? null : s.hook_at === '__NOW__' ? new Date().toISOString() : s.hook_at,
      }));
    } else if (s.link) {
      symlinkSync(join(root, s.to), join(root, s.link));
    } else if (s.breaker) {
      const key = createHash('sha256').update(s.breaker.session).digest('hex').slice(0, 12);
      put(join(root, 'tmp', `cs-redirect-${key}`), s.breaker.content);
    } else if (s.age) {
      const t = new Date(Date.now() - s.age.seconds * 1000);
      utimesSync(join(root, s.age.path), t, t);
    } else {
      buildWorld(root, [s]);
      // An agent of Codex can run this suite: its host reads config.toml alone.
      if (/"mcpServers".*codescout/s.test(s.file ? s.content : '')) {
        put(join(root, 'home', '.codex', 'config.toml'), '[mcp_servers.codescout]\ncommand = "codescout"\n');
      }
    }
  }
}

/** The environment the hooks run in: hermetic profile, home, state and temp dir. */
export function hooksEnv(root, extra = {}) {
  return sub({
    CLAUDE_CONFIG_DIR: '{ROOT}/cfg',
    HOME: '{ROOT}/home',
    XDG_STATE_HOME: '{ROOT}/state',
    TMPDIR: '{ROOT}/tmp',
    ...extra,
  }, root);
}

/** The environment of a hook PROCESS: the hermetic world and PATH, nothing of the machine's. */
export function processEnv(root, extra = {}) {
  return { PATH: process.env.PATH, ...hooksEnv(root, extra) };
}

const ISO = /\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z/g;
// A time within ten minutes of now was written by the run itself and reads `<now>`; an older one is data.
const stamp = (m) => (Math.abs(Date.now() - Date.parse(m)) < 600_000 ? '<now>' : m);

/** path (relative to root) -> text, or `-> target` for a symlink; `.git` entries are left out. */
export function snapshot(root) {
  const out = {};
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (name === '.git') continue;
      const p = join(dir, name);
      const st = lstatSync(p);
      const rel = relative(root, p);
      if (st.isSymbolicLink()) out[rel] = `-> ${readlinkSync(p)}`;
      else if (st.isDirectory()) { out[rel] = '<dir>'; walk(p); }
      else out[rel] = readFileSync(p, 'utf8').replace(ISO, stamp).replaceAll(`"ppid":${process.pid}`, '"ppid":"self"');
    }
  };
  walk(root);
  return out;
}

/** What a step changed: created or rewritten paths with their text, removed paths as null. */
export function delta(before, after) {
  const d = {};
  for (const k of Object.keys(after)) if (before[k] !== after[k]) d[k] = after[k];
  for (const k of Object.keys(before)) if (!(k in after)) d[k] = null;
  return d;
}

/** The recorded outputs (one JSON text per hook) as the core's answer. */
export function expectedFrom(outputs) {
  const contexts = [];
  const res = {};
  for (const { stdout } of outputs) {
    if (!stdout) continue;
    const h = (JSON.parse(stdout).hookSpecificOutput) || {};
    if (h.additionalContext !== undefined) contexts.push(h.additionalContext);
    if (h.updatedInput !== undefined) res.updatedInput = h.updatedInput;
    if (h.updatedToolOutput !== undefined) res.updatedToolOutput = h.updatedToolOutput;
  }
  if (contexts.length) res.context = contexts.join('\n\n');
  return res;
}

const roots = [];
process.on('exit', () => { for (const r of roots) rmSync(r, { recursive: true, force: true }); });

/** A new empty directory (real path) removed when the test process ends. */
export function mkRoot() {
  const r = realpathSync(mkdtempSync(join(tmpdir(), 'hk-')));
  roots.push(r);
  return r;
}

/** An io whose environment, home, temp dir and state are the world's, not the machine's. */
export function worldIo(root, env = {}) {
  const base = nodeIo();
  const e = hooksEnv(root, env);
  return { ...base, env: (n) => (n in e ? e[n] : n === 'PATH' ? process.env.PATH : undefined), home: e.HOME, tmp: join(root, 'tmp') };
}

/** The stdout of one hook entry run as a process in the world. */
export function runEntry(hooksDir, hook, root, input, env = {}) {
  const r = spawnSync('node', [join(hooksDir, `${hook}.mjs`)], {
    input: JSON.stringify(input), env: processEnv(root, env), cwd: root, encoding: 'utf8', timeout: 30000,
  });
  if (r.status !== 0) throw new Error(`${hook} exited ${r.status}: ${r.stderr}`);
  return r.stdout;
}

/** Turn the world's root back into the {ROOT} placeholder, in any JSON value. */
export const back = (v, root) => JSON.parse(JSON.stringify(v).split(root).join('{ROOT}'));

/**
 * Replay one recorded case in lockstep: the hook ENTRIES as processes in one world (stdout and file
 * effects equal the recording), the CORE in-process in an identical second world (its answer equals
 * the recording's outputs merged, its file effects the recording's). `runCore(input, io, facts)`.
 */
export async function replayCase(c, hooksDir, runCore, assert) {
  const A = mkRoot();
  const B = mkRoot();
  buildHooksWorld(A, sub(c.setup, A));
  buildHooksWorld(B, sub(c.setup, B));
  for (const [i, st] of c.steps.entries()) {
    const where = `${c.name}, step ${i}`;
    const env = { ...c.env, ...st.env };
    const beforeA = snapshot(A);
    const inA = sub(st.input, A);
    for (const [k, h] of st.hooks_run.entries()) {
      assert.equal(back(runEntry(hooksDir, h, A, inA, env), A), st.outputs[k].stdout, `${where}: ${h} stdout`);
    }
    assert.deepEqual(back(delta(beforeA, snapshot(A)), A), st.files, `${where}: entry file effects`);

    const inB = sub(st.input, B);
    if (st.skipCore) {
      for (const h of st.hooks_run) runEntry(hooksDir, h, B, inB, env); // keep the worlds in step
      continue;
    }
    const beforeB = snapshot(B);
    const io = worldIo(B, env);
    const got = await runCore(inB, io, () => detectFacts(inB.cwd || process.cwd(), io));
    assert.deepEqual(back(got, B), expectedFrom(st.outputs), `${where}: core answer`);
    assert.deepEqual(back(delta(beforeB, snapshot(B)), B), st.files, `${where}: core file effects`);
  }
}

/**
 * A mod `$` backed by the real file system and real processes, exposing only what io-mod.mjs uses;
 * `runs` collects every process it starts.
 */
export function fakeDollar(root, env = {}, runs = []) {
  return {
    env: { get: async (n) => env[n] },
    session: { info: async () => ({ platform: 'linux' }) },
    plugin: { root },
    fs: {
      read: async (p) => readFileSync(p, 'utf8'),
      write: async (p, t) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, t); },
      exists: async (p) => existsSync(p),
      stat: async (p, o) => {
        const s = statSync(p);
        const r = { kind: s.isFile() ? 'file' : s.isDirectory() ? 'dir' : 'other', size: s.size, mtimeMs: s.mtimeMs, isLink: false };
        if (o && o.resolve) r.realPath = realpathSync(p);
        return r;
      },
      list: async (p) => readdirSync(p).map((name) => ({ name, kind: 'file', size: 0, mtimeMs: 0 })),
    },
    process: {
      // The plugin's data folder is the world's root, so the mod's temp dir (<data>/tmp) names the world's
      // tmp/, the TMPDIR of the command hooks (hooksEnv); modIo holds what lies under it in memory.
      hookEnv: async () => ({ CLAUDE_PLUGIN_DATA: root, CLAUDE_PLUGIN_ROOT: root }),
      run: async (argv, init = {}) => {
        runs.push(argv);
        const r = spawnSync(argv[0], argv.slice(1), { cwd: init.cwd, encoding: 'utf8' });
        if (r.error) throw r.error;
        return { exitCode: r.status ?? 1, stdout: r.stdout, stderr: r.stderr, isStdoutTruncated: false, isStderrTruncated: false };
      },
    },
  };
}

/** The io a mod gets in the world: modIo over fakeDollar, with the world's environment. */
export async function modWorldIo(root, env = {}, runs = []) {
  return modIo(fakeDollar(root, hooksEnv(root, env), runs));
}
