// node --test codescout-companion/hooks/core/agent-hooks.test.mjs
// Every case of fixtures/agent-hooks.json went through explore-inject.mjs as it ran as a process
// before the port (commit 2852bf58); its stdout and file effects are the
// expectation here, byte for byte. Each case runs twice in lockstep: the hook ENTRIES as processes
// (stdout equals the recording) and the CORE in-process (its answer equals the recorded outputs
// merged). The shell suites explore-inject.test.sh and explore-inject.compose.test.sh are in the fixture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isForeign, exploreInjectInput } from './agent-hooks.mjs';
import {
  buildHooksWorld, mkRoot, worldIo, runEntry, back, replayCase, modWorldIo, snapshot, delta, sub, processEnv,
} from './fixtures/hooks-world.mjs';
import { detectFacts } from './lib-core.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const hooksDir = join(here, '..');
const rec = JSON.parse(readFileSync(join(here, 'fixtures', 'agent-hooks.json'), 'utf8'));
// The core's answer in the shape of a hook result, as the entry prints it.
const dispatch = async (input, io, facts) => {
  const updatedInput = await exploreInjectInput(input, io, facts);
  return updatedInput ? { updatedInput } : {};
};
const MCP = '{"mcpServers":{"codescout":{"command":"/usr/local/bin/codescout"}}}';

for (const c of rec.cases) {
  test(`fixture: ${c.name}`, () => replayCase(c, hooksDir, dispatch, assert));
}

// Both dispatch tools of Codex, on the recorded call: the brief is in `message`, and every other field stays.
for (const tool of ['spawn_agent', 'collaborationspawn_agent']) {
  test(`explore-inject adds the directive to the message of ${tool}`, async () => {
    const root = mkRoot();
    buildHooksWorld(root, sub([{ git: 'home' }, { git: 'other' }], root));
    const recorded = readFileSync(join(hooksDir, '..', '..', 'tests', 'fixtures', 'codex-payloads', 'pre-spawn.json'), 'utf8');
    const sent = JSON.parse(recorded.replaceAll('/probe-other/repo', join(root, 'other')).replaceAll('/probe/repo', join(root, 'home')));
    const got = await exploreInjectInput({ ...sent, tool_name: tool }, worldIo(root), { HAS_CODESCOUT: 'true', BLOCK_READS: 'true' });
    assert.ok(got.message.includes(`workspace="${join(root, 'other')}"`) && got.message.endsWith(sent.tool_input.message));
    assert.deepEqual({ ...got, message: '' }, { ...sent.tool_input, message: '' });
  });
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

test('detection is read at most once, and only for a prompt', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([{ git: 'a' }, { git: 'b' }], root));
  const io = worldIo(root);
  let calls = 0;
  const facts = async () => { calls += 1; return { HAS_CODESCOUT: 'true', BLOCK_READS: 'true' }; };
  const input = { tool_name: 'Agent', cwd: `${root}/a`, session_id: 's', tool_input: { prompt: `Look at ${root}/b please` } };
  assert.ok(await exploreInjectInput(input, io, facts));
  assert.equal(calls, 1);
  calls = 0;
  assert.equal(await exploreInjectInput({ ...input, tool_input: {} }, io, facts), null);
  assert.equal(calls, 0, 'no prompt: no detection');
  assert.equal(await exploreInjectInput({ ...input, tool_name: 'Task' }, io, facts), null, 'only an Agent call');
});

test('CS_EXPLORE_INJECT_FORCE=1 bypasses the codescout gate', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([{ git: 'a' }, { git: 'b' }], root));
  const base = worldIo(root);
  const facts = { HAS_CODESCOUT: 'false' };
  const input = { tool_name: 'Agent', cwd: `${root}/a`, session_id: 's', tool_input: { prompt: `Look at ${root}/b please` } };
  assert.equal(await exploreInjectInput(input, base, facts), null);
  const io = { ...base, env: (n) => (n === 'CS_EXPLORE_INJECT_FORCE' ? '1' : base.env(n)) };
  assert.match((await exploreInjectInput(input, io, facts)).prompt, /^\[\[cs-explore-bootstrap\]\]/);
});

test('no process is started: dispatch checks read .git in place', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([{ git: 'a' }, { git: 'b' }, { worktree: 'bw', of: 'b' }], root));
  const base = worldIo(root);
  let runs = 0;
  const io = { ...base, run: async () => { runs += 1; return null; } };
  const input = { tool_name: 'Agent', cwd: `${root}/a`, session_id: 's', tool_input: { prompt: `Look at ${root}/bw/x please` } };
  const got = await exploreInjectInput(input, io, { HAS_CODESCOUT: 'true' });
  assert.match(got.prompt, new RegExp(`FOREIGN project at ${root}/bw `));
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
  const gotN = await exploreInjectInput(mk(rootN), ioN, () => detectFacts(`${rootN}/a`, ioN));
  const ioM = await modWorldIo(rootM);
  const gotM = await exploreInjectInput(mk(rootM), ioM, () => detectFacts(`${rootM}/a`, ioM));
  assert.ok(gotN && gotN.prompt);
  assert.deepEqual(back(gotM, rootM), back(gotN, rootN));
  assert.deepEqual(back(delta({}, snapshot(rootM)), rootM), back(delta({}, snapshot(rootN)), rootN));
});

// The first repository that a brief names is the one its task is in; a later one is material to read.
test('explore-inject follows the first repository that the brief names', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([
    { git: 'home' }, { git: 'aaa' }, { git: 'zzz' }, { worktree: 'home-wt', of: 'home' },
    { file: 'home/.mcp.json', content: MCP }, { mkdir: 'plain' }, { git: 'plain/inner' },
    { git: 'outer' }, { git: 'outer/zzz' },
  ], root));
  const io = worldIo(root);
  const directive = async (prompt, cwd = 'home') => {
    const out = await exploreInjectInput({
      tool_name: 'Agent', cwd: `${root}/${cwd}`, session_id: 's',
      tool_input: { subagent_type: 'general-purpose', prompt },
    }, io, { HAS_CODESCOUT: 'true', BLOCK_READS: 'true' });
    return out && out.prompt.split('--- original task ---')[0];
  };
  // not the first in the alphabet
  const two = await directive(`Settle one conflict in ${root}/zzz (read only). A twin of the gate is in ${root}/aaa .`);
  assert.ok(two.includes(`${root}/zzz`) && !two.includes(`${root}/aaa`), two);
  // the session's own repository first, also by a linked worktree: no directive
  assert.equal(await directive(`Review the diff in ${root}/home . The producer is ${root}/aaa (read only).`), null);
  assert.equal(await directive(`Review the diff in ${root}/home-wt . The producer is ${root}/aaa (read only).`), null);
  // a path in no repository decides nothing
  const plain = await directive(`Write the report to ${root}/plain . Work in ${root}/aaa on the task, not in ${root}/home .`);
  assert.ok(plain && plain.includes(`${root}/aaa`), plain);
  // the same when the session's folder is in no repository, and for another repository inside it
  const outside = await directive(`Write the report to ${root}/plain/out.md . Work in ${root}/aaa on the task.`, 'plain');
  assert.ok(outside && outside.includes(`${root}/aaa`), outside);
  const nested = await directive(`Compare with ${root}/plain/inner . Work in ${root}/aaa on the task.`, 'plain');
  assert.ok(nested && nested.includes(`${root}/aaa`), nested);
  // a path that ends a sentence still counts where it stands
  const dot = await directive(`Work in ${root}/zzz. See also ${root}/aaa.`);
  assert.ok(dot.includes(`${root}/zzz`) && !dot.includes(`${root}/aaa`), dot);
  // and it names that repository, not the one around it
  const inner = await directive(`Work in ${root}/outer/zzz.`);
  assert.ok(inner.includes(`${root}/outer/zzz`), inner);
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
