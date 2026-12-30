// node --test codescout-companion/hooks/core/edit-guards.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, writeFileSync, realpathSync, chmodSync, rmSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { nodeIo } from '../io-node.mjs';
import { modIo } from '../io-mod.mjs';
import { fakeDollar } from './fixtures/hooks-world.mjs';
import { join as pjoin, dirname as pdirname } from './io.mjs';
import {
  editGuards,
  worktreeWriteDenyReason,
  relativeWriteDenyReason,
  constitutionDenyReason,
  dirtyCheckContext,
  principalStampInput,
} from './edit-guards.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const cases = JSON.parse(readFileSync(join(here, 'fixtures', 'edit-guards.json'), 'utf8'));
const R = '{ROOT}';
const git = (cwd, ...a) => execFileSync('git', ['-C', cwd, ...a], { stdio: 'ignore' });
const put = (p, c) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, c); };
const sub = (v, root) => JSON.parse(JSON.stringify(v).split(R).join(root));

const roots = [];
const tmp = () => { const r = realpathSync(mkdtempSync(join(tmpdir(), 'eg-'))); roots.push(r); return r; };
// With an empty `.git`, as in buildHooksWorld: no marker goes to a project above, such as a home under which TMPDIR lies.
const tmpProject = () => { const r = tmp(); mkdirSync(join(r, '.git')); return r; };
process.on('exit', () => { for (const r of roots) rmSync(r, { recursive: true, force: true }); });

function stubBin() {
  const bin = join(tmp(), 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'codescout'), '#!/bin/bash\necho "${CS_STUB_RESPONSE:-[]}"\n');
  chmodSync(join(bin, 'codescout'), 0o755);
  return bin;
}
const BIN = stubBin();
const ioWithStub = () => {
  const io = nodeIo();
  return { ...io, env: (n) => (n === 'PATH' ? `${BIN}:${io.env('PATH')}` : io.env(n)) };
};

function build(root, setup) {
  const env = {};
  for (const s of setup) {
    if (s.git) {
      const d = join(root, s.git);
      mkdirSync(d, { recursive: true });
      git(d, 'init', '-q'); git(d, 'config', 'user.email', 't@t'); git(d, 'config', 'user.name', 't');
      put(join(d, 'README.md'), 'init'); git(d, 'add', '.'); git(d, 'commit', '-qm', 'init');
    } else if (s.worktree) {
      mkdirSync(dirname(join(root, s.worktree)), { recursive: true });
      git(join(root, s.of), 'worktree', 'add', '-q', join(root, s.worktree), '-b', 'feature');
    } else if (s.file) put(join(root, s.file), s.content);
    else if (s.constitution) put(join(root, s.constitution, 'docs/boxes/constitution/constitution/readme.md'), '---\nkind: collection\n---\n');
    else if (s.env) Object.assign(env, s.env);
  }
  return env;
}

for (const c of cases) {
  test(`fixture: ${c.name}`, async () => {
    const root = tmp();
    const env = build(root, c.setup);
    const saved = process.env.CS_STUB_RESPONSE;
    process.env.CS_STUB_RESPONSE = env.CS_STUB_RESPONSE ?? '[]';
    try {
      const io = ioWithStub();
      for (const st of [c, ...(c.then || [])]) {
        const got = await editGuards(sub(st.input, root), io);
        assert.deepEqual(got, sub(st.expected, root));
      }
    } finally {
      if (saved === undefined) delete process.env.CS_STUB_RESPONSE; else process.env.CS_STUB_RESPONSE = saved;
      rmSync(root, { recursive: true, force: true });
    }
  });
}

test('a linked worktree whose .git is a file, cwd two levels below the top, decides like git rev-parse', async () => {
  const root = tmp();
  build(root, [{ git: 'main' }, { worktree: 'main/.worktrees/feature', of: 'main' }]);
  const wt = join(root, 'main/.worktrees/feature');
  const deep = join(wt, 'a', 'b');
  mkdirSync(deep, { recursive: true });
  put(join(wt, '.cs-worktree-pending'), '');
  const rp = (...a) => execFileSync('git', ['-C', deep, 'rev-parse', ...a], { encoding: 'utf8' }).trim();
  assert.notEqual(rp('--git-common-dir'), rp('--git-dir'));
  assert.equal(rp('--show-toplevel'), wt);
  const input = { tool_name: 'mcp__codescout__edit_file', cwd: deep, session_id: 's', tool_input: { path: 'x' } };
  const reason = await worktreeWriteDenyReason(input, nodeIo());
  assert.ok(reason && reason.includes(`You are in a worktree at: ${wt}\n`));
  // the main repo from a subdirectory is not a worktree
  const sub2 = join(root, 'main', 'q', 'r');
  mkdirSync(sub2, { recursive: true });
  put(join(root, 'main', '.cs-worktree-pending'), '');
  assert.equal(await worktreeWriteDenyReason({ ...input, cwd: sub2 }, nodeIo()), null);
  rmSync(root, { recursive: true, force: true });
});

// A stub Io over a map of path -> { kind: 'dir' | 'file', content }.
function mapIo(files, { sep = '/', counter = { run: 0 }, runResult } = {}) {
  const norm = (p) => p;
  const entries = new Map(Object.entries(files));
  const written = new Map();
  const stat = (p) => {
    if (entries.has(p)) return entries.get(p);
    if (written.has(p)) return { kind: 'file', content: written.get(p) };
    for (const k of [...entries.keys(), ...written.keys()]) if (k.startsWith(p + sep)) return { kind: 'dir', content: null };
    return null;
  };
  return {
    async read(p) { const e = stat(norm(p)); return e && e.kind === 'file' ? e.content : null; },
    async write(p, t) { written.set(p, t); },
    async exists(p) { return stat(p) !== null; },
    async stat(p) { const e = stat(p); return e ? { kind: e.kind, mtimeMs: 0, size: 0 } : null; },
    async realpath(p) { return p; },
    async list(p) {
      const out = new Set();
      for (const k of [...entries.keys(), ...written.keys()]) if (k.startsWith(p + sep)) out.add(k.slice(p.length + 1).split(sep)[0]);
      return [...out];
    },
    async remove() {}, async symlink() {},
    async ancestor(name, of) {
      let dir = of;
      for (;;) {
        const hit = pjoin(dir, name);
        const e = stat(hit);
        if (e) return { dir, content: e.kind === 'file' ? e.content : null };
        const up = pdirname(dir);
        if (up === dir) return null;
        dir = up;
      }
    },
    async run() { counter.run++; return runResult === undefined ? null : runResult; },
    pid: undefined, env: () => undefined, home: '/h', tmp: '/t', platform: sep === '\\' ? 'win32' : 'linux',
    async sha256(t) { return `h${t.length}`.padEnd(16, '0'); },
    written, counter,
  };
}

test('a Windows-path payload decides like its POSIX twin (stub Io, no real filesystem)', async () => {
  const mk = (top, sep) => {
    const j = (...p) => p.join(sep);
    const gitdir = j(top, '.git', 'worktrees', 'wt');
    return {
      [j(top, '.git')]: { kind: 'file', content: `gitdir: ${gitdir}\n` },
      [j(gitdir, 'commondir')]: { kind: 'file', content: '../..\n' },
      [j(top, '.cs-worktree-pending')]: { kind: 'file', content: '' },
      [j(top, 'src', 'a.rs')]: { kind: 'file', content: 'x' },
    };
  };
  const run = async (top, sep) => {
    const io = mapIo(mk(top, sep), { sep, runResult: { exitCode: 0, stdout: ' M src/a.rs\n', stderr: '' } });
    const input = { tool_name: 'mcp__codescout__edit_file', cwd: top, session_id: 's1', agent_id: 'ag',
      tool_input: { path: `${top}${sep}src${sep}a.rs` } };
    const out = await editGuards(input, io);
    const flat = (s) => (s === undefined ? s : s.split(top).join('{ROOT}').replace(/\\/g, '/'));
    return { deny: flat(out.deny), context: flat(out.context), stamped: out.updatedInput && out.updatedInput['dev.codescout.mcp/agentId'] };
  };
  const posix = await run('/repo', '/');
  const win = await run('C:\\repo', '\\');
  assert.ok(posix.deny && posix.deny.includes('WORKTREE WRITE BLOCKED'));
  assert.ok(posix.context && posix.context.includes('`src/a.rs`'));
  assert.equal(posix.stamped, 's1/ag');
  assert.deepEqual(win, posix);
});

test('constitutionDenyReason with no constitution file starts no process', async () => {
  const counter = { run: 0 };
  const io = mapIo({ '/repo/.git': { kind: 'dir' }, '/repo/docs/boxes/runtime/bugs/readme.md': { kind: 'file', content: '' } }, { counter });
  const input = { tool_name: 'Edit', cwd: '/repo', session_id: 's', tool_input: { file_path: 'src/x.rs' } };
  assert.equal(await constitutionDenyReason(input, io), null);
  assert.equal(counter.run, 0);
});

test('constitutionDenyReason with a constitution readme asks the binary (case-insensitive readme)', async () => {
  const counter = { run: 0 };
  const io = mapIo({ '/repo/.git': { kind: 'dir' }, '/repo/docs/boxes/b/constitution/README.md': { kind: 'file', content: '' } }, { counter });
  io.env = (n) => (n === 'PATH' ? '/bin' : undefined);
  const base = io.exists;
  io.exists = async (p) => p === '/bin/codescout' || base(p);
  const stat = io.stat;
  io.stat = async (p) => (p === '/bin/codescout' ? { kind: 'file', mtimeMs: 0, size: 1 } : stat(p));
  io.run = async () => { counter.run++; return { exitCode: 0, stdout: '[{"id":"C-1","tracker_id":"t","title":"T","rule":"R"}]', stderr: '' }; };
  const input = { tool_name: 'Edit', cwd: '/repo', session_id: 's', tool_input: { file_path: 'src/x.rs' } };
  assert.equal(await constitutionDenyReason(input, io), RULE_TEXT);
  assert.equal(counter.run, 1);
  assert.equal(await constitutionDenyReason(input, io), null);
});

test('one check that throws does not hide the others', async () => {
  const root = tmp();
  build(root, [{ git: 'main' }, { worktree: 'main/.worktrees/feature', of: 'main' }, { file: 'main/.worktrees/feature/.cs-worktree-pending', content: '' },
    { constitution: 'main/.worktrees/feature' }]);
  const wt = join(root, 'main/.worktrees/feature');
  const io = { ...nodeIo(), run: async () => { throw new Error('boom'); } };
  const out = await editGuards({ tool_name: 'mcp__codescout__edit_file', cwd: wt, session_id: 's-throw', agent_id: 'a', tool_input: { path: 'x' } }, io);
  assert.ok(out.deny.includes('WORKTREE WRITE BLOCKED'));
  assert.equal(out.updatedInput['dev.codescout.mcp/agentId'], 's-throw/a');
  rmSync(root, { recursive: true, force: true });
});

test('the checks are exported and return null for no input', async () => {
  const io = nodeIo();
  assert.equal(await worktreeWriteDenyReason(null, io), null);
  assert.equal(await constitutionDenyReason(null, io), null);
  assert.equal(await dirtyCheckContext(null, io), null);
  assert.equal(await principalStampInput(null, io), null);
});

// --- review fixes -------------------------------------------------------------------------------
import { symlinkSync } from 'node:fs';

const RULE_TEXT = '[C-1] T\nR\n\nCheck this change against the rule above. If it follows the rule, send the same call again. If not, change it first.';
const RULE = '[{"id":"C-1","tracker_id":"t1","title":"T","rule":"R"}]';
const withRule = async (fn) => {
  const saved = process.env.CS_STUB_RESPONSE;
  process.env.CS_STUB_RESPONSE = RULE;
  try { return await fn(); } finally { if (saved === undefined) delete process.env.CS_STUB_RESPONSE; else process.env.CS_STUB_RESPONSE = saved; }
};

test('constitutionDenyReason finds the constitution through a symlinked subdirectory cwd', async () => {
  const root = tmp();
  build(root, [{ git: 'mono' }, { constitution: 'mono' }, { file: 'mono/packages/app/x.rs', content: 'x' }]);
  symlinkSync(join(root, 'mono/packages/app'), join(root, 'app'));
  // The project-root walk of the symlinked cwd finds no `.git` below the temp root: an empty one here
  // stops it, so the seen-rules file lands inside the root and not beside a `.git` above the temp dir.
  mkdirSync(join(root, '.git'));
  const input = { tool_name: 'Edit', cwd: join(root, 'app'), session_id: `s-link-${process.pid}-${Date.now()}`, tool_input: { file_path: 'x.rs' } };
  const reason = await withRule(() => constitutionDenyReason(input, ioWithStub()));
  assert.equal(reason, RULE_TEXT);
  rmSync(root, { recursive: true, force: true });
});

test('a .git file without a gitdir line still marks the root for the constitution check', async () => {
  const root = tmp();
  build(root, [{ file: 'p/.git', content: 'junk\n' }, { constitution: 'p' }, { file: 'p/src/x.rs', content: 'x' }]);
  const input = { tool_name: 'Edit', cwd: join(root, 'p/src'), session_id: `s-junk-${process.pid}-${Date.now()}`, tool_input: { file_path: 'x.rs' } };
  assert.equal(await withRule(() => constitutionDenyReason(input, ioWithStub())), RULE_TEXT);
  rmSync(root, { recursive: true, force: true });
});

// codescout reads the rules of the main checkout in a linked worktree: the pre-check must not stop before it.
test('a linked worktree without a constitution gets the path rules of its main checkout, once', async () => {
  const root = tmp();
  build(root, [{ git: 'main' }, { worktree: 'main/.worktrees/feature', of: 'main' }, { constitution: 'main' }]);
  const wt = join(root, 'main/.worktrees/feature');
  mkdirSync(join(wt, 'src'));
  const asked = [];
  const base = ioWithStub();
  const io = { ...base, run: (argv, opts) => { asked.push(argv.slice(1)); return base.run(argv, opts); } };
  const input = { tool_name: 'Edit', cwd: join(wt, 'src'), session_id: 's-wt', tool_input: { file_path: join(wt, 'src/x.rs') } };
  assert.equal(await withRule(() => constitutionDenyReason(input, io)), RULE_TEXT);
  // The path starts at the root of the worktree, so the globs of the rule match it.
  assert.deepEqual(asked, [['constitution-check', '--path', 'src/x.rs', '--project', join(wt, 'src')]]);
  assert.equal(await withRule(() => constitutionDenyReason(input, io)), null);
  assert.ok(existsSync(join(wt, '.codescout/constitution-seen/s-wt.json')));
  assert.ok(!existsSync(join(root, 'main/.codescout')));
  rmSync(root, { recursive: true, force: true });
});

test('a linked worktree starts no process when neither it nor its main checkout has a constitution', async () => {
  const root = tmp();
  build(root, [{ git: 'main' }, { worktree: 'main/.worktrees/feature', of: 'main' }]);
  const wt = join(root, 'main/.worktrees/feature');
  const input = { tool_name: 'Edit', cwd: wt, session_id: 's-wt', tool_input: { file_path: 'x.rs' } };
  let ran = false;
  const io = { ...ioWithStub(), run: async () => { ran = true; return null; } };
  assert.equal(await constitutionDenyReason(input, io), null);
  assert.equal(ran, false);
  rmSync(root, { recursive: true, force: true });
});

test('the worktree deny of a symlinked cwd names the real top level, as git does', async () => {
  const root = tmp();
  build(root, [{ git: 'main' }, { worktree: 'main/.worktrees/feature', of: 'main' }]);
  const wt = join(root, 'main/.worktrees/feature');
  mkdirSync(join(wt, 'a', 'b'), { recursive: true });
  put(join(wt, '.cs-worktree-pending'), '');
  symlinkSync(join(wt, 'a', 'b'), join(root, 'link'));
  const reason = await worktreeWriteDenyReason(
    { tool_name: 'mcp__codescout__edit_file', cwd: join(root, 'link'), session_id: 's', tool_input: { path: 'x' } }, nodeIo());
  assert.ok(reason);
  assert.ok(reason.includes(`You are in a worktree at: ${wt}\n`));
  assert.ok(reason.includes(`workspace(action="activate", path="${wt}")`));
  assert.ok(!reason.includes(join(root, 'link')));
  rmSync(root, { recursive: true, force: true });
});

test('a throw outside every check-internal try does not hide the other checks (guarded)', async () => {
  const root = tmp();
  build(root, [{ git: 'main' }, { worktree: 'main/.worktrees/feature', of: 'main' }, { file: 'main/.worktrees/feature/.cs-worktree-pending', content: '' },
    { constitution: 'main/.worktrees/feature' }]);
  const wt = join(root, 'main/.worktrees/feature');
  const real = nodeIo();
  // sha256 (dirty check) and list (constitution check) sit outside the checks' own try blocks.
  const io = { ...real, sha256: async () => { throw new Error('boom'); }, list: async () => { throw new Error('boom'); } };
  const out = await editGuards({ tool_name: 'mcp__codescout__edit_file', cwd: wt, session_id: 's-g', agent_id: 'a', tool_input: { path: 'x' } }, io);
  assert.ok(out.deny.includes('WORKTREE WRITE BLOCKED'));
  assert.ok(!out.deny.includes('[C-1]'));
  assert.equal(out.context, undefined);
  assert.equal(out.updatedInput['dev.codescout.mcp/agentId'], 's-g/a');
  rmSync(root, { recursive: true, force: true });
});

// In the mod a process has a time limit (modIo.run: 5 s by default); one past it rejects in $.process.run
// and modIo.run answers null. The dirty check reads null as unknown: no advice, no error.
test('dirty check over modIo: a git status past its time limit gives no advice and no error', async () => {
  const root = tmp();
  build(root, [{ git: 'r' }]);
  const repo = join(root, 'r');
  put(join(repo, 'README.md'), 'changed');
  const input = (sid) => ({ tool_name: 'Edit', cwd: repo, session_id: sid, tool_input: { file_path: join(repo, 'README.md') } });
  // positive control: a git status that answers sees the change
  assert.match((await dirtyCheckContext(input('to-1'), nodeIo())) ?? '', /uncommitted/);
  const $ = fakeDollar(root);
  const inits = [];
  $.process.run = async (argv, init) => { inits.push(init); throw new Error('timed out after 5000 ms'); };
  assert.equal(await dirtyCheckContext(input('to-2'), await modIo($)), null);
  assert.equal(inits.length, 1);
  assert.equal(inits[0].timeoutMs, 5000);
});

test('an Explore or Plan subagent cannot write through the codescout file tools', async () => {
  const root = tmpProject();
  const io = nodeIo();
  for (const agent_type of ['Explore', 'Plan']) {
    for (const tool of ['edit_code', 'edit_file', 'create_file']) {
      const out = await editGuards({ tool_name: `mcp__codescout__${tool}`, cwd: root, session_id: 's-ro', agent_id: 'a1', agent_type, tool_input: { path: 'x' } }, io);
      assert.ok(out.deny.includes('READ-ONLY AGENT'), `${agent_type} ${tool}`);
      assert.ok(out.deny.includes(agent_type));
    }
  }
});

test('read-only agent guard: other agent types, the main agent and read tools pass', async () => {
  const root = tmpProject();
  const io = nodeIo();
  const call = (tool, extra) => editGuards({ tool_name: tool, cwd: root, session_id: 's-ro2', tool_input: { path: 'x' }, ...extra }, io);
  assert.ok(!(await call('mcp__codescout__edit_file', { agent_id: 'a1', agent_type: 'general-purpose' })).deny);
  assert.ok(!(await call('mcp__codescout__edit_file', {})).deny);
  assert.ok(!(await call('mcp__codescout__symbols', { agent_id: 'a1', agent_type: 'Explore' })).deny);
  assert.ok(!(await call('mcp__codescout__run_command', { agent_id: 'a1', agent_type: 'Explore' })).deny);
});

// ---------------------------------------------------------------------------------------------
// relative-write-guard — codescout resolves a relative path against its active project, and the
// shell cwd does not move it. A session whose cwd is a linked worktree but whose active project is
// another checkout writes into that checkout. Friction 2026-12-14 (codescout box quality/frictions):
// edit_file(path="src/prompts/mod.rs") from a worktree changed the shared main checkout.
function relativeWorld({ launched, declared } = {}) {
  const root = tmp();
  build(root, [{ git: 'main' }, { worktree: 'main/.worktrees/feature', of: 'main' }]);
  const main = join(root, 'main');
  const wt = join(main, '.worktrees', 'feature');
  const profile = join(root, 'profile');
  const base = nodeIo();
  const start = launched === 'worktree' ? wt : launched === 'none' ? undefined : main;
  const io = {
    ...base,
    env: (n) => (n === 'CLAUDE_PROJECT_DIR' ? start : n === 'CLAUDE_CONFIG_DIR' ? profile : base.env(n)),
  };
  if (declared) put(join(profile, 'codescout-active', 's1'), declared === 'worktree' ? wt : main);
  const input = (extra = {}) => ({
    tool_name: 'mcp__codescout__edit_file',
    cwd: wt,
    session_id: 's1',
    tool_input: { path: 'src/lib.rs', ...extra },
  });
  return { root, main, wt, io, input };
}

test('a relative path from a worktree, with the main checkout active, is refused and names both ways out', async () => {
  const { main, wt, io, input } = relativeWorld();
  const reason = await relativeWriteDenyReason(input(), io);
  assert.ok(reason, 'the write would land in the main checkout');
  assert.ok(reason.includes(main), reason);
  assert.ok(reason.includes(`workspace="${wt}"`), reason);
  assert.ok(reason.includes(join(wt, 'src/lib.rs')), reason);
});

test('a call pinned with workspace, or given an absolute path, is allowed', async () => {
  const { wt, io, input } = relativeWorld();
  assert.equal(await relativeWriteDenyReason(input({ workspace: wt }), io), null);
  assert.equal(await relativeWriteDenyReason(input({ path: join(wt, 'src/lib.rs') }), io), null);
});

test('a session that activated the worktree, or was launched in it, writes where it means to', async () => {
  const activated = relativeWorld({ declared: 'worktree' });
  assert.equal(await relativeWriteDenyReason(activated.input(), activated.io), null);
  const launched = relativeWorld({ launched: 'worktree' });
  assert.equal(await relativeWriteDenyReason(launched.input(), launched.io), null);
});

test('a session that declared the main checkout is refused even when it was launched in the worktree', async () => {
  const { io, input } = relativeWorld({ launched: 'worktree', declared: 'main' });
  assert.ok(await relativeWriteDenyReason(input(), io));
});

test('the main checkout, a read tool and an unknown active project are left alone', async () => {
  const { main, io, input } = relativeWorld();
  assert.equal(await relativeWriteDenyReason({ ...input(), cwd: main }, io), null);
  assert.equal(await relativeWriteDenyReason({ ...input(), tool_name: 'mcp__codescout__read_file' }, io), null);
  const unknown = relativeWorld({ launched: 'none' });
  assert.equal(await relativeWriteDenyReason(unknown.input(), unknown.io), null);
});

test('editGuards denies the relative write once, with the other guards untouched', async () => {
  const { io, input } = relativeWorld();
  const got = await editGuards(input(), io);
  assert.ok(got.deny && got.deny.includes('RELATIVE PATH'), JSON.stringify(got));
});
