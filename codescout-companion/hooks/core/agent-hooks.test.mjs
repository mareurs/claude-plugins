// node --test codescout-companion/hooks/core/agent-hooks.test.mjs
// Every case of fixtures/agent-hooks.json went through pre-task-hint.mjs and explore-inject.mjs as
// they ran as processes before the port (commit 2852bf58); their stdout and file effects are the
// expectation here, byte for byte. Each case runs twice in lockstep: the hook ENTRIES as processes
// (stdout equals the recording) and the CORE in-process (its answer equals the recorded outputs
// merged). The shell suites explore-inject.test.sh, explore-inject.compose.test.sh and
// tests/test-pre-task-hint.sh are in the fixture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { agentHooks, isForeign, preTaskHintContext, exploreInjectInput } from './agent-hooks.mjs';
import {
  buildHooksWorld, mkRoot, worldIo, runEntry, back, replayCase, modWorldIo, snapshot, delta, sub, processEnv,
} from './fixtures/hooks-world.mjs';
import { detectFacts } from './lib-core.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const hooksDir = join(here, '..');
const rec = JSON.parse(readFileSync(join(here, 'fixtures', 'agent-hooks.json'), 'utf8'));
const MCP = '{"mcpServers":{"codescout":{"command":"/usr/local/bin/codescout"}}}';

for (const c of rec.cases) {
  test(`fixture: ${c.name}`, () => replayCase(c, hooksDir, agentHooks, assert));
}

// The test seam of the entry: `explore-inject.mjs --is-foreign <cwd> <path>`.
test('is-foreign: the core and the entry seam agree with the recording', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub(rec.foreign.setup, root));
  const io = worldIo(root);
  for (const f of rec.foreign.pairs) {
    const cwd = sub(f.cwd, root);
    const path = sub(f.path, root);
    const want = f.stdout;
    assert.equal((await isForeign(cwd, path, io)) ? 'inject\n' : 'skip\n', want, `core: ${f.cwd} ${f.path}`);
    const out = execFileSync('node', [join(hooksDir, 'explore-inject.mjs'), '--is-foreign', cwd, path], {
      env: processEnv(root), cwd: root, encoding: 'utf8',
    });
    assert.equal(out, want, `entry: ${f.cwd} ${f.path}`);
  }
});

// Review Focus 5: the root the directive names is what `git rev-parse --show-toplevel` says, for a
// repository root, a subdirectory, a linked worktree and a subdirectory of one, and a path that does
// not exist yet below a repository.
test('explore-inject names the same root as real git, from a linked worktree and a subdirectory', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([
    { git: 'home' }, { git: 'other' }, { worktree: 'other-wt', of: 'other' },
    { mkdir: 'other/a/b' }, { mkdir: 'other-wt/c/d' }, { file: 'home/.mcp.json', content: MCP },
  ], root));
  const io = worldIo(root);
  const facts = { HAS_CODESCOUT: 'true', BLOCK_READS: 'true' };
  for (const sub1 of ['other', 'other/a', 'other/a/b', 'other-wt', 'other-wt/c', 'other-wt/c/d', 'other/not/yet/there', 'other-wt/not/yet']) {
    const target = join(root, sub1);
    // the nearest directory that exists, the one git is asked about
    let dir = target;
    while (!(await io.stat(dir))) dir = dirname(dir);
    const top = execFileSync('git', ['-C', dir, 'rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
    const input = { tool_name: 'Agent', cwd: join(root, 'home'), session_id: 's', tool_input: { prompt: `Look at ${target} please` } };
    const got = await exploreInjectInput(input, io, facts);
    assert.ok(got, `${sub1}: rewritten`);
    assert.match(got.prompt, new RegExp(`FOREIGN project at ${top.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\(`), sub1);
  }
  // and from inside the linked worktree: its own repository is not foreign, the other one is
  const fromWt = { tool_name: 'Agent', cwd: join(root, 'other-wt', 'c'), session_id: 's', tool_input: { prompt: `Look at ${root}/other/a please` } };
  assert.equal(await exploreInjectInput(fromWt, io, facts), null);
  const common = execFileSync('git', ['-C', join(root, 'other-wt'), 'rev-parse', '--path-format=absolute', '--git-common-dir'], { encoding: 'utf8' }).trim();
  assert.equal(common, join(root, 'other', '.git'));
  assert.equal(await isForeign(join(root, 'other-wt', 'c'), join(root, 'other', 'a'), io), false);
  assert.equal(await isForeign(join(root, 'other-wt', 'c'), join(root, 'home'), io), true);
});

// The miner is not in READ_ONLY_AGENTS, so its directive would name edit_code and send it to another repository.
// The miner searches its own project only.
test('explore-inject leaves a context-miner dispatch alone and still bootstraps any other', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([
    { git: 'home' }, { git: 'other' }, { mkdir: 'other/a' }, { file: 'home/.mcp.json', content: MCP },
  ], root));
  const io = worldIo(root);
  const facts = { HAS_CODESCOUT: 'true', BLOCK_READS: 'true' };
  const dispatch = (subagent_type) => ({
    tool_name: 'Agent', cwd: join(root, 'home'), session_id: 's',
    tool_input: { subagent_type, prompt: `Look at ${join(root, 'other', 'a')} please` },
  });
  for (const type of ['context-miner', 'codescout-companion:context-miner']) {
    assert.equal(await exploreInjectInput(dispatch(type), io, facts), null, type);
  }
  for (const type of ['general-purpose', 'Explore', 'context-miner-v2', undefined]) {
    const got = await exploreInjectInput(dispatch(type), io, facts);
    assert.ok(got && got.prompt.includes('FOREIGN project at'), String(type));
  }
});

test('a bare .git directory (no HEAD) is no repository, as for git', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([{ git: 'proj' }], root));
  mkdirSync(join(root, 'junk', '.git'), { recursive: true });
  mkdirSync(join(root, 'junk', 'sub'), { recursive: true });
  const io = worldIo(root);
  // real git on the same path: not a repository
  assert.throws(() => execFileSync('git', ['-C', join(root, 'junk', 'sub'), 'rev-parse', '--git-common-dir'], { stdio: 'ignore' }));
  assert.equal(await isForeign(join(root, 'proj'), join(root, 'junk', 'sub'), io), false);
});

test('the answer is {} for anything but an Agent call, and for no input', async () => {
  const io = worldIo(mkRoot());
  const facts = { HAS_CODESCOUT: 'true' };
  assert.deepEqual(await agentHooks(null, io, facts), {});
  assert.deepEqual(await agentHooks({ tool_name: 'Bash', cwd: '/x', session_id: 's', tool_input: { command: 'ls' } }, io, facts), {});
  assert.deepEqual(await agentHooks({ tool_name: 'Task', cwd: '/x', session_id: 's', tool_input: {} }, io, facts), {});
});

test('detection is read at most once, and only when a check needs it', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([{ git: 'a' }, { git: 'b' }], root));
  const io = worldIo(root);
  let calls = 0;
  const facts = async () => { calls += 1; return { HAS_CODESCOUT: 'true', BLOCK_READS: 'true' }; };
  const input = { tool_name: 'Agent', cwd: `${root}/a`, session_id: 's', tool_input: { prompt: `Look at ${root}/b please` } };
  const got = await agentHooks(input, io, facts);
  assert.ok(got.context && got.updatedInput);
  assert.equal(calls, 1);
  calls = 0;
  await agentHooks({ ...input, tool_input: {} }, io, facts); // no prompt: the hint still asks
  assert.equal(calls, 1);
  calls = 0;
  await exploreInjectInput({ ...input, tool_input: {} }, io, facts);
  assert.equal(calls, 0, 'no prompt: no detection');
});

test('CS_EXPLORE_INJECT_FORCE=1 bypasses the codescout gate, the hint stays gated', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([{ git: 'a' }, { git: 'b' }], root));
  const io = { ...worldIo(root), env: (n) => (n === 'CS_EXPLORE_INJECT_FORCE' ? '1' : worldIo(root).env(n)) };
  const facts = { HAS_CODESCOUT: 'false' };
  const input = { tool_name: 'Agent', cwd: `${root}/a`, session_id: 's', tool_input: { prompt: `Look at ${root}/b please` } };
  const got = await agentHooks(input, io, facts);
  assert.equal(got.context, undefined);
  assert.match(got.updatedInput.prompt, /^\[\[cs-explore-bootstrap\]\]/);
  assert.equal(await preTaskHintContext(input, io, facts), undefined);
});

test('auto mode: agentHooks proposes no rewrite of the input (the server reviewed it already)', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([{ git: 'a' }, { git: 'b' }], root));
  const input = { tool_name: 'Agent', cwd: `${root}/a`, session_id: 's', permission_mode: 'auto', tool_input: { prompt: `Look at ${root}/b please` } };
  const got = await agentHooks(input, worldIo(root), { HAS_CODESCOUT: 'true' });
  assert.equal(got.updatedInput, undefined);
  assert.equal(typeof got.context, 'string');
});

test('a check that throws is skipped, the other still answers', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([{ git: 'a' }, { git: 'b' }], root));
  const base = worldIo(root);
  const input = { tool_name: 'Agent', cwd: `${root}/a`, session_id: 's', tool_input: { prompt: `Look at ${root}/b please` } };
  const facts = { HAS_CODESCOUT: 'true' };
  // the hint writes its marker through io.write; the rewrite never writes
  const got = await agentHooks(input, { ...base, write: async () => { throw new Error('boom'); } }, facts);
  assert.ok(got.updatedInput);
  // the rewrite walks through io.realpath; the hint never calls it
  const got2 = await agentHooks(input, { ...base, realpath: async () => { throw new Error('boom'); } }, facts);
  assert.ok(got2.context);
  assert.equal(got2.updatedInput, undefined);
});

test('no process is started: dispatch checks read .git in place', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([{ git: 'a' }, { git: 'b' }, { worktree: 'bw', of: 'b' }], root));
  const base = worldIo(root);
  let runs = 0;
  const io = { ...base, run: async () => { runs += 1; return null; } };
  const input = { tool_name: 'Agent', cwd: `${root}/a`, session_id: 's', tool_input: { prompt: `Look at ${root}/bw/x please` } };
  const got = await agentHooks(input, io, { HAS_CODESCOUT: 'true' });
  assert.match(got.updatedInput.prompt, new RegExp(`FOREIGN project at ${root}/bw `));
  assert.equal(runs, 0);
});

// The mod's io (modIo over a mod `$`) gives the same answers as Node's.
test('over modIo the same dispatch gives the same answer', async () => {
  const rootN = mkRoot();
  const rootM = mkRoot();
  const world = [{ git: 'a' }, { git: 'b' }, { worktree: 'bw', of: 'b' }, { mkdir: 'bw/sub' }, { file: 'a/.mcp.json', content: MCP }];
  buildHooksWorld(rootN, sub(world, rootN));
  buildHooksWorld(rootM, sub(world, rootM));
  const mk = (r) => ({ tool_name: 'Agent', cwd: `${r}/a`, session_id: 's', tool_input: { subagent_type: 'Explore', prompt: `Look at ${r}/bw/sub please` } });
  const ioN = worldIo(rootN);
  const gotN = await agentHooks(mk(rootN), ioN, () => detectFacts(`${rootN}/a`, ioN));
  const ioM = await modWorldIo(rootM);
  const gotM = await agentHooks(mk(rootM), ioM, () => detectFacts(`${rootM}/a`, ioM));
  assert.ok(gotN.context && gotN.updatedInput);
  assert.deepEqual(back(gotM, rootM), back(gotN, rootN));
  assert.deepEqual(back(delta({}, snapshot(rootM)), rootM), back(delta({}, snapshot(rootN)), rootN));
});

test('explore-inject prefers docs/boxes/memories/* (ADR 2026-12-21) on migrated foreign repos, skipping ended collections', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([
    { git: 'home' }, { git: 'endedOnly' }, { git: 'migrated' },
    { file: 'home/.mcp.json', content: MCP },
    { file: 'endedOnly/docs/boxes/memories/old/readme.md', content: '---\ntype: memory\nended: 2026-12-20\n---\n' },
    { file: 'migrated/docs/boxes/memories/infra/ci/readme.md', content: '---\ntype: memory\n---\n' },
  ], root));
  let runs = 0;
  const io = { ...worldIo(root), run: async () => { runs += 1; return null; } };
  const facts = { HAS_CODESCOUT: 'true', BLOCK_READS: 'true' };

  // Ended-only collection falls back to legacy memory(action="list")
  const endedOut = await exploreInjectInput({
    tool_name: 'Agent', cwd: `${root}/home`, session_id: 's',
    tool_input: { subagent_type: 'general-purpose', prompt: `Check ${root}/endedOnly please` },
  }, io, facts);
  assert.ok(endedOut && endedOut.prompt.includes(`memory(action="list", workspace="${root}/endedOnly")`));

  // Live memories box: general-purpose gets `codescout box memories list`, Explore gets read-only `tree`
  const gpOut = await exploreInjectInput({
    tool_name: 'Agent', cwd: `${root}/home`, session_id: 's',
    tool_input: { subagent_type: 'general-purpose', prompt: `Check ${root}/migrated please` },
  }, io, facts);
  assert.ok(gpOut && gpOut.prompt.includes(`run_command(command="codescout box memories list", workspace="${root}/migrated")`), gpOut?.prompt);
  assert.ok(!gpOut.prompt.includes('memory(action="list"'), gpOut.prompt);

  const roOut = await exploreInjectInput({
    tool_name: 'Agent', cwd: `${root}/home`, session_id: 's',
    tool_input: { subagent_type: 'Explore', prompt: `Check ${root}/migrated please` },
  }, io, facts);
  assert.ok(roOut && roOut.prompt.includes(`tree(path="docs/boxes/memories", workspace="${root}/migrated")`), roOut?.prompt);
  assert.ok(!roOut.prompt.includes('run_command(') && !roOut.prompt.includes('edit_code'), roOut.prompt);
  assert.equal(runs, 0, 'no subprocess spawned');
});
