import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync, renameSync, readFileSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { writeAgentRecord, readAgentRoot } from './agent-records.mjs';
import { editGuards, worktreeWriteDenyReason, dirtyCheckContext } from './edit-guards.mjs';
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

// The text the server answers with since codescout d0eec53f9 (src/tools/config/activation_text.rs).
const answered = (root, moved = 'this subagent') => [{ type: 'text', text:
  `activated other at ${root} · moved: ${moved}\nindex: up_to_date\nRelative paths resolve under project_root; no workspace= needed` }];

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

test('the text answer records the root it names, and leaves the marker of the session alone', () => sandbox(async (t) => {
  const { other, io: base, activate, write } = await world(t);
  const profile = join(t, 'profile');
  base.env = ((env) => (n) => (n === 'CLAUDE_CONFIG_DIR' ? profile : env(n)))(base.env);
  await activate('some-project-id', 'a1', { response: answered(other) });
  assert.equal(await readAgentRoot(write('a1'), base), other);
  assert.equal(existsSync(join(profile, 'codescout-active', 's1')), false);
  const named = [{ type: 'text', text: answered(other)[0].text.replace('activated other', 'activated look at me') }];
  await activate('some-project-id', 'a3', { response: named });
  assert.equal(await readAgentRoot(write('a3'), base), other, 'a project name that holds " at "');
  // The same words with `every caller` are the session's own move.
  await activate(other, 'a2', { response: answered(other, 'every caller') });
  assert.equal(await readAgentRoot(write('a2'), base), null);
  assert.equal(readFileSync(join(profile, 'codescout-active', 's1'), 'utf8'), other);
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

// A subagent that works in a linked worktree by pinning each call, while its own project is the main
// checkout. Friction 2026-12-21 (codescout box quality/frictions): one forgotten pin wrote to the main
// checkout. Its cwd is the main checkout, so the cwd of the call says nothing.
async function pinnedWorld(t) {
  const w = await world(t);
  rmSync(join(w.wt, '.cs-worktree-pending'));
  const io = { ...w.io, env: (n) => (n === 'CLAUDE_PROJECT_DIR' ? w.main : n === 'CLAUDE_CONFIG_DIR' ? join(t, 'profile') : w.io.env(n)) };
  const call = async (tool, agent_id, tool_input) => (await editGuards(
    { tool_name: `mcp__codescout__${tool}`, tool_input, session_id: 's1', cwd: w.main, agent_id }, io, { HAS_CODESCOUT: 'true', BLOCK_READS: 'false' })).deny ?? null;
  const edit = (agent_id, extra = {}) => call('edit_file', agent_id, { path: 'a.txt', ...extra });
  return { ...w, io, call, edit };
}

test('a subagent that pinned a worktree and forgets the pin on a write is refused, with both ways out', () => sandbox(async (t) => {
  const { main, wt, call, edit } = await pinnedWorld(t);
  assert.equal(await call('read_file', 'a1', { path: 'a.txt', workspace: wt }), null);
  const reason = await edit('a1');
  assert.ok(reason, 'the write would land in the main checkout');
  for (const part of [`resolves in ${main}`, `workspace="${wt}"`, `workspace="${main}"`]) assert.ok(reason.includes(part), `${part} in: ${reason}`);
  for (const tool of ['edit_code', 'create_file']) assert.ok(await call(tool, 'a1', { path: 'a.txt' }), tool);
}));

test('it is refused too when it had activated the main checkout before the pin', () => sandbox(async (t) => {
  const { main, wt, io, activate, call, edit } = await pinnedWorld(t);
  await activate(main, 'a1');
  assert.equal(await readAgentRoot({ session_id: 's1', agent_id: 'a1' }, io), main);
  await call('grep', 'a1', { pattern: 'x', workspace: wt });
  assert.ok(await edit('a1'));
}));

test('a pinned write, an absolute path, a read, the parent and another subagent pass', () => sandbox(async (t) => {
  const { main, wt, call, edit } = await pinnedWorld(t);
  await call('read_file', 'a1', { path: 'a.txt', workspace: wt });
  assert.equal(await edit('a2'), null);
  assert.equal(await edit(undefined), null);
  assert.equal(await call('read_file', 'a1', { path: 'a.txt' }), null);
  assert.equal(await edit('a1', { path: join(main, 'a.txt') }), null);
  assert.equal(await edit('a1', { workspace: wt }), null);
}));

test('the parent that pinned a worktree is not refused', () => sandbox(async (t) => {
  const { wt, call, edit } = await pinnedWorld(t);
  await call('read_file', undefined, { path: 'a.txt', workspace: wt });
  assert.equal(await edit(undefined), null);
}));

test('the last word wins: an activate after the pin, or a pin to the main checkout, ends the refusal', () => sandbox(async (t) => {
  const { main, wt, activate, call, edit } = await pinnedWorld(t);
  await call('read_file', 'a1', { path: 'a.txt', workspace: wt });
  assert.ok(await edit('a1'));
  await activate(main, 'a1');
  assert.equal(await edit('a1'), null, 'it chose the main checkout after the pin');
  await call('read_file', 'a2', { path: 'a.txt', workspace: wt });
  assert.equal(await edit('a2', { workspace: main }), null);
  assert.equal(await edit('a2'), null, 'its last pin is the main checkout');
}));

test('a subagent that activated a worktree, or whose project is another repository, is not refused for a pin elsewhere', () => sandbox(async (t) => {
  const { main, wt, other, activate, call, edit } = await pinnedWorld(t);
  const wt2 = join(t, 'wt2');
  execFileSync('git', ['-C', main, 'worktree', 'add', '-q', wt2]);
  await activate(wt2, 'a1');
  await call('read_file', 'a1', { path: 'a.txt', workspace: wt });
  assert.equal(await edit('a1'), null, 'it works in wt2 and only read wt');
  await activate(other, 'a2');
  await call('read_file', 'a2', { path: 'a.txt', workspace: wt });
  assert.equal(await edit('a2'), null);
}));

test('without a declared project or CLAUDE_PROJECT_DIR the cwd names the checkout', () => sandbox(async (t) => {
  const { main, wt, io } = await pinnedWorld(t);
  mkdirSync(join(main, 'src'));
  const bare = { ...io, env: (n) => (n === 'CLAUDE_PROJECT_DIR' ? undefined : io.env(n)) };
  const call = (tool, tool_input) => editGuards(
    { tool_name: `mcp__codescout__${tool}`, tool_input, session_id: 's1', cwd: join(main, 'src'), agent_id: 'a1' }, bare, { HAS_CODESCOUT: 'true', BLOCK_READS: 'false' });
  await call('read_file', { path: 'a.txt', workspace: wt });
  assert.ok((await call('edit_file', { path: 'a.txt' })).deny?.includes(`pass workspace="${main}"`));
}));

test('a buffer handle and a home path are no relative paths', () => sandbox(async (t) => {
  const { wt, call, edit } = await pinnedWorld(t);
  await call('read_file', 'a1', { path: 'a.txt', workspace: wt });
  // codescout answers a write outside the project with a handle to repeat as the path.
  assert.equal(await call('create_file', 'a1', { path: '@ack_944eb615' }), null);
  assert.equal(await edit('a1', { path: '~/notes.md' }), null);
  assert.ok(await edit('a1', { path: '@types/x.d.ts' }), 'a folder whose name starts with @');
}));

test('a relative path that already leads into the pinned worktree passes', () => sandbox(async (t) => {
  const { main, call, edit } = await pinnedWorld(t);
  const inner = join(main, '.worktrees', 'x');
  execFileSync('git', ['-C', main, 'worktree', 'add', '-q', inner]);
  await call('read_file', 'a1', { path: 'a.txt', workspace: inner });
  assert.equal(await edit('a1', { path: '.worktrees/x/a.txt' }), null);
  assert.ok(await edit('a1', { path: '.worktrees/xy/a.txt' }));
  assert.ok(await edit('a1'));
}));

test('the refusal repeats the pin as it was given, a subdirectory or a symlink too, in both ways out', () => sandbox(async (t) => {
  const { wt, call, edit } = await pinnedWorld(t);
  mkdirSync(join(wt, 'pkg'));
  symlinkSync(wt, join(t, 'link'));
  for (const pin of [join(wt, 'pkg'), join(t, 'link')]) {
    await call('read_file', 'a1', { path: 'a.txt', workspace: pin });
    const reason = await edit('a1');
    assert.ok(reason?.includes(`repeat this call with workspace="${pin}"`), reason);
    assert.ok(reason.includes(`workspace(action="activate", path="${pin}")`), reason);
  }
}));

test('a relative or empty pin is not kept', () => sandbox(async (t) => {
  const { call, edit } = await pinnedWorld(t);
  for (const workspace of ['', 'wt', '../wt']) await call('read_file', 'a1', { path: 'a.txt', workspace });
  assert.equal(await edit('a1'), null);
}));

test('the project the session declared is the one that counts, not its cwd', () => sandbox(async (t) => {
  const { main, wt, other, call, edit } = await pinnedWorld(t);
  mkdirSync(join(t, 'profile', 'codescout-active'), { recursive: true });
  const declare = (p) => writeFileSync(join(t, 'profile', 'codescout-active', 's1'), p);
  await call('read_file', 'a1', { path: 'a.txt', workspace: wt });
  for (const moved of [other, wt]) {
    declare(moved);
    assert.equal(await edit('a1'), null, moved);
  }
  declare(main);
  assert.ok(await edit('a1'));
}));

test('a pin to a worktree that is gone leaves the cwd check in force', () => sandbox(async (t) => {
  const { main, wt, io, call } = await pinnedWorld(t);
  const wt2 = join(t, 'wt2');
  execFileSync('git', ['-C', main, 'worktree', 'add', '-q', wt2]);
  await call('read_file', 'a1', { path: 'a.txt', workspace: wt2 });
  rmSync(wt2, { recursive: true });
  const got = await editGuards(
    { tool_name: 'mcp__codescout__edit_file', tool_input: { path: 'a.txt' }, session_id: 's1', cwd: wt, agent_id: 'a1' }, io, { HAS_CODESCOUT: 'true', BLOCK_READS: 'false' });
  assert.match(got.deny ?? '', /RELATIVE PATH IN A WORKTREE/);
}));
