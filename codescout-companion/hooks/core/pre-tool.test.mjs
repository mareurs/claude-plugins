// node --test codescout-companion/hooks/core/pre-tool.test.mjs
// Every case of fixtures/pre-tool.json went through the pre-tool-guard.mjs that ran as a process
// before the port; its output is the expectation here, byte for byte. The suites
// tests/test-pre-tool-guard.sh and tests/test-bash-guards-merged.sh are all in it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, realpathSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { nodeIo } from '../io-node.mjs';
import { modIo } from '../io-mod.mjs';
import { isCodexHost as libIsCodexHost } from '../lib.mjs';
import { detectFacts, isCodexHost } from './lib-core.mjs';
import { norm } from './guard-rules.mjs';
import { preToolGuard, worktreeDenyReason, doorDenyReason } from './pre-tool.mjs';
import { buildWorld, sub, worldEnv, stepOps } from './fixtures/pre-tool-world.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const cases = JSON.parse(readFileSync(join(here, 'fixtures', 'pre-tool.json'), 'utf8'));
const sha = (s, n) => createHash('sha256').update(s).digest('hex').slice(0, n);
const tmp = () => realpathSync(mkdtempSync(join(tmpdir(), 'pt-')));
const roots = [];
const mkRoot = () => { const r = tmp(); roots.push(r); return r; };
process.on('exit', () => { for (const r of roots) rmSync(r, { recursive: true, force: true }); });

// An io whose environment, home, temp dir and host process are the case's, not the machine's.
function worldIo(root, env = {}, host = 'claude') {
  mkdirSync(join(root, 'tmp'), { recursive: true });
  const base = nodeIo();
  const e = worldEnv(root, env);
  const comm = `/proc/${base.pid}/comm`;
  return {
    ...base,
    env: (n) => (n in e ? e[n] : n === 'CS_COMPANION_HOST_ARMED' || n === 'CS_COMPANION_IGNORE_PROJECT_CONFIG' ? undefined : process.env[n]),
    home: e.HOME,
    tmp: join(root, 'tmp'),
    read: async (p) => (p === comm ? `${host}\n` : base.read(p)),
  };
}
const factsFor = (input, io) => () => detectFacts(norm(input.cwd || '') || process.cwd(), io);

for (const c of cases) {
  test(`fixture: ${c.name}`, async () => {
    const root = mkRoot();
    buildWorld(root, sub(c.setup, root));
    const io = worldIo(root, c.env, c.host);
    for (const st of c.steps) {
      stepOps(root, st);
      const input = sub(st.input, root);
      const got = await preToolGuard(input, io, factsFor(input, io));
      assert.deepEqual(got, sub(st.expected, root));
    }
  });
}

const PROJ = [{ git: 'proj' }, { file: 'proj/.mcp.json', content: '{"mcpServers":{"codescout":{"command":"/usr/local/bin/codescout"}}}' }];
const rd = (cwd, extra = {}) => ({ cwd, tool_name: 'Read', tool_input: { file_path: `${cwd}/a.rs` }, ...extra });

test('a crate folder with a pre-release or build version: the crate name has no version', async () => {
  for (const [dir, name] of [
    ['wasi-0.11.0+wasi-snapshot-preview1', 'wasi'], ['ort-sys-2.0.0-rc.11', 'ort-sys'], ['serde-1.0.195', 'serde'],
  ]) {
    const file = `/h/.cargo/registry/src/index.crates.io-abc123/${dir}/src/lib.rs`;
    for (const [tool_name, tool_input] of [['Read', { file_path: file }], ['Grep', { pattern: 'x', path: file }]]) {
      const root = mkRoot();
      const got = await preToolGuard({ cwd: `${root}/p`, tool_name, tool_input }, worldIo(root), { HAS_CODESCOUT: 'true', BLOCK_READS: 'true' });
      assert.match(got.deny, new RegExp(`crate '${name}'`), `${tool_name} ${dir}`);
    }
  }
});

test('no input: nothing', async () => {
  assert.deepEqual(await preToolGuard(null, nodeIo(), { HAS_CODESCOUT: 'true', BLOCK_READS: 'true' }), {});
});

test('facts may be an object, not only a function', async () => {
  const root = mkRoot();
  const io = worldIo(root);
  const input = rd(`${root}/p`);
  assert.ok((await preToolGuard(input, io, { HAS_CODESCOUT: 'true', BLOCK_READS: 'true' })).deny);
  assert.deepEqual(await preToolGuard(input, io, { HAS_CODESCOUT: 'false', BLOCK_READS: 'true' }), {});
  assert.deepEqual(await preToolGuard(input, io, { HAS_CODESCOUT: 'true', BLOCK_READS: 'false' }), {});
  assert.ok((await preToolGuard({ ...input, agent_id: 'a' }, io, { HAS_CODESCOUT: 'true', BLOCK_READS: 'false' })).deny);
});

test('detection is not asked when a Bash guard already refuses', async () => {
  const root = mkRoot();
  buildWorld(root, [{ git: 'main' }, { worktree: 'main/wt', of: 'main' }]);
  const io = worldIo(root);
  const input = { cwd: `${root}/main`, tool_name: 'Bash', tool_input: { command: 'git commit -m x' } };
  const got = await preToolGuard(input, io, () => { throw new Error('detection must not run'); });
  assert.match(got.deny, /Worktree-ambiguous/);
});

test('the state lands at the same paths: block markers and the breaker counter', async () => {
  const root = mkRoot();
  buildWorld(root, PROJ);
  const io = worldIo(root, { CS_COMPANION_HOST_ARMED: '1' });
  const cwds = [1, 2, 3].map((n) => `${root}/b${n}`);
  for (const cwd of cwds) {
    const input = rd(cwd, { session_id: 's-paths' });
    await preToolGuard(input, io, factsFor(input, io));
    const caller = join(root, 'tmp', `cs-block-${sha(`Read\t${cwd}\ts-paths\t`, 8)}`);
    const strike = join(root, 'tmp', `cs-block-${sha(`Read\t${cwd}`, 8)}`);
    assert.ok(existsSync(caller), `caller marker ${caller}`);
    assert.ok(existsSync(strike), `strike marker ${strike}`);
  }
  assert.equal(readFileSync(join(root, 'tmp', `cs-redirect-${sha('s-paths', 12)}`), 'utf8'), '3\tread_file');
  assert.equal(readdirSync(join(root, 'tmp')).length, 7);
});

test('a Bash strike keeps a bare counter (no probes)', async () => {
  const root = mkRoot();
  const io = worldIo(root, { CS_COMPANION_HOST_ARMED: '1' });
  for (const n of [1, 2]) {
    const input = { cwd: `${root}/c${n}`, tool_name: 'Bash', tool_input: { command: 'ls' }, session_id: 's-bare' };
    await preToolGuard(input, io, factsFor(input, io));
  }
  assert.equal(readFileSync(join(root, 'tmp', `cs-redirect-${sha('s-bare', 12)}`), 'utf8'), '2');
});

test('a parallel burst: exactly one caller gets the full reason', async () => {
  const root = mkRoot();
  const io = worldIo(root, { CS_COMPANION_HOST_ARMED: '1' });
  const input = rd(`${root}/p`, { session_id: 's-burst' });
  const got = await Promise.all([1, 2, 3, 4].map(() => preToolGuard(input, io, factsFor(input, io))));
  assert.equal(got.filter((g) => !g.deny.startsWith('BLOCKED (see previous message)')).length, 1);
});

test('without io.create the claim falls back to exists and write', async () => {
  const root = mkRoot();
  const io = { ...worldIo(root, { CS_COMPANION_HOST_ARMED: '1' }), create: undefined };
  const input = rd(`${root}/p`);
  const a = await preToolGuard(input, io, factsFor(input, io));
  const b = await preToolGuard(input, io, factsFor(input, io));
  assert.doesNotMatch(a.deny, /see previous message/);
  assert.match(b.deny, /^BLOCKED \(see previous message\)/);
});

// The two Bash guards are isolated: a throw in one never hides the other (fail open per guard).
const BOTH = 'git commit -m x && codescout call doc \'{"a":1}\' <<EOF\n`true`\nEOF';
test('a worktree guard that throws leaves the door-shell refusal', async () => {
  const root = mkRoot();
  buildWorld(root, [{ git: 'main' }, { worktree: 'main/wt', of: 'main' }]);
  const base = worldIo(root);
  const io = { ...base, realpath: async () => { throw new Error('boom'); } };
  const input = { cwd: `${root}/main`, tool_name: 'Bash', tool_input: { command: BOTH } };
  const got = await preToolGuard(input, io, { HAS_CODESCOUT: 'false', BLOCK_READS: 'false' });
  assert.match(got.deny, /is unquoted/);
  assert.doesNotMatch(got.deny, /Worktree-ambiguous/);
});

test('a door-shell guard that throws leaves the worktree refusal', async () => {
  const root = mkRoot();
  buildWorld(root, [{ git: 'main' }, { worktree: 'main/wt', of: 'main' }]);
  const io = worldIo(root);
  // The worktree guard reads the command first; the door guard's read is the second one.
  let reads = 0;
  const toolInput = { get command() { reads += 1; if (reads === 2) throw new Error('boom'); return BOTH; } };
  const input = { cwd: `${root}/main`, tool_name: 'Bash', tool_input: toolInput };
  const got = await preToolGuard(input, io, { HAS_CODESCOUT: 'false', BLOCK_READS: 'false' });
  assert.match(got.deny, /Worktree-ambiguous/);
  assert.doesNotMatch(got.deny, /is unquoted/);
});

test('both Bash guards are async with io last', async () => {
  const root = mkRoot();
  const io = worldIo(root);
  assert.equal(await worktreeDenyReason(null, io), null);
  assert.equal(await doorDenyReason(null, io), null);
  assert.equal(await doorDenyReason({ tool_name: 'Read' }, io), null);
});

// isCodexHost
const fakeComm = (comm, over = {}) => {
  const base = nodeIo();
  return { ...base, read: async (p) => (p === `/proc/${base.pid}/comm` ? `${comm}\n` : base.read(p)), ...over };
};
test('isCodexHost: agrees with lib.mjs where this process runs', async () => {
  assert.equal(await isCodexHost(nodeIo()), libIsCodexHost());
});
test('isCodexHost: a codex host is true, a claude host is false', async () => {
  assert.equal(await isCodexHost(fakeComm('codex')), true);
  assert.equal(await isCodexHost(fakeComm('claude')), false);
});
test('isCodexHost: false off Linux and without a pid', async () => {
  assert.equal(await isCodexHost(fakeComm('codex', { platform: 'darwin' })), false);
  assert.equal(await isCodexHost(fakeComm('codex', { pid: undefined })), false);
});

// No process on the hot path: a denied or exempt Read starts nothing, as the original read /proc.
test('a denied Read and an exempt Read make zero io.run calls on Linux', async () => {
  const root = mkRoot();
  let runs = 0;
  const base = worldIo(root, { CS_COMPANION_HOST_ARMED: '1' });
  // The hook (node) has a claude parent: the walk must reach it through /proc, not through ps.
  const proc = { [`/proc/${base.pid}/comm`]: 'node\n', [`/proc/${base.pid}/stat`]: `${base.pid} (node) S 424242 1 1 0\n`, '/proc/424242/comm': 'claude\n' };
  const io = {
    ...base, platform: 'linux',
    read: async (p) => (p in proc ? proc[p] : base.read(p)),
    run: async () => { runs += 1; throw new Error('no process'); },
  };
  const facts = { HAS_CODESCOUT: 'true', BLOCK_READS: 'true' };
  assert.ok((await preToolGuard(rd(`${root}/p`), io, facts)).deny);
  assert.deepEqual(await preToolGuard({ ...rd(`${root}/p`), tool_input: { file_path: `${root}/p/a.png` } }, io, facts), {});
  assert.equal(runs, 0);
});

test('a marker that vanished between calls is rewritten, not read as claimed (modIo)', async () => {
  const root = mkRoot();
  const { statSync } = await import('node:fs');
  const $ = {
    env: { get: async (n) => (n === 'CS_COMPANION_HOST_ARMED' ? '1' : undefined) },
    session: { info: async () => ({ platform: 'linux' }) },
    plugin: { root },
    fs: {
      read: async (p) => readFileSync(p, 'utf8'),
      write: async (p, t) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, t); },
      exists: async (p) => existsSync(p),
      stat: async (p) => { const s = statSync(p); return { kind: s.isFile() ? 'file' : 'dir', size: s.size, mtimeMs: s.mtimeMs }; },
    },
    process: { run: async () => { throw new Error('no process'); } },
  };
  const io = await modIo($);
  const facts = { HAS_CODESCOUT: 'true', BLOCK_READS: 'true' };
  const input = rd(`${root}/p`);
  const first = await preToolGuard(input, io, facts);
  assert.doesNotMatch(first.deny, /see previous message/);
  assert.match((await preToolGuard(input, io, facts)).deny, /see previous message/);
  // the markers are the mod's in-memory temp state: they vanish only through io.remove
  assert.equal(existsSync(join(root, '.tmp')), false, 'no marker on disk');
  for (const name of await io.list(io.tmp)) await io.remove(join(io.tmp, name));
  assert.doesNotMatch((await preToolGuard(input, io, facts)).deny, /see previous message/);
});

test('three parallel denials over modIo with slow fs calls: exactly one full reason', async () => {
  const root = mkRoot();
  const { statSync } = await import('node:fs');
  const tick = () => new Promise((r) => setTimeout(r, 2));
  const $ = {
    env: { get: async (n) => (n === 'CS_COMPANION_HOST_ARMED' ? '1' : undefined) },
    session: { info: async () => ({ platform: 'linux' }) },
    plugin: { root },
    fs: {
      read: async (p) => { await tick(); return readFileSync(p, 'utf8'); },
      write: async (p, t) => { await tick(); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, t); },
      exists: async (p) => { await tick(); return existsSync(p); },
      stat: async (p) => { await tick(); const s = statSync(p); return { kind: 'file', size: s.size, mtimeMs: s.mtimeMs }; },
    },
    process: { run: async () => { throw new Error('no process'); } },
  };
  const io = await modIo($);
  const facts = { HAS_CODESCOUT: 'true', BLOCK_READS: 'true' };
  const got = await Promise.all([1, 2, 3].map(() => preToolGuard(rd(`${root}/p`), io, facts)));
  assert.equal(got.filter((g) => !/^BLOCKED \(see previous message\)/.test(g.deny)).length, 1);
});

test('the stand-down never opens while the host lists codescout tools: five strikes, then a Write is still denied', async () => {
  const root = mkRoot();
  buildWorld(root, PROJ);
  const io = worldIo(root, { CS_COMPANION_HOST_ARMED: '1' });
  const facts = { HAS_CODESCOUT: 'true', BLOCK_READS: 'true', TOOLS_LISTED: 'true' };
  for (let n = 1; n <= 5; n++) {
    const input = rd(`${root}/t${n}`, { session_id: 's-listed' });
    assert.ok((await preToolGuard(input, io, facts)).deny, `strike ${n} denies`);
  }
  const w = { cwd: `${root}/t6`, tool_name: 'Write', tool_input: { file_path: `${root}/t6/x.txt`, content: 'x' }, session_id: 's-listed' };
  const got = await preToolGuard(w, io, facts);
  assert.ok(got.deny, 'a Write stays denied');
  assert.doesNotMatch(got.deny, /stands down on the next call/);
});

test('a subagent is told that a retry releases the guard only where that is true', async () => {
  const root = mkRoot();
  buildWorld(root, PROJ);
  const io = worldIo(root, { CS_COMPANION_HOST_ARMED: '1' });
  const facts = { HAS_CODESCOUT: 'true', BLOCK_READS: 'true' };
  const ask = (n, more) => preToolGuard(rd(`${root}/v${n}`, { session_id: `s-sub-${n}`, agent_id: 'a1b2c3d4e5f6a7b8c' }), io, { ...facts, ...more });
  const listed = (await ask(1, { TOOLS_LISTED: 'true' })).deny;
  assert.doesNotMatch(listed, /stands down|retrying releases/);
  assert.match(listed, /report .* to the agent that started you/);
  assert.match((await ask(2, {})).deny, /retrying releases it/);
});

test('deny texts state what codescout does', async () => {
  const root = mkRoot();
  buildWorld(root, PROJ);
  const io = worldIo(root, { CS_COMPANION_HOST_ARMED: '1' });
  const facts = { HAS_CODESCOUT: 'true', BLOCK_READS: 'true' };
  const deny = async (tool_name, tool_input, n) =>
    (await preToolGuard({ cwd: `${root}/w${n}`, tool_name, tool_input, session_id: `s-text-${n}` }, io, facts)).deny;
  const write = await deny('Write', { file_path: `${root}/w1/x.js`, content: 'x' }, 1);
  assert.match(write, /overwrite=true/);
  assert.doesNotMatch(write, /create or overwrite/);
  for (const text of [await deny('Grep', { pattern: 'x', path: `${root}/w2` }, 2), await deny('Glob', { pattern: '**/*.js' }, 3)])
    assert.doesNotMatch(text, /index/i); // grep and tree walk the disk
});

test('a long shell command is named by its start, a short one is echoed whole', async () => {
  const root = mkRoot();
  buildWorld(root, sub(PROJ, root));
  const io = worldIo(root);
  const reason = async (command) => {
    const input = { cwd: `${root}/proj`, session_id: `s-${command.length}`, tool_name: 'Bash', tool_input: { command } };
    return JSON.stringify(await preToolGuard(input, io, factsFor(input, io)));
  };
  const short = `make ${'a'.repeat(295)}`;
  const long = `make ${'a'.repeat(296)}`;
  assert.equal((await reason(short)).split(short).length, 3, 'the Command line and the call to use');
  const got = await reason(long);
  assert.ok(!got.includes(long));
  assert.ok(got.includes(`Command: ${long.slice(0, 200)}… (301 chars)`), got);
  assert.match(got, /run_command\(command=\\"the same command\\"\)/);
});

test('without the host list the stand-down still opens (a host that cannot list tools)', async () => {
  const root = mkRoot();
  buildWorld(root, PROJ);
  const io = worldIo(root, { CS_COMPANION_HOST_ARMED: '1' });
  const facts = { HAS_CODESCOUT: 'true', BLOCK_READS: 'true' };
  let got;
  for (let n = 1; n <= 4; n++) got = await preToolGuard(rd(`${root}/u${n}`, { session_id: 's-unlisted' }), io, facts);
  assert.match(got.context ?? '', /stood its guard down/);
});

// native_tools (Phase 2): the key lifts the refusal of Read, Edit and Write only, and only for a host that lists the tools.
const NATIVE_ON = { HAS_CODESCOUT: 'true', BLOCK_READS: 'true', NATIVE_TOOLS: 'true', TOOLS_LISTED: 'true' };
const nativeCalls = (cwd) => [
  { cwd, tool_name: 'Read', tool_input: { file_path: `${cwd}/src/a.rs` } },
  { cwd, tool_name: 'Edit', tool_input: { file_path: `${cwd}/src/a.rs`, old_string: 'a', new_string: 'b' } },
  { cwd, tool_name: 'Write', tool_input: { file_path: `${cwd}/src/a.rs`, content: 'x' } },
];

test('native_tools with the host listing tools: native Read, Edit and Write run unrefused', async () => {
  const root = mkRoot();
  const io = worldIo(root, { CS_COMPANION_HOST_ARMED: '1' });
  for (const input of nativeCalls(`${root}/p`)) {
    assert.deepEqual(await preToolGuard(input, io, NATIVE_ON), {}, input.tool_name);
    assert.deepEqual(await preToolGuard({ ...input, agent_id: 'a' }, io, NATIVE_ON), {}, `${input.tool_name} from a subagent`);
  }
});

test('native_tools without TOOLS_LISTED (Codex, OpenCode) still denies Read, Edit and Write', async () => {
  const root = mkRoot();
  const io = worldIo(root, { CS_COMPANION_HOST_ARMED: '1' });
  const { TOOLS_LISTED, ...facts } = NATIVE_ON;
  for (const input of nativeCalls(`${root}/p`)) {
    assert.ok((await preToolGuard(input, io, facts)).deny, input.tool_name);
    assert.ok((await preToolGuard(input, io, { ...facts, TOOLS_LISTED: 'false' })).deny, `${input.tool_name} TOOLS_LISTED false`);
  }
});

test('native_tools off (false or absent) still denies Read, Edit and Write with the tools listed', async () => {
  const root = mkRoot();
  const io = worldIo(root, { CS_COMPANION_HOST_ARMED: '1' });
  const off = { ...NATIVE_ON, NATIVE_TOOLS: 'false' };
  const { NATIVE_TOOLS, ...absent } = NATIVE_ON;
  for (const input of nativeCalls(`${root}/p`)) {
    assert.ok((await preToolGuard(input, io, off)).deny, `${input.tool_name} off`);
    assert.ok((await preToolGuard(input, io, absent)).deny, `${input.tool_name} absent`);
  }
});

test('native_tools on still denies Grep, Glob and Bash', async () => {
  const root = mkRoot();
  const io = worldIo(root, { CS_COMPANION_HOST_ARMED: '1' });
  const cwd = `${root}/p`;
  const calls = [
    { cwd, tool_name: 'Grep', tool_input: { pattern: 'x', path: `${cwd}/src` } },
    { cwd, tool_name: 'Glob', tool_input: { pattern: '**/*.rs' } },
    { cwd, tool_name: 'Bash', tool_input: { command: 'cat src/a.rs' } },
  ];
  for (const input of calls) assert.ok((await preToolGuard(input, io, NATIVE_ON)).deny, input.tool_name);
});

// The lexer reads every Bash command, so long text must stay linear: a word scan that runs past the closing
// backtick takes 28 s on the first of these, an arithmetic scan without the table of closers is as slow, and so is a
// search for a door call that starts again after every `(`.
test('the door guard reads long text in linear time', async () => {
  for (const text of ['`a`a'.repeat(128 * 1024), '$['.repeat(128 * 1024), '('.repeat(128 * 1024)]) {
    const start = performance.now();
    await doorDenyReason({ tool_name: 'Bash', tool_input: { command: text } }, null);
    assert.ok(performance.now() - start < 5000, `${text.slice(0, 4)}…: ${Math.round(performance.now() - start)} ms`);
  }
});
