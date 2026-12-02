import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, renameSync, readFileSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { writeAgentRecord, readAgentRoot } from './agent-records.mjs';
import { worktreeWriteDenyReason, dirtyCheckContext } from './edit-guards.mjs';
import { activateProjectContext } from './post-tool.mjs';
import { nodeIo } from '../io-node.mjs';

const fsPort = {
  exists: async (p) => existsSync(p),
  write: async (p, t) => { writeFileSync(p, t); },
  rename: async (a, b) => renameSync(a, b),
};

async function sandbox(fn) {
  const t = mkdtempSync(join(tmpdir(), 'cs-agent-records-'));
  try {
    await fn(t);
  } finally {
    rmSync(t, { recursive: true, force: true });
  }
}

test('a record is the value alone, with no temp file left', () => sandbox(async (t) => {
  mkdirSync(join(t, 'codescout', 'agent_calls'), { recursive: true });
  assert.equal(await writeAgentRecord(fsPort, { xdgStateHome: t }, 'agent_calls', 'toolu_1', 's/a'), true);
  assert.deepEqual(readdirSync(join(t, 'codescout', 'agent_calls')), ['toolu_1']);
  assert.equal(readFileSync(join(t, 'codescout', 'agent_calls', 'toolu_1'), 'utf8'), 's/a');
}));

test('no record where the server made no directory', () => sandbox(async (t) => {
  assert.equal(await writeAgentRecord(fsPort, { xdgStateHome: t }, 'agent_calls', 'toolu_1', 's/a'), false);
  assert.equal(existsSync(join(t, 'codescout')), false);
}));

test('the state home is HOME/.local/state when XDG_STATE_HOME is relative', () => sandbox(async (t) => {
  mkdirSync(join(t, '.local', 'state', 'codescout', 'agent_links'), { recursive: true });
  await writeAgentRecord(fsPort, { xdgStateHome: 'rel', home: t }, 'agent_links', 'ses_1', 'ses_0');
  assert.equal(readFileSync(join(t, '.local', 'state', 'codescout', 'agent_links', 'ses_1'), 'utf8'), 'ses_0');
}));

test('an unsafe key or value, or no state home, writes nothing', () => sandbox(async (t) => {
  const env = { xdgStateHome: t };
  for (const [key, value] of [['../x', 's/a'], ['', 's/a'], ['a'.repeat(129), 's/a'], ['k', ''], ['k', 'a\nb'], ['k', 'a'.repeat(513)]]) {
    assert.equal(await writeAgentRecord(fsPort, env, 'agent_calls', key, value), false);
  }
  assert.equal(await writeAgentRecord(fsPort, {}, 'agent_calls', 'k', 's/a'), false);
  assert.equal(existsSync(join(t, 'codescout')), false);
}));

// An answer over the inline limit: the server buffers it and the line is in `summary`.
const buffered = (moved, before = '') => [{ type: 'text', text: JSON.stringify({
  output_id: '@tool_1a2b',
  summary: `${before}activated · other (rw) · 3 memories · index: ok · moved: ${moved} · 2 workspace projects`,
  hint: 'read the buffer',
  buffered_bytes: 12000,
}) }];

// The server's two spellings (codescout src/tools/config/mod.rs).
const MOVED = [{ type: 'text', text: '{\n  "status": "ok",\n  "moved": "this subagent"\n}' }];

// A session in a pending linked worktree, a second repository with a dirty file, and a private io.tmp.
async function world(t) {
  const git = (cwd, ...args) => execFileSync('git', ['-C', cwd, '-c', 'user.email=t@t', '-c', 'user.name=t', ...args]);
  const repo = (name) => {
    const dir = join(t, name);
    mkdirSync(dir);
    git(dir, 'init', '-q');
    writeFileSync(join(dir, 'a.txt'), 'one\n');
    git(dir, 'add', 'a.txt');
    git(dir, 'commit', '-qm', 'one');
    return dir;
  };
  const main = repo('main');
  const wt = join(t, 'wt');
  git(main, 'worktree', 'add', '-q', wt);
  writeFileSync(join(wt, '.cs-worktree-pending'), '');
  const other = repo('other');
  writeFileSync(join(other, 'a.txt'), 'two\n');
  const tmp = join(t, 'tmp');
  mkdirSync(tmp);
  const io = { ...nodeIo(), tmp };
  const activate = (path, agent_id, { action = 'activate', response = MOVED } = {}) => activateProjectContext(
    { tool_name: 'mcp__codescout__workspace', tool_input: { action, path }, tool_response: response, session_id: 's1', cwd: wt, agent_id }, io);
  const write = (agent_id, extra = {}) => (
    { tool_name: 'mcp__codescout__edit_file', tool_input: { path: 'a.txt', ...extra }, session_id: 's1', cwd: wt, agent_id });
  return { main, wt, other, io, activate, write };
}

test('after its own activate a subagent may write, and nobody else is unblocked', () => sandbox(async (t) => {
  const { wt, other, io, activate, write } = await world(t);
  assert.match(await worktreeWriteDenyReason(write('a1'), io), /WORKTREE WRITE BLOCKED/);
  await activate(wt, 'a1');
  assert.equal(await worktreeWriteDenyReason(write('a1'), io), null);
  assert.equal(existsSync(join(wt, '.cs-worktree-pending')), true);
  assert.match(await worktreeWriteDenyReason(write(undefined), io), /BLOCKED/);
  assert.match(await worktreeWriteDenyReason(write('a2'), io), /BLOCKED/);
  // An explicit pin to another place is judged as before.
  assert.match(await worktreeWriteDenyReason(write('a1', { workspace: other }), io), /BLOCKED/);
}));

test('an activation that names no directory forgets the recorded one', () => sandbox(async (t) => {
  const { other, io, activate, write } = await world(t);
  await activate(other, 'a1');
  assert.equal(await readAgentRoot(write('a1'), io), other);
  await activate('some-project-id', 'a1');
  assert.equal(await readAgentRoot(write('a1'), io), null);
}));

test('the dirty warning names the file in the project the subagent activated', () => sandbox(async (t) => {
  const { other, io, activate, write } = await world(t);
  await activate(other, 'a1');
  const text = await dirtyCheckContext(write('a1'), io);
  assert.ok(text.includes(`\`${join(other, 'a.txt')}\` has uncommitted changes`), text);
  // The parent's relative path is still read in its own project, which is clean.
  assert.equal(await dirtyCheckContext(write(undefined), io), null);
}));

test('a buffered answer records the root too, also after a warning line', () => sandbox(async (t) => {
  const { other, io, activate, write } = await world(t);
  for (const [agent, before] of [['a1', ''], ['a2', 'warning: the index is stale\n']]) {
    await activate(other, agent, { response: buffered('this subagent', before) });
    assert.equal(await readAgentRoot(write(agent), io), other, agent);
  }
}));

test('only an activate the server says moved this subagent records a root', () => sandbox(async (t) => {
  const answers = [
    { action: 'register_library' },
    { response: [{ type: 'text', text: '{"ok":false,"error":"refused"}' }] },
    { response: [{ type: 'text', text: '{"status":"ok","moved":"every caller"}' }] },
    { response: buffered('every caller') },
    { response: [{ type: 'text', text: '{"status":"ok"}' }] },
  ];
  const { wt, io, activate, write } = await world(t);
  for (const answer of answers) {
    writeFileSync(join(wt, '.cs-worktree-pending'), '');
    const said = await activate(wt, 'a1', answer);
    assert.equal(await readAgentRoot(write('a1'), io), null, JSON.stringify(answer));
    // The main-agent branch: the worktree's pending marker is removed.
    assert.match(said, /switched to/, JSON.stringify(answer));
  }
}));

test('a relative activate records the directory the server moved to', () => sandbox(async (t) => {
  const { main, other, io, activate, write } = await world(t);
  await activate(other, 'a1');
  // The answer names the root.
  const answer = [{ type: 'text', text: JSON.stringify({ project_root: main, moved: 'this subagent' }) }];
  await activate('../main', 'a1', { response: answer });
  assert.equal(await readAgentRoot(write('a1'), io), main);
  // A buffered answer names none: the path resolves against the recorded root.
  await activate('../other/', 'a1', { response: buffered('this subagent') });
  assert.equal(await readAgentRoot(write('a1'), io), other);
}));

test('a first relative activate resolves against the session root', () => sandbox(async (t) => {
  const { other, io, activate, write } = await world(t);
  await activate('../other', 'a1', { response: buffered('this subagent') });
  assert.equal(await readAgentRoot(write('a1'), io), other);
}));
