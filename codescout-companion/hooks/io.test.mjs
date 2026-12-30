import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync, lstatSync, realpathSync } from 'node:fs';
import { join as pjoin } from 'node:path';
import { tmpdir } from 'node:os';
import { nodeIo } from './io-node.mjs';
import { modIo } from './io-mod.mjs';
import { join, dirname, basename, isAbsolute, relative, normalize, splitGlob } from './core/io.mjs';

const roots = [];
const mkRoot = () => { const r = mkdtempSync(pjoin(tmpdir(), 'io-test-')); roots.push(r); return r; };
process.on('exit', () => { for (const r of roots) rmSync(r, { recursive: true, force: true }); });

const ABC = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';

// A fake mod `$`, backed by real files; it exposes only the members io-mod uses.
function fakeDollar(root, envMap = {}, platform = 'linux') {
  return {
    env: { get: async (n) => envMap[n] },
    session: { info: async () => ({ platform }) },
    plugin: { root },
    fs: {
      // As the declaration says: a whole read, or a range, over 4 MiB rejects.
      read: async (p, o = {}) => {
        const buf = readFileSync(p);
        const ranged = o.offset !== undefined || o.length !== undefined;
        const slice = ranged ? buf.subarray(o.offset ?? 0, o.length === undefined ? undefined : (o.offset ?? 0) + o.length) : buf;
        if (slice.length > 4194304) throw new Error('read answer over 4 MiB');
        return o.as === 'bytes' ? { base64: slice.toString('base64') } : slice.toString('utf8');
      },
      write: async (p, t) => { mkdirSync(pjoin(p, '..'), { recursive: true }); writeFileSync(p, t); },
      exists: async (p) => existsSync(p),
      stat: async (p, o) => {
        const { statSync } = await import('node:fs');
        const s = statSync(p);
        const r = { kind: s.isFile() ? 'file' : s.isDirectory() ? 'dir' : 'other', size: s.size, mtimeMs: s.mtimeMs, isLink: false };
        if (o && o.resolve) r.realPath = realpathSync(p);
        return r;
      },
      list: async (p) => {
        const { readdirSync } = await import('node:fs');
        return readdirSync(p).map((name) => ({ name, kind: 'file', size: 0, mtimeMs: 0 }));
      },
      ancestors: async () => { throw new Error('io-mod must not rely on $.fs.ancestors for non-md names'); },
    },
    process: {
      run: async (argv, init = {}) => {
        const { spawnSync } = await import('node:child_process');
        const r = spawnSync(argv[0], argv.slice(1), { cwd: init.cwd, encoding: 'utf8' });
        if (r.error) throw r.error;
        return { exitCode: r.status ?? 1, stdout: r.stdout, stderr: r.stderr, isStdoutTruncated: false, isStderrTruncated: false };
      },
    },
  };
}

test('path helpers accept both separators and keep the input one', () => {
  assert.equal(join('C:\\a', 'b'), 'C:\\a\\b');
  assert.equal(join('/a', 'b'), '/a/b');
  assert.equal(join('/a/', '/b', '../c'), '/a/c');
  assert.equal(dirname('C:\\a\\b'), 'C:\\a');
  assert.equal(dirname('C:\\a'), 'C:\\');
  assert.equal(dirname('/a/b'), '/a');
  assert.equal(dirname('/a'), '/');
  assert.equal(dirname('a'), '.');
  assert.equal(basename('C:\\a\\b.txt'), 'b.txt');
  assert.equal(basename('/a/b/'), 'b');
  assert.equal(isAbsolute('C:\\x'), true);
  assert.equal(isAbsolute('/x'), true);
  assert.equal(isAbsolute('x/y'), false);
  assert.equal(relative('/a/b', '/a/c/d'), '../c/d');
  assert.equal(relative('C:\\a\\b', 'C:\\a\\b\\c'), 'c');
  assert.equal(normalize('C:\\a\\.\\b\\..\\c'), 'C:\\a\\c');
  assert.equal(normalize('/a//b/../c'), '/a/c');
});

for (const [label, make] of [
  ['nodeIo', async () => nodeIo()],
  ['modIo', async (root) => modIo(fakeDollar(root, { HOME: '/h', PATH: '/p' }))],
]) {
  test(`${label}: read, write, stat, list, remove`, async () => {
    const root = mkRoot();
    const io = await make(root);
    assert.equal(await io.read(pjoin(root, 'missing')), null);
    await io.write(pjoin(root, 'a', 'b', 'f.txt'), 'hi');
    assert.equal(await io.read(pjoin(root, 'a', 'b', 'f.txt')), 'hi');
    assert.equal(await io.exists(pjoin(root, 'a', 'b')), true);
    assert.equal((await io.stat(pjoin(root, 'a', 'b'))).kind, 'dir');
    const st = await io.stat(pjoin(root, 'a', 'b', 'f.txt'));
    assert.equal(st.kind, 'file');
    assert.equal(st.size, 2);
    assert.equal(await io.stat(pjoin(root, 'nope')), null);
    assert.deepEqual(await io.list(pjoin(root, 'a', 'b')), ['f.txt']);
    assert.deepEqual(await io.list(pjoin(root, 'nope')), []);
    assert.equal(await io.realpath(pjoin(root, 'a', '..', 'a')), realpathSync(pjoin(root, 'a')));
    await io.remove(pjoin(root, 'a'));
    assert.equal(existsSync(pjoin(root, 'a')), false);
  });

  test(`${label}: ancestor finds the nearest .git dir or file`, async () => {
    const root = mkRoot();
    const io = await make(root);
    mkdirSync(pjoin(root, 'repo', '.git'), { recursive: true });
    mkdirSync(pjoin(root, 'repo', 'x', 'y', 'z'), { recursive: true });
    const hit = await io.ancestor('.git', pjoin(root, 'repo', 'x', 'y', 'z'));
    assert.deepEqual(hit, { dir: pjoin(root, 'repo'), content: null });
    mkdirSync(pjoin(root, 'wt', 'sub'), { recursive: true });
    writeFileSync(pjoin(root, 'wt', '.git'), 'gitdir: /elsewhere\n');
    const hit2 = await io.ancestor('.git', pjoin(root, 'wt', 'sub'));
    assert.deepEqual(hit2, { dir: pjoin(root, 'wt'), content: 'gitdir: /elsewhere\n' });
    assert.equal(await io.ancestor('no-such-entry-xyz', pjoin(root, 'wt', 'sub')), null);
  });

  test(`${label}: run, sha256, symlink`, async () => {
    const root = mkRoot();
    const io = await make(root);
    const r = await io.run(['node', '-e', 'process.stdout.write("x")']);
    assert.equal(r.exitCode, 0);
    assert.equal(r.stdout, 'x');
    const bad = await io.run(['node', '-e', 'process.exit(3)']);
    assert.equal(bad.exitCode, 3);
    assert.equal(await io.run(['no-such-binary-xyz']), null);
    assert.equal(await io.sha256('abc'), ABC);
    mkdirSync(pjoin(root, 'target'));
    await io.symlink(pjoin(root, 'target'), pjoin(root, 'link'));
    assert.equal(lstatSync(pjoin(root, 'link')).isSymbolicLink(), true);
    assert.equal(typeof io.tmp, 'string');
    assert.ok(io.tmp.length > 0);
    assert.ok(['linux', 'darwin', 'win32'].includes(io.platform));
  });
}

test('modIo: a file over 4 MiB reads back byte-identical, and ancestor content too', async () => {
  const root = mkRoot();
  const io = await modIo(fakeDollar(root));
  // A 3-byte character straddles the 4 MiB boundary: bytes 4194303 to 4194305.
  const head = 'a'.repeat(4194303);
  const text = head + '€' + 'b'.repeat(6 * 1024 * 1024);
  writeFileSync(pjoin(root, 'big.txt'), text);
  assert.ok(Buffer.byteLength(text) > 10 * 1024 * 1024);
  assert.equal(await nodeIo().read(pjoin(root, 'big.txt')), text);
  assert.equal(await io.read(pjoin(root, 'big.txt')), text);
  assert.equal(await io.read(pjoin(root, 'missing.txt')), null);
  mkdirSync(pjoin(root, 'r', 'sub'), { recursive: true });
  writeFileSync(pjoin(root, 'r', 'MARK'), text);
  const hit = await io.ancestor('MARK', pjoin(root, 'r', 'sub'));
  assert.equal(hit.dir, pjoin(root, 'r'));
  assert.equal(hit.content, text);
});

test('nodeIo: env and home come from the process', async () => {
  const io = nodeIo();
  process.env.IO_TEST_VAR = 'v';
  assert.equal(io.env('IO_TEST_VAR'), 'v');
  assert.equal(io.env('IO_TEST_UNSET_XYZ'), undefined);
  delete process.env.IO_TEST_VAR;
  assert.ok(io.home.length > 0);
});

test('modIo: env answers from a snapshot read once; platform and tmp map', async () => {
  const root = mkRoot();
  const calls = [];
  const d = fakeDollar(root, { HOME: '/home/u', CLAUDE_CONFIG_DIR: '/cfg' }, 'windows');
  const get = d.env.get;
  d.env.get = async (n) => { calls.push(n); return get(n); };
  const io = await modIo(d);
  const seen = calls.length;
  assert.equal(io.env('HOME'), '/home/u');
  assert.equal(io.env('CLAUDE_CONFIG_DIR'), '/cfg');
  assert.equal(io.env('NOT_LISTED'), undefined);
  assert.equal(calls.length, seen, 'no further $.env.get after the snapshot');
  for (const n of [
    'HOME', 'USERPROFILE', 'CLAUDE_CONFIG_DIR', 'CS_COMPANION_HOST_ARMED', 'TMPDIR', 'TEMP', 'PATH',
    'XDG_STATE_HOME', 'CLAUDE_CODE_SESSION_ID', 'CS_EXPLORE_INJECT_FORCE', 'CS_PRINCIPAL_STAMP_SERVER', 'CS_COMPANION_IGNORE_PROJECT_CONFIG',
  ]) {
    assert.ok(calls.includes(n), `snapshot reads ${n}`);
  }
  assert.equal(io.home, '/home/u');
  assert.equal(io.platform, 'win32');
  assert.equal(io.tmp, `${root}/.tmp`);
  assert.equal((await modIo(fakeDollar(root, {}, 'macos'))).platform, 'darwin');
  assert.equal((await modIo(fakeDollar(root, {}, 'wsl'))).platform, 'linux');
  await io.write(`${io.tmp}/x.txt`, 'ok');
  assert.equal(await io.read(`${io.tmp}/x.txt`), 'ok');
  assert.equal(existsSync(pjoin(root, '.tmp')), false, 'the temp state is in memory');
});

test('modIo: tmp is <CLAUDE_PLUGIN_DATA>/tmp from $.process.hookEnv, asked once per plugin root', async () => {
  const root = mkRoot();
  const data = pjoin(mkRoot(), 'plugin-data');
  let asked = 0;
  const d = fakeDollar(root);
  d.process.hookEnv = async () => { asked++; return { CLAUDE_PLUGIN_DATA: data, CLAUDE_PLUGIN_ROOT: root }; };
  const io = await modIo(d);
  assert.equal(io.tmp, `${data}/tmp`);
  await io.write(`${io.tmp}/x.txt`, 'ok');
  assert.equal(await io.read(`${io.tmp}/x.txt`), 'ok');
  assert.equal(existsSync(pjoin(data, 'tmp')), false, 'the temp state is in memory');
  assert.equal(existsSync(pjoin(root, '.tmp')), false, 'nothing in the plugin folder');
  assert.equal((await modIo(d)).tmp, `${data}/tmp`);
  assert.equal(asked, 1, 'memoized per plugin root');
});

// `$.env` is the environment Claude Code was started with: measured live, it has no CLAUDE_PROJECT_DIR, or
// that of the session which started this one.
test('modIo: CLAUDE_PROJECT_DIR comes from $.process.hookEnv, never from $.env', async () => {
  const root = mkRoot();
  const d = fakeDollar(root, { CLAUDE_PROJECT_DIR: '/parent' });
  d.process.hookEnv = async () => ({ CLAUDE_PLUGIN_DATA: root, CLAUDE_PROJECT_DIR: '/launched' });
  assert.equal((await modIo(d)).env('CLAUDE_PROJECT_DIR'), '/launched');
  const bare = mkRoot();
  const b = fakeDollar(bare, { CLAUDE_PROJECT_DIR: '/parent' });
  b.process.hookEnv = async () => { throw new Error('cannot make the data folder'); };
  assert.equal((await modIo(b)).env('CLAUDE_PROJECT_DIR'), undefined);
});

test('modIo: a hookEnv that rejects, or names no data folder, falls back to <plugin root>/.tmp', async () => {
  const a = mkRoot();
  const da = fakeDollar(a);
  da.process.hookEnv = async () => { throw new Error('cannot make the data folder'); };
  assert.equal((await modIo(da)).tmp, `${a}/.tmp`);
  const b = mkRoot();
  const db = fakeDollar(b);
  db.process.hookEnv = async () => ({ CLAUDE_PLUGIN_ROOT: b });
  assert.equal((await modIo(db)).tmp, `${b}/.tmp`);
});

test('pid and rename: nodeIo has both, modIo has rename and no pid without CLAUDE_PID', async () => {
  const n = nodeIo();
  assert.equal(n.pid, process.pid);
  const root = mkdtempSync(pjoin(tmpdir(), 'io-rename-'));
  roots.push(root);
  writeFileSync(pjoin(root, 'a'), 'x');
  await n.rename(pjoin(root, 'a'), pjoin(root, 'b'));
  assert.ok(!existsSync(pjoin(root, 'a')));
  assert.equal(readFileSync(pjoin(root, 'b'), 'utf8'), 'x');
  const m = await modIo(fakeDollar(root, {}));
  assert.equal(m.pid, undefined);
  assert.equal(typeof m.rename, 'function');
});

test('nodeIo.create: true then false, and an existing file is left untouched', async () => {
  const f = pjoin(mkRoot(), 'marker');
  const io = nodeIo();
  assert.equal(await io.create(f, 'one'), true);
  assert.equal(await io.create(f, 'two'), false);
  assert.equal(readFileSync(f, 'utf8'), 'one');
});

test('nodeIo.create: a failure other than EEXIST rejects', async () => {
  const f = pjoin(mkRoot(), 'no-such-dir', 'marker');
  await assert.rejects(() => nodeIo().create(f, 'x'));
});

test('modIo.create: true then false; concurrent creates on one path give exactly one true', async () => {
  const root = mkRoot();
  const io = await modIo(fakeDollar(root));
  const f = pjoin(root, 'marker');
  assert.equal(await io.create(f, 'one'), true);
  assert.equal(await io.create(f, 'two'), false);
  assert.equal(readFileSync(f, 'utf8'), 'one');
  const g = pjoin(root, 'burst');
  const got = await Promise.all([1, 2, 3, 4, 5].map(() => io.create(g, 'x')));
  assert.equal(got.filter(Boolean).length, 1);
});

test('modIo.create: a file that already exists on disk is not claimed', async () => {
  const root = mkRoot();
  const f = pjoin(root, 'old');
  writeFileSync(f, 'earlier');
  assert.equal(await (await modIo(fakeDollar(root))).create(f, 'x'), false);
  assert.equal(readFileSync(f, 'utf8'), 'earlier');
});

// A fake `$` whose fs calls each take 2 ms, so parallel creates interleave at every await.
const slow = (root, over = {}) => {
  const d = fakeDollar(root);
  const tick = () => new Promise((r) => setTimeout(r, 2));
  for (const k of ['exists', 'write', 'read', 'stat']) {
    const f = d.fs[k];
    d.fs[k] = async (...a) => { await tick(); return f(...a); };
  }
  Object.assign(d.fs, over);
  return d;
};

test('modIo.create: three parallel creates with slow fs calls give exactly one true', async () => {
  const root = mkRoot();
  const io = await modIo(slow(root));
  const f = pjoin(root, 'marker');
  const got = await Promise.all([1, 2, 3].map(() => io.create(f, 'x')));
  assert.equal(got.filter(Boolean).length, 1);
});

test('modIo.create: after the file is deleted a later create is true again', async () => {
  const root = mkRoot();
  const io = await modIo(fakeDollar(root));
  const f = pjoin(root, 'marker');
  assert.equal(await io.create(f, 'x'), true);
  assert.equal(await io.create(f, 'x'), false);
  rmSync(f);
  assert.equal(await io.create(f, 'x'), true);
});

test('modIo.create: a write rejection reaches its caller and does not poison the next create', async () => {
  const root = mkRoot();
  let fail = true;
  const d = slow(root);
  const write = d.fs.write;
  d.fs.write = async (...a) => { if (fail) { fail = false; throw new Error('disk'); } return write(...a); };
  const io = await modIo(d);
  const f = pjoin(root, 'marker');
  const [a, b] = await Promise.allSettled([io.create(f, 'x'), io.create(f, 'x')]);
  assert.equal(a.status, 'rejected');
  assert.equal(b.status, 'fulfilled');
  assert.equal(b.value, true);
  assert.equal(await io.create(f, 'x'), false);
});

// The mod's temp state (window markers, the redirect breaker) lives in memory: a path under io.tmp never
// reaches `$.fs` or starts a process, so nothing piles up in the persistent data folder. All modIo of one
// mod process share it (the pre-tool group writes the breaker, the post group clears it).
test('modIo: every path under io.tmp is served from memory, shared by every modIo of the process', async () => {
  const root = mkRoot();
  const d = fakeDollar(root);
  const counts = {};
  const count = (name, f) => async (...a) => { counts[name] = (counts[name] || 0) + 1; return f(...a); };
  for (const k of Object.keys(d.fs)) d.fs[k] = count(`fs.${k}`, d.fs[k]);
  d.process.run = count('process.run', d.process.run);
  const io = await modIo(d);
  const t = io.tmp;
  const f = `${t}/cs-block-abc`;
  assert.equal(await io.read(f), null);
  assert.equal(await io.exists(f), false);
  assert.equal(await io.stat(f), null);
  const before = Date.now();
  await io.write(f, 'héllo');
  assert.equal(await io.read(f), 'héllo');
  assert.equal(await io.exists(f), true);
  const st = await io.stat(f);
  assert.equal(st.kind, 'file');
  assert.equal(st.size, 6, 'size in bytes');
  assert.ok(st.mtimeMs >= before && st.mtimeMs <= Date.now(), 'mtime is the time of the last write');
  assert.equal((await io.stat(t)).kind, 'dir');
  assert.deepEqual(await io.list(t), ['cs-block-abc']);
  assert.equal(await io.realpath(f), f);
  const hit = await io.ancestor('cs-block-abc', `${t}/x/y`);
  assert.deepEqual(hit, { dir: t, content: 'héllo' });
  // create: true once, false after, true again after remove; a burst gives one true
  assert.equal(await io.create(`${t}/m`, ''), true);
  assert.equal(await io.create(`${t}/m`, ''), false);
  const burst = await Promise.all([1, 2, 3, 4].map(() => io.create(`${t}/b`, '')));
  assert.equal(burst.filter(Boolean).length, 1);
  await io.remove(`${t}/m`);
  assert.equal(await io.exists(`${t}/m`), false);
  assert.equal(await io.create(`${t}/m`, ''), true);
  // a second modIo of the same plugin sees the same state; removing the folder removes what is under it
  const io2 = await modIo(d);
  assert.equal(await io2.read(f), 'héllo');
  await io2.remove(t);
  assert.equal(await io.exists(f), false);
  assert.deepEqual(await io.list(t), []);
  assert.deepEqual(counts, {}, 'no $.fs call and no process for a temp path');
  assert.equal(existsSync(pjoin(root, '.tmp')), false);
  // a path beside the temp folder (same prefix, not under it) is a real file
  await io.write(`${t}-other/f`, 'disk');
  assert.equal(readFileSync(pjoin(root, '.tmp-other', 'f'), 'utf8'), 'disk');
  assert.equal(counts['fs.write'], 1);
});

// The command hooks had Claude Code's hook timeout as a backstop; in the mod a hanging git would hold the
// tool call, so modIo.run gives each process 5 s unless the caller names its own limit. A process past
// its limit rejects in `$.process.run` (the declaration), which modIo.run answers as null.
test('modIo.run: timeoutMs is 5000 unless the caller gives one; a process past its limit is null', async () => {
  const d = fakeDollar(mkRoot());
  const inits = [];
  d.process.run = async (argv, init = {}) => {
    inits.push(init);
    if (argv[0] === 'hangs') throw new Error('timed out after 5000 ms');
    return { exitCode: 0, stdout: 'ok', stderr: '' };
  };
  const io = await modIo(d);
  await io.run(['git', 'status']);
  await io.run(['git', 'status'], { cwd: '/x' });
  await io.run(['ps'], { timeoutMs: 2000 });
  assert.deepEqual(inits.map((i) => i.timeoutMs), [5000, 5000, 2000]);
  assert.equal(inits[1].cwd, '/x');
  assert.equal(await io.run(['hangs']), null);
});

// `cmd /c` parses its line again, and a path starting with `-` reads as an option: remove and symlink put
// `--` before their paths on POSIX, and on win32 a path holding & | < > ^ % starts no process (remove
// does nothing, symlink rejects as a failed link, so the caller's fail-open handles it).
test('modIo.remove and symlink: -- before the paths; on win32 a path cmd would parse again starts nothing', async () => {
  const root = mkRoot();
  const runs = [];
  const make = async (platform) => {
    const d = fakeDollar(root, {}, platform);
    d.process.run = async (argv) => { runs.push(argv); return { exitCode: 0, stdout: '', stderr: '' }; };
    return modIo(d);
  };
  const lin = await make('linux');
  await lin.remove(`${root}/-rf`);
  await lin.symlink('-target', '-link');
  assert.deepEqual(runs, [['rm', '-rf', '--', `${root}/-rf`], ['ln', '-s', '--', '-target', '-link']]);
  runs.length = 0;
  const win = await make('windows');
  for (const bad of ['C:\\a&b', 'C:\\a|b', 'C:\\a<b', 'C:\\a>b', 'C:\\a^b', 'C:\\a%b']) {
    assert.equal(await win.remove(bad), undefined, bad);
    await assert.rejects(() => win.symlink('C:\\target', bad), /symlink/, bad);
    await assert.rejects(() => win.symlink(bad, 'C:\\link'), /symlink/, bad);
  }
  assert.deepEqual(runs, []);
  await win.symlink('C:\\target', 'C:\\link');
  assert.deepEqual(runs, [['cmd', '/c', 'mklink', '/J', 'C:\\link', 'C:\\target']]);
});

// A core that reads a new variable must list its literal in modIo's snapshot, or a mod reads undefined.
test('modIo: every variable a core reads through io.env is in the snapshot', async () => {
  const { readdirSync } = await import('node:fs');
  const here = new URL('./', import.meta.url);
  const snapshotSrc = readFileSync(new URL('io-mod.mjs', here), 'utf8');
  const names = new Set();
  const coreDir = new URL('core/', here);
  for (const f of readdirSync(coreDir)) {
    if (!f.endsWith('.mjs') || f.endsWith('.test.mjs')) continue;
    for (const m of readFileSync(new URL(f, coreDir), 'utf8').matchAll(/\benv\('([A-Za-z_][A-Za-z0-9_]*)'\)/g)) names.add(m[1]);
  }
  assert.ok(names.size >= 8, `found the names a core reads (${[...names].join(', ')})`);
  names.delete('CLAUDE_PROJECT_DIR'); // from $.process.hookEnv, tested above
  for (const n of names) assert.ok(snapshotSrc.includes(`$.env.get('${n}')`), `io-mod.mjs snapshots ${n}`);
});

test('splitGlob: the fixed start of a pattern outside `path` becomes the path', () => {
  for (const [pattern, path, want] of [
    ['*.ts', 'lib', { path: 'lib', glob: '*.ts' }],
    ['../x/*.ts', undefined, { path: '../x', glob: '*.ts' }],
    ['../x/*.ts', '/p/lib', { path: '/p/x', glob: '*.ts' }],
    ['./*.ts', undefined, { path: '.', glob: '*.ts' }],
    ['/p/[a]/*.ts', '/elsewhere', { path: '/p', glob: '[a]/*.ts' }],
    ['/p/src/', undefined, { path: '/p/src', glob: '*' }],
    ['/', undefined, { path: '/', glob: '*' }],
    ['C:\\p\\**\\*.ts', undefined, { path: 'C:/p', glob: '**/*.ts' }],
  ]) assert.deepEqual(splitGlob(pattern, path), want, pattern);
});
