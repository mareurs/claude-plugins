import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, realpathSync, existsSync, readFileSync, chmodSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { nodeIo } from '../io-node.mjs';
import * as legacy from '../lib.mjs';
import { detect } from '../detect.mjs';
import {
  resolveProjectRoot, gitLayout, isCodescoutTool, isWriteOperation, inputPath, callPaths, normalizedToolName,
  breakerFile, refreshLivenessStamp, resolveCodescoutBinary, detectFacts, ownAncestry, isCodexHost,
} from './lib-core.mjs';

const io = nodeIo();
const roots = [];
const tmp = () => { const r = realpathSync(mkdtempSync(join(tmpdir(), 'lib-core-'))); roots.push(r); return r; };
process.on('exit', () => { for (const r of roots) rmSync(r, { recursive: true, force: true }); });
const git = (cwd, ...a) => execFileSync('git', ['-C', cwd, ...a], { encoding: 'utf8' }).trim();
const initRepo = (dir) => {
  mkdirSync(dir, { recursive: true });
  execFileSync('git', ['init', '-q', dir]);
  git(dir, 'config', 'user.email', 't@t');
  git(dir, 'config', 'user.name', 't');
  writeFileSync(join(dir, 'f'), 'x');
  git(dir, 'add', 'f');
  git(dir, 'commit', '-qm', 'i');
};
// No pid: the host is not the agent that runs this suite.
const withEnv = (extra) => ({ ...io, pid: undefined, env: (n) => (n in extra ? extra[n] : io.env(n)) });
const withEnvPid = (extra) => ({ ...withEnv(extra), pid: process.pid });

test('resolveProjectRoot', async () => {
  const repo = tmp();
  mkdirSync(join(repo, '.git'));
  mkdirSync(join(repo, 'a', 'b'), { recursive: true });
  assert.equal(await resolveProjectRoot(join(repo, 'a', 'b'), io), repo);
  const cs = tmp();
  mkdirSync(join(cs, '.codescout'));
  writeFileSync(join(cs, '.codescout', 'project.toml'), '');
  mkdirSync(join(cs, 'x'));
  assert.equal(await resolveProjectRoot(join(cs, 'x'), io), cs);
  const bare = tmp();
  // the sandbox temp dir may itself sit inside a repository: a port that finds no marker
  assert.equal(await resolveProjectRoot(bare, { ...io, exists: async () => false }), bare);
  // a .git FILE (linked worktree) marks the root too
  const wt = tmp();
  writeFileSync(join(wt, '.git'), 'gitdir: /nowhere\n');
  mkdirSync(join(wt, 'q'));
  assert.equal(await resolveProjectRoot(join(wt, 'q'), io), wt);
});

test('resolveProjectRoot agrees with the legacy sync helper', async () => {
  const repo = tmp();
  mkdirSync(join(repo, '.git'));
  mkdirSync(join(repo, 'a'));
  for (const d of [repo, join(repo, 'a'), tmp()]) {
    assert.equal(await resolveProjectRoot(d, io), legacy.resolveProjectRoot(d));
  }
});

test('gitLayout on a repo equals git rev-parse', async () => {
  const repo = tmp();
  initRepo(repo);
  mkdirSync(join(repo, 'sub'));
  const l = await gitLayout(join(repo, 'sub'), io);
  assert.equal(l.topLevel, realpathSync(git(repo, 'rev-parse', '--show-toplevel')));
  assert.equal(l.gitDir, realpathSync(join(repo, git(repo, 'rev-parse', '--git-dir'))));
  assert.equal(l.commonDir, l.gitDir);
  assert.equal(l.isLinkedWorktree, false);
  assert.equal(git(join(repo, 'sub'), 'rev-parse', '--is-inside-work-tree'), 'true');
});

test('gitLayout in a linked worktree', async () => {
  const repo = tmp();
  initRepo(repo);
  const wt = join(tmp(), 'wt');
  git(repo, 'worktree', 'add', '-q', '-b', 'b2', wt);
  mkdirSync(join(wt, 'deep'));
  const l = await gitLayout(join(wt, 'deep'), io);
  assert.equal(l.topLevel, realpathSync(git(wt, 'rev-parse', '--show-toplevel')));
  assert.equal(l.isLinkedWorktree, true);
  assert.equal(realpathSync(l.commonDir), realpathSync(git(wt, 'rev-parse', '--path-format=absolute', '--git-common-dir')));
  assert.equal(realpathSync(l.gitDir), realpathSync(git(wt, 'rev-parse', '--path-format=absolute', '--git-dir')));
});

test('gitLayout: submodule-style gitdir without commondir is not linked; relative gitdir; outside', async () => {
  const t = tmp();
  mkdirSync(join(t, 'real'));
  mkdirSync(join(t, 'top'));
  writeFileSync(join(t, 'top', '.git'), 'gitdir: ../real\n');
  const l = await gitLayout(join(t, 'top'), io);
  assert.deepEqual(l, { topLevel: join(t, 'top'), gitDir: join(t, 'real'), commonDir: join(t, 'real'), isLinkedWorktree: false });
  writeFileSync(join(t, 'real', 'commondir'), '../common\n');
  const l2 = await gitLayout(join(t, 'top'), io);
  assert.equal(l2.commonDir, join(t, 'common'));
  assert.equal(l2.isLinkedWorktree, true);
  // the sandbox temp dir may itself sit inside a repo: use a root-less fake io
  const none = { ...io, ancestor: async () => null };
  assert.equal(await gitLayout(t, none), null);
});

// Compared with the files that Codex 0.180.0 changed for patches of these shapes (scripted model). The first is the recorded case.
test('callPaths: the files of a Codex patch, where Codex takes them from', () => {
  const recorded = JSON.parse(readFileSync(new URL('../../../tests/fixtures/codex-payloads/pre-patch-files.json', import.meta.url), 'utf8'));
  assert.deepEqual(callPaths(recorded), ['a.txt', 'sub/m.txt', 'b.txt', 'c.txt'].map((f) => `/probe/repo/${f}`));
  const paths = (...lines) => callPaths({ ...recorded, tool_input: { command: ['*** Begin Patch', ...lines, '*** End Patch'].join('\n') } });
  const in_repo = (...names) => names.map((n) => `/probe/repo/${n}`);
  assert.deepEqual(paths('*** Update File: a', '@@', ' *** Delete File: b', '-x', '+y'), in_repo('a'), 'a context line');
  assert.deepEqual(paths('*** Update File: a', '@@', '-*** Delete File: b', '+*** Add File: c'), in_repo('a'), 'changed lines');
  assert.deepEqual(paths('*** Add File: a', '+x', ' *** Delete File: b'), in_repo('a', 'b'), 'an indented header after an added file');
  assert.deepEqual(paths('\t*** Delete File: a'), in_repo('a'), 'an indented first header');
  assert.deepEqual(paths('*** Add File: a  \r', '+x\r'), in_repo('a'), 'spaces and CR at the end');
  assert.deepEqual(paths('*** Add File: ./sub/../a', '+x'), in_repo('a'), 'dots');
  assert.deepEqual(paths('*** Add File: a', '+x\u2028*** Delete File: b'), in_repo('a'), 'only a newline ends a line');
  assert.deepEqual(paths('*** Add File: /elsewhere/a', '+x', '*** Update File: a', '*** Update File: a'), ['/elsewhere/a', '/probe/repo/a'], 'absolute, twice');
  assert.deepEqual(callPaths({ ...recorded, tool_input: {} }), []);
});

test('callPaths: the one path of any other call, as the call gives it', () => {
  assert.deepEqual(callPaths({ tool_name: 'Edit', cwd: '/r', tool_input: { file_path: 'src/lib.rs' } }), ['src/lib.rs']);
  assert.deepEqual(callPaths({ tool_name: 'Edit', tool_input: {} }), []);
  assert.deepEqual(callPaths({ tool_name: 'Bash', tool_input: { command: '*** Add File: a' } }), []);
});

test('moved pure functions keep their cases', () => {
  assert.equal(normalizedToolName({ tool_name: 'Read' }), 'Read');
  assert.equal(normalizedToolName({ tool_name: 'read_file' }), 'Read');
  assert.equal(normalizedToolName({ tool_name: 'run_in_terminal' }), 'Bash');
  assert.equal(normalizedToolName({ tool_name: 'replace_string_in_file' }), 'Edit');
  assert.equal(inputPath({ tool_input: { file_path: 'src/lib.rs' } }), 'src/lib.rs');
  assert.equal(inputPath({ tool_input: { filePath: 'src/lib.rs' } }), 'src/lib.rs');
  assert.ok(isCodescoutTool({ tool_name: 'mcp__codescout__edit_code' }, ['edit_code']));
  assert.ok(isCodescoutTool({ tool_name: 'codescout_edit_code' }, ['edit_code']));
  assert.ok(isCodescoutTool({ tool_name: 'codescout/edit_code' }, ['edit_code']));
  assert.ok(isCodescoutTool({ tool_name: 'codescout-edit_code' }, ['edit_code']));
  assert.ok(!isCodescoutTool({ tool_name: 'other_edit_code' }, ['edit_code']));
  assert.ok(isWriteOperation({ tool_name: 'replace_string_in_file' }));
  assert.ok(isWriteOperation({ tool_name: 'codescout_edit_file' }));
  assert.ok(!isWriteOperation({ tool_name: 'read_file' }));
});

test('breakerFile matches lib.mjs; no session disables it', async () => {
  assert.equal(await breakerFile('abc', io), legacy.breakerFile('abc'));
  assert.equal(await breakerFile('', io), null);
  assert.equal(await breakerFile(undefined, io), null);
});

test('detectFacts finds a server by its key when a wrapper hides the word from command and args', async () => {
  const saved = { ...process.env };
  try {
    const home = tmp();
    process.env.HOME = home;
    delete process.env.CLAUDE_CONFIG_DIR;
    delete process.env.CS_COMPANION_HOST_ARMED;
    delete process.env.CS_COMPANION_IGNORE_PROJECT_CONFIG;
    const wrapped = tmp();
    writeFileSync(join(wrapped, '.mcp.json'), JSON.stringify({ mcpServers: { codescout: { command: '/opt/cs/bin/cs-mcp', args: ['start'] } } }));
    const other = tmp();
    writeFileSync(join(other, '.mcp.json'), JSON.stringify({ mcpServers: { files: { command: '/opt/bin/fs-mcp', args: ['start'] } } }));
    assert.equal((await detectFacts(wrapped, withEnv({}))).HAS_CODESCOUT, 'true');
    assert.equal(detect(wrapped, home, null).HAS_CODESCOUT, 'true');
    assert.equal((await detectFacts(other, withEnv({}))).HAS_CODESCOUT, 'false');
    assert.equal(detect(other, home, null).HAS_CODESCOUT, 'false');
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
  }
});

test('detectFacts agrees with detectFor', async () => {
  const saved = { ...process.env };
  try {
    const home = tmp();
    process.env.HOME = home;
    delete process.env.CLAUDE_CONFIG_DIR;
    delete process.env.CS_COMPANION_HOST_ARMED;
    delete process.env.CS_COMPANION_IGNORE_PROJECT_CONFIG;
    const cases = [];
    const mk = (fn) => { const d = tmp(); fn(d); cases.push(d); return d; };
    mk(() => {});
    mk((d) => writeFileSync(join(d, '.mcp.json'), JSON.stringify({ mcpServers: { cs: { command: 'codescout', args: ['start'] } } })));
    mk((d) => writeFileSync(join(d, '.mcp.json'), JSON.stringify({ mcpServers: { x: { command: 'node', args: ['/p/codescout/run.js'] } } })));
    mk((d) => writeFileSync(join(d, '.mcp.json'), 'not json'));
    mk((d) => {
      mkdirSync(join(d, '.claude'));
      writeFileSync(join(d, '.claude', 'codescout-companion.json'), JSON.stringify({ server_name: 'mine', block_reads: false }));
    });
    mk((d) => {
      mkdirSync(join(d, '.claude'));
      writeFileSync(join(d, '.claude', 'codescout-companion.json'), JSON.stringify({ block_reads: 'false' }));
      writeFileSync(join(d, '.claude', 'codescout-routing.json'), JSON.stringify({ server_name: 'later' }));
    });
    mk((d) => {
      mkdirSync(join(d, '.claude'));
      writeFileSync(join(d, '.claude', 'codescout-routing.json'), JSON.stringify({ server_name: 'later', block_reads: true }));
    });
    const check = async (label) => {
      for (const d of cases) {
        const want = legacy.detectFor(d);
        const got = await detectFacts(d, io);
        assert.deepEqual(got, { HAS_CODESCOUT: want.HAS_CODESCOUT, BLOCK_READS: want.BLOCK_READS, NATIVE_TOOLS: 'false' }, `${label}: ${d}`);
      }
    };
    await check('plain');
    // user-level config
    mkdirSync(join(home, '.claude'), { recursive: true });
    writeFileSync(join(home, '.claude', 'settings.json'), JSON.stringify({ mcpServers: { cs: { command: '/x/codescout' } } }));
    await check('user settings');
    process.env.CLAUDE_CONFIG_DIR = join(home, 'prof');
    await check('config dir without files');
    process.env.CS_COMPANION_HOST_ARMED = '1';
    await check('host armed');
    process.env.CS_COMPANION_IGNORE_PROJECT_CONFIG = '1';
    await check('ignore project config');
    // armed host forces presence only, never the block_reads opt-out
    const optOut = cases[4];
    delete process.env.CS_COMPANION_IGNORE_PROJECT_CONFIG;
    const armedFresh = tmp();
    mkdirSync(join(armedFresh, '.claude'));
    writeFileSync(join(armedFresh, '.claude', 'codescout-companion.json'), JSON.stringify({ block_reads: false }));
    process.env.HOME = tmp();
    process.env.CLAUDE_CONFIG_DIR = join(process.env.HOME, 'c');
    assert.deepEqual(await detectFacts(armedFresh, io), { HAS_CODESCOUT: 'true', BLOCK_READS: 'false', NATIVE_TOOLS: 'false' });
    assert.ok(optOut);
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
  }
});

test('detectFacts fails open', async () => {
  const bad = { ...io, stat: async () => { throw new Error('boom'); } };
  assert.deepEqual(await detectFacts('/x', bad), { HAS_CODESCOUT: 'false', BLOCK_READS: 'false', NATIVE_TOOLS: 'false' });
});

test('detectFacts reads native_tools from the deciding config file', async () => {
  const saved = { ...process.env };
  try {
    process.env.HOME = tmp();
    delete process.env.CLAUDE_CONFIG_DIR;
    delete process.env.CS_COMPANION_HOST_ARMED;
    delete process.env.CS_COMPANION_IGNORE_PROJECT_CONFIG;
    const on = tmp();
    mkdirSync(join(on, '.claude'));
    writeFileSync(join(on, '.claude', 'codescout-companion.json'), JSON.stringify({ native_tools: true }));
    assert.equal((await detectFacts(on, io)).NATIVE_TOOLS, 'true');
    const asString = tmp();
    mkdirSync(join(asString, '.claude'));
    writeFileSync(join(asString, '.claude', 'codescout-companion.json'), JSON.stringify({ native_tools: 'true' }));
    assert.equal((await detectFacts(asString, io)).NATIVE_TOOLS, 'true');
    const off = tmp();
    mkdirSync(join(off, '.claude'));
    writeFileSync(join(off, '.claude', 'codescout-companion.json'), JSON.stringify({ native_tools: false }));
    assert.equal((await detectFacts(off, io)).NATIVE_TOOLS, 'false');
    assert.equal((await detectFacts(tmp(), io)).NATIVE_TOOLS, 'false');
    // Every other value is off, as is a file that does not parse.
    for (const text of ['{"native_tools": 1}', '{"native_tools": null}', '{"native_tools": "false"}', 'not json']) {
      const dir = tmp();
      mkdirSync(join(dir, '.claude'));
      writeFileSync(join(dir, '.claude', 'codescout-companion.json'), text);
      assert.equal((await detectFacts(dir, io)).NATIVE_TOOLS, 'false', text);
    }
    // The first existing file decides: a companion file without the key beats a routing file that sets it.
    const first = tmp();
    mkdirSync(join(first, '.claude'));
    writeFileSync(join(first, '.claude', 'codescout-companion.json'), JSON.stringify({}));
    writeFileSync(join(first, '.claude', 'codescout-routing.json'), JSON.stringify({ native_tools: true }));
    assert.equal((await detectFacts(first, io)).NATIVE_TOOLS, 'false');
    process.env.CS_COMPANION_IGNORE_PROJECT_CONFIG = '1';
    assert.equal((await detectFacts(on, io)).NATIVE_TOOLS, 'false');
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
  }
});

test('resolveCodescoutBinary: PATH, configured command, cargo fallback, none', async () => {
  const home = tmp();
  const bin = join(home, 'bin');
  mkdirSync(bin);
  writeFileSync(join(bin, 'codescout'), '#!/bin/sh\n');
  chmodSync(join(bin, 'codescout'), 0o755);
  const cwd = tmp();
  assert.equal(await resolveCodescoutBinary(cwd, withEnv({ PATH: bin, HOME: home, CLAUDE_CONFIG_DIR: undefined })), join(bin, 'codescout'));
  assert.equal(await resolveCodescoutBinary(cwd, withEnv({ PATH: '', HOME: home, CLAUDE_CONFIG_DIR: undefined })), null);
  mkdirSync(join(home, '.cargo', 'bin'), { recursive: true });
  writeFileSync(join(home, '.cargo', 'bin', 'codescout'), '#!/bin/sh\n');
  assert.equal(await resolveCodescoutBinary(cwd, withEnv({ PATH: '', HOME: home, CLAUDE_CONFIG_DIR: undefined })), join(home, '.cargo', 'bin', 'codescout'));
  // the command configured in the project's .mcp.json beats the fixed fallbacks
  const custom = join(home, 'custom-codescout');
  writeFileSync(custom, '#!/bin/sh\n');
  writeFileSync(join(cwd, '.mcp.json'), JSON.stringify({ mcpServers: { cs: { command: custom } } }));
  assert.equal(await resolveCodescoutBinary(cwd, withEnv({ PATH: '', HOME: home, CLAUDE_CONFIG_DIR: undefined })), custom);
  // ~ in the configured command expands to home
  writeFileSync(join(cwd, '.mcp.json'), JSON.stringify({ mcpServers: { cs: { command: '~/custom-codescout' } } }));
  assert.equal(await resolveCodescoutBinary(cwd, withEnv({ PATH: '', HOME: home, CLAUDE_CONFIG_DIR: undefined })), custom);
});

// Claude Code reads ${CLAUDE_CONFIG_DIR:-$HOME}/.claude.json and no other .claude.json.
test('the user config is one .claude.json: a stray ~/.claude/.claude.json and another profile name nothing', async () => {
  const home = tmp();
  const cwd = tmp();
  const profile = tmp();
  mkdirSync(join(home, '.claude'));
  for (const [file, name] of [[join(home, '.claude', '.claude.json'), 'stray'], [join(home, '.claude.json'), 'real']]) {
    writeFileSync(join(home, name), '#!/bin/sh\n');
    writeFileSync(file, JSON.stringify({ mcpServers: { codescout: { command: join(home, name) } } }));
  }
  const at = (dir) => withEnv({ PATH: '', HOME: home, CLAUDE_CONFIG_DIR: dir });
  assert.equal(await resolveCodescoutBinary(cwd, at(undefined)), join(home, 'real'));
  assert.equal(await resolveCodescoutBinary(cwd, at(profile)), null);
  mkdirSync(join(cwd, '.claude'));
  writeFileSync(join(cwd, '.claude', 'codescout-companion.json'), JSON.stringify({ server_name: 'codescout' }));
  assert.equal(await resolveCodescoutBinary(cwd, at(profile)), null);
});

test('refreshLivenessStamp: stamps own slot, skips unstamped, other ppid and throttled ones', async () => {
  const home = tmp();
  const rv = join(home, '.local', 'state', 'codescout', 'servers');
  mkdirSync(rv, { recursive: true });
  const old = new Date(Date.now() - 10 * 60_000).toISOString();
  const fresh = new Date(Date.now() - 5_000).toISOString();
  const slot = (name, o) => writeFileSync(join(rv, name), JSON.stringify(o));
  slot('own.json', { ppid: process.pid, hook_at: old, session: 's' });
  slot('unstamped.json', { ppid: process.pid, hook_at: null, session: 's' });
  slot('throttled.json', { ppid: process.pid, hook_at: fresh, session: 's' });
  slot('other.json', { ppid: 999999, hook_at: old, session: 's' });
  writeFileSync(join(rv, 'broken.json'), '{');
  writeFileSync(join(rv, 'note.txt'), 'x');
  const env = withEnvPid({ HOME: home, XDG_STATE_HOME: undefined });
  const now = Date.now();
  await refreshLivenessStamp(env, now, 's');
  const read = (n) => JSON.parse(readFileSync(join(rv, n), 'utf8'));
  assert.equal(read('own.json').hook_at, new Date(now).toISOString());
  assert.equal(read('own.json').session, 's');
  assert.equal(read('unstamped.json').hook_at, null);
  assert.equal(read('throttled.json').hook_at, fresh);
  assert.equal(read('other.json').hook_at, old);
  assert.equal(readFileSync(join(rv, 'broken.json'), 'utf8'), '{');
  assert.ok(!existsSync(join(rv, 'own.json.tmp')), 'no staging file left');
  // no servers dir: a quiet no-op
  await refreshLivenessStamp(withEnvPid({ HOME: tmp(), XDG_STATE_HOME: undefined }), now);
});

// A mod has no pid, so its ancestry is empty and no slot can be its own: the folder is not even listed.
test('refreshLivenessStamp: without a pid it lists and reads nothing', async () => {
  const home = tmp();
  const rv = join(home, '.local', 'state', 'codescout', 'servers');
  mkdirSync(rv, { recursive: true });
  const old = new Date(Date.now() - 10 * 60_000).toISOString();
  writeFileSync(join(rv, 'own.json'), JSON.stringify({ ppid: process.pid, hook_at: old, session: 's' }));
  const touched = [];
  const base = withEnv({ HOME: home, XDG_STATE_HOME: undefined });
  const spy = { ...base, pid: undefined, list: async (p) => (touched.push(['list', p]), base.list(p)), read: async (p) => (touched.push(['read', p]), base.read(p)) };

  await refreshLivenessStamp(spy, Date.now(), 's');

  assert.deepEqual(touched, []);
  assert.equal(JSON.parse(readFileSync(join(rv, 'own.json'), 'utf8')).hook_at, old);
});

// Ancestry over a stubbed `ps`: parent table pid -> ppid.
const psIo = (platform, pid, table, over = {}) => {
  const calls = [];
  return {
    calls,
    io: {
      ...io, platform, pid,
      env: (n) => (n === 'CLAUDE_CONFIG_DIR' ? '/nonexistent-cfg' : n === 'HOME' ? '/nonexistent-home' : undefined),
      exists: async () => false,
      read: async () => null,
      run: async (argv) => {
        calls.push(argv);
        const p = Number(argv[argv.length - 1]);
        return p in table ? { exitCode: 0, stdout: `  ${table[p]}\n`, stderr: '' } : { exitCode: 1, stdout: '', stderr: '' };
      },
      ...over,
    },
  };
};

test('ownAncestry on darwin walks ps and stops at pid<=1, cycles and the 10-hop cap', async () => {
  const a = psIo('darwin', 500, { 500: 400, 400: 300, 300: 1 });
  assert.deepEqual([...(await ownAncestry(a.io))], [500, 400, 300]);
  assert.deepEqual(a.calls[0], ['ps', '-o', 'ppid=', '-p', '500']);
  const cyc = psIo('darwin', 9, { 9: 8, 8: 9 });
  assert.deepEqual([...(await ownAncestry(cyc.io))], [9, 8]);
  const chain = {};
  for (let i = 100; i < 130; i++) chain[i] = i + 1;
  const long = psIo('darwin', 100, chain);
  assert.equal((await ownAncestry(long.io)).size, 10);
});

test('ownAncestry stops at the nearest agent host (session registry row)', async () => {
  const a = psIo('darwin', 500, { 500: 400, 400: 300, 300: 1 }, {
    exists: async (p) => p === '/nonexistent-cfg/sessions/400.json',
  });
  assert.deepEqual([...(await ownAncestry(a.io))], [500, 400]);
});

test('ownAncestry: win32 gives {pid}; no pid gives the empty set', async () => {
  const w = psIo('win32', 77, { 77: 5 });
  assert.deepEqual([...(await ownAncestry(w.io))], [77]);
  assert.equal(w.calls.length, 0);
  const none = psIo('linux', undefined, {});
  assert.equal((await ownAncestry(none.io)).size, 0);
});

test('ownAncestry matches the original on this process (linux)', { skip: process.platform !== 'linux' }, async () => {
  const got = await ownAncestry({ ...io, pid: process.pid });
  assert.deepEqual([...got], [...legacy.ownAncestry()]);
});

test('refreshLivenessStamp without rename makes zero io.run calls and writes the stamp', async () => {
  const home = tmp();
  const rv = join(home, '.local', 'state', 'codescout', 'servers');
  mkdirSync(rv, { recursive: true });
  const old = new Date(Date.now() - 10 * 60_000).toISOString();
  writeFileSync(join(rv, 's.json'), JSON.stringify({ ppid: process.pid, hook_at: old }));
  let runs = 0;
  const base = withEnvPid({ HOME: home, XDG_STATE_HOME: undefined, CLAUDE_CONFIG_DIR: join(home, 'cfg') });
  const { rename, ...noRename } = base;
  // the agent-host row for our pid ends the ancestry walk, so no `ps` runs either
  const env = {
    ...noRename,
    rename: undefined,
    exists: async (p) => p === join(home, 'cfg', 'sessions', `${process.pid}.json`) || base.exists(p),
    run: async () => { runs++; return null; },
  };
  const now = Date.now();
  await refreshLivenessStamp(env, now);
  assert.equal(JSON.parse(readFileSync(join(rv, 's.json'), 'utf8')).hook_at, new Date(now).toISOString());
  assert.equal(existsSync(join(rv, 's.json.tmp')), false);
  assert.equal(runs, 0);
});

test('refreshLivenessStamp with rename writes through a temp file', async () => {
  const home = tmp();
  const rv = join(home, '.local', 'state', 'codescout', 'servers');
  mkdirSync(rv, { recursive: true });
  const old = new Date(Date.now() - 10 * 60_000).toISOString();
  writeFileSync(join(rv, 's.json'), JSON.stringify({ ppid: process.pid, hook_at: old }));
  const log = [];
  const base = withEnvPid({ HOME: home, XDG_STATE_HOME: undefined });
  const env = {
    ...base,
    write: async (p, t) => { log.push(['write', p]); return base.write(p, t); },
    rename: async (a, b) => { log.push(['rename', a, b]); return nodeIo().rename(a, b); },
  };
  const now = Date.now();
  await refreshLivenessStamp(env, now);
  assert.deepEqual(log, [['write', join(rv, 's.json.tmp')], ['rename', join(rv, 's.json.tmp'), join(rv, 's.json')]]);
  assert.equal(JSON.parse(readFileSync(join(rv, 's.json'), 'utf8')).hook_at, new Date(now).toISOString());
});

test('a Claude mod can refresh the session slot again when its scan throttle expires', async () => {
  const home = tmp();
  const rv = join(home, '.local', 'state', 'codescout', 'servers');
  const slot = join(rv, 's.json');
  mkdirSync(rv, { recursive: true });
  const now = Date.parse('2026-01-01T00:00:00.000Z');
  writeFileSync(slot, JSON.stringify({
    ppid: 4242, session: 'claude-session', hook_at: new Date(now - 60_000).toISOString(),
  }));
  const base = withEnvPid({ HOME: home, XDG_STATE_HOME: undefined });
  let scans = 0;
  const mod = {
    ...base,
    pid: undefined,
    claudePid: 4242,
    list: async (path) => { scans++; return base.list(path); },
  };

  await refreshLivenessStamp(mod, now, 'claude-session');
  await refreshLivenessStamp(mod, now + 59_999, 'claude-session');
  assert.equal(scans, 1);
  assert.equal(JSON.parse(readFileSync(slot, 'utf8')).hook_at, new Date(now).toISOString());

  await refreshLivenessStamp(mod, now + 60_000, 'claude-session');
  assert.equal(scans, 2);
  assert.equal(JSON.parse(readFileSync(slot, 'utf8')).hook_at, new Date(now + 60_000).toISOString());
});

// Linux ancestry reads /proc and never starts a process (the original reads /proc/<pid>/stat).
// `procIo` stubs /proc: stat lines per pid (comm may hold spaces and parentheses) and comm names.
const procIo = (pid, ppids, comms, over = {}) => {
  const calls = [];
  return {
    calls,
    io: {
      ...io, platform: 'linux', pid,
      env: (n) => (n === 'CLAUDE_CONFIG_DIR' ? '/nonexistent-cfg' : n === 'HOME' ? '/nonexistent-home' : undefined),
      exists: async () => false,
      run: async (argv) => { calls.push(argv); throw new Error('no process may start'); },
      read: async (p) => {
        let m = /^\/proc\/(\d+)\/stat$/.exec(p);
        if (m) return m[1] in ppids ? `${m[1]} (my (weird) cmd) S ${ppids[m[1]]} 1 1 0 -1 4194560\n` : null;
        m = /^\/proc\/(\d+)\/comm$/.exec(p);
        if (m) return m[1] in comms ? `${comms[m[1]]}\n` : null;
        return null;
      },
      ...over,
    },
  };
};

test('linux: ownAncestry walks /proc/<pid>/stat (comm with spaces and parentheses), no process', async () => {
  const a = procIo(500, { 500: 400, 400: 300, 300: 1 }, { 500: 'node', 400: 'bash', 300: 'claude' });
  assert.deepEqual([...(await ownAncestry(a.io))], [500, 400, 300]);
  assert.equal(a.calls.length, 0);
});

test('linux: a claude chain is not codex, a codex chain is, and an unreadable stat ends the walk', async () => {
  const claude = procIo(500, { 500: 400, 400: 300 }, { 500: 'node', 400: 'bash', 300: 'claude' });
  assert.equal(await isCodexHost(claude.io), false);
  const codex = procIo(500, { 500: 400, 400: 300 }, { 500: 'node', 400: 'sh', 300: 'codex' });
  assert.equal(await isCodexHost(codex.io), true);
  assert.equal(codex.calls.length, 0);
  const cut = procIo(500, { 500: 400 }, { 500: 'node', 400: 'bash' });
  assert.deepEqual([...(await ownAncestry(cut.io))], [500, 400]);
});

test('linux: the walk stops at an agy process, so the session that started agy is not an ancestor', async () => {
  for (const outer of ['claude', 'codex']) {
    const a = procIo(500, { 500: 400, 400: 300, 300: 200 }, { 500: 'node', 400: 'agy', 300: 'bash', 200: outer });
    assert.deepEqual([...(await ownAncestry(a.io))], [500, 400], outer);
    assert.equal(await isCodexHost(a.io), false, outer);
  }
});

test('darwin: ps is used; win32: nothing runs; isCodexHost is false off Linux without a process', async () => {
  const d = psIo('darwin', 500, { 500: 400, 400: 1 });
  assert.deepEqual([...(await ownAncestry(d.io))], [500, 400]);
  assert.ok(d.calls.length > 0);
  const d2 = psIo('darwin', 500, { 500: 400, 400: 1 });
  assert.equal(await isCodexHost(d2.io), false);
  assert.equal(d2.calls.length, 0);
  const w = psIo('win32', 77, { 77: 5 });
  assert.equal(await isCodexHost(w.io), false);
  assert.equal(w.calls.length, 0);
});

// repoLayout: git discovery with the HEAD rule, over real git as the oracle.
test('repoLayout: skips an empty .git dir, stops at a broken .git file, finds real repos', async () => {
  const { execFileSync } = await import('node:child_process');
  const { mkdtempSync, mkdirSync, writeFileSync, realpathSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { nodeIo } = await import('../io-node.mjs');
  const { repoLayout } = await import('./lib-core.mjs');
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'rl-')));
  try {
    const io = nodeIo();
    execFileSync('git', ['init', '-q', join(root, 'repo')]);
    mkdirSync(join(root, 'repo', 'a', '.git'), { recursive: true }); // empty: skipped
    mkdirSync(join(root, 'repo', 'b'), { recursive: true });
    writeFileSync(join(root, 'repo', 'b', '.git'), 'gitdir: /nonexistent/gitdir\n'); // broken file: not a repo
    mkdirSync(join(root, 'repo', 'b', 'deep'), { recursive: true });
    const top = (d) => { try { return execFileSync('git', ['-C', d, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
    for (const d of ['repo', 'repo/a', 'repo/b', 'repo/b/deep']) {
      const lay = await repoLayout(join(root, d), io);
      assert.equal(lay ? lay.topLevel : null, top(join(root, d)), d);
    }
    assert.equal(top(join(root, 'repo', 'a')), join(root, 'repo'));
    assert.equal(top(join(root, 'repo', 'b')), null);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a Claude Code process whose comm is its version ends the ancestry walk, in both copies', async () => {
  // 30 (the hook) < 20 (Claude Code) < 10 (codex)
  const world = (comm) => ({
    platform: 'linux', pid: 30, env: () => undefined, exists: async () => false,
    read: async (f) => {
      const [, pid, what] = /^\/proc\/(\d+)\/(comm|stat)$/.exec(f) ?? [];
      const row = { 30: ['node', 20], 20: [comm, 10], 10: ['codex', 1] }[pid];
      if (!row) return null;
      return what === 'comm' ? `${row[0]}\n` : `${pid} (${row[0]}) S ${row[1]} 0 0`;
    },
  });
  for (const comm of ['2.1.357', 'claude']) {
    assert.deepEqual([...(await ownAncestry(world(comm)))], [30, 20], comm);
    assert.equal(await isCodexHost(world(comm)), false, comm);
  }
  assert.equal(await isCodexHost(world('2.1')), true, 'control: another name is walked through');

  if (process.platform !== 'linux') return;
  const dir = tmp();
  for (const [name, want] of [['2.1.357', true], ['python3.14', false]]) {
    const f = join(dir, name); // the kernel names a script process after its file
    writeFileSync(f, '#!/bin/sh\necho up\nread x\n', { mode: 0o755 });
    const child = spawn(f, { stdio: ['pipe', 'pipe', 'ignore'] });
    try {
      await new Promise((r) => child.stdout.once('data', r));
      assert.equal(legacy.isClaudeProcess(child.pid), want, name);
    } finally {
      child.kill();
    }
  }
});
