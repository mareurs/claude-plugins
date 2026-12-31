// node --test codescout-companion/hooks/core/post-tool.test.mjs
// Every case of fixtures/post-tool.json went through the PostToolUse hooks of the companion
// (suspicious-zero-hint, worktree-activate, cs-activate-project, cs-post-tool = cs-liveness +
// cs-verified-relocate) as they ran as processes before the port (commit 2852bf58): every hook whose
// hooks.json matcher fits the tool ran, and their stdout and file effects are the expectation here,
// byte for byte. Each case runs twice in lockstep: the hook ENTRIES as processes, and `postTool`
// in-process, whose answer is the recorded outputs merged. The shell suites test-suspicious-zero-hint.sh,
// test-ce-activate-project.sh, test-cs-workspace-marker.sh, test-post-tool-merged.sh, cs-liveness.test.sh
// and cs-verified-relocate.test.mjs keep running as they were.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, lstatSync, readlinkSync, mkdirSync, writeFileSync, utimesSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  postTool, proofOfLife, LIVENESS_TOOL, zeroHintContext, worktreeActivateContext, activateProjectContext,
} from './post-tool.mjs';
import { preToolGuard } from './pre-tool.mjs';
import { detectFacts } from './lib-core.mjs';
import { norm } from './guard-rules.mjs';
import {
  buildHooksWorld, mkRoot, worldIo, back, replayCase, modWorldIo, snapshot, delta, sub,
} from './fixtures/hooks-world.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const hooksDir = join(here, '..');
const rec = JSON.parse(readFileSync(join(here, 'fixtures', 'post-tool.json'), 'utf8'));
const MCP = '{"mcpServers":{"codescout":{"command":"/usr/local/bin/codescout"}}}';
const sha = (s, n) => createHash('sha256').update(s).digest('hex').slice(0, n);

for (const c of rec.cases) {
  test(`fixture: ${c.name}`, () => replayCase(c, hooksDir, postTool, assert));
}

const call = (tool, extra = {}) => ({
  hook_event_name: 'PostToolUse', tool_name: tool, session_id: 'sess-1', cwd: '/tmp', tool_input: {},
  tool_response: [{ type: 'text', text: 'ok' }], ...extra,
});
const noFacts = { HAS_CODESCOUT: 'true' };

test('no input: nothing', async () => {
  const io = worldIo(mkRoot());
  assert.deepEqual(await postTool(null, io, noFacts), {});
  assert.deepEqual(await postTool({}, io, noFacts), {});
  await proofOfLife(null, io);
  assert.equal(await zeroHintContext(null, io), null);
  assert.equal(await worktreeActivateContext(null, io, noFacts), null);
  assert.equal(await activateProjectContext(null, io), null);
});

test('LIVENESS_TOOL: the names of the matcher, on any server', () => {
  for (const n of ['symbols', 'run_command', 'read_file', 'create_file', 'grep', 'semantic_search', 'search_by_description', 'edit_code', 'edit_file', 'tree', 'references', 'symbol_at', 'workspace', 'memory']) {
    assert.ok(LIVENESS_TOOL.test(`mcp__codescout__${n}`), n);
    assert.ok(LIVENESS_TOOL.test(`mcp__other__${n}`), n);
    assert.ok(!LIVENESS_TOOL.test(n), `${n} bare`);
  }
  assert.ok(!LIVENESS_TOOL.test('mcp__codescout__zzz'));
  assert.ok(!LIVENESS_TOOL.test('mcp__codescout__symbols_x'));
  // the spellings VS Code and Codex report
  assert.ok(LIVENESS_TOOL.test('codescout-run_command'));
  assert.ok(LIVENESS_TOOL.test('codescout/read_file'));
  assert.ok(!LIVENESS_TOOL.test('codescout-zzz'));
  assert.ok(!LIVENESS_TOOL.test('other-run_command'));
});

// The breaker file has one writer (preToolGuard) and one eraser (postTool): both name it through
// breakerFile(sessionId, io), so three strikes written by the guard are cleared by a codescout call.
test('the breaker written by preToolGuard (3 strikes) is cleared by postTool on a codescout call', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([{ git: 'proj' }, { file: 'proj/.mcp.json', content: MCP }], root));
  const env = { CS_COMPANION_HOST_ARMED: '1', CLAUDE_CODE_SESSION_ID: 's-loop' };
  const io = worldIo(root, env);
  const rd = (n) => ({ cwd: `${root}/b${n}`, tool_name: 'Read', tool_input: { file_path: `${root}/b${n}/a.rs` }, session_id: 's-loop' });
  for (const n of [1, 2, 3]) {
    const input = rd(n);
    const got = await preToolGuard(input, io, () => detectFacts(norm(input.cwd), io));
    assert.ok(got.deny, `strike ${n}`);
  }
  const breaker = join(root, 'tmp', `cs-redirect-${sha('s-loop', 12)}`);
  assert.equal(readFileSync(breaker, 'utf8'), '3\tread_file');
  // an answer of a tool that is not one of the recorded probes keeps it
  await postTool(call('mcp__codescout__symbols', { session_id: 's-loop' }), io, noFacts);
  assert.equal(existsSync(breaker), true);
  // an answer of a probe tool clears it
  await postTool(call('mcp__codescout__read_file', { session_id: 's-loop' }), io, noFacts);
  assert.equal(existsSync(breaker), false);
  // and the guard counts afresh
  const input = rd(4);
  assert.ok((await preToolGuard(input, io, () => detectFacts(norm(input.cwd), io))).deny);
  assert.equal(readFileSync(breaker, 'utf8'), '1\tread_file');
});

test('the breaker is cleared by the VS Code spelling of a probe tool (codescout-<tool>)', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([{ git: 'proj' }, { file: 'proj/.mcp.json', content: MCP }], root));
  const io = worldIo(root, { CS_COMPANION_HOST_ARMED: '1', CLAUDE_CODE_SESSION_ID: 's-vsc' });
  const rd = (n) => ({ cwd: `${root}/b${n}`, tool_name: 'Read', tool_input: { file_path: `${root}/b${n}/a.rs` }, session_id: 's-vsc' });
  for (const n of [1, 2, 3]) {
    const input = rd(n);
    assert.ok((await preToolGuard(input, io, () => detectFacts(norm(input.cwd), io))).deny, `strike ${n}`);
  }
  const breaker = join(root, 'tmp', `cs-redirect-${sha('s-vsc', 12)}`);
  await postTool(call('codescout-symbols', { session_id: 's-vsc' }), io, noFacts);
  assert.equal(existsSync(breaker), true, 'a tool that is not a recorded probe keeps it');
  await postTool(call('codescout-read_file', { session_id: 's-vsc' }), io, noFacts);
  assert.equal(existsSync(breaker), false, 'a probe tool answering clears it');
});

test('postTool gates every check on its own tool', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([
    { git: 'main' }, { file: 'main/.mcp.json', content: MCP }, { worktree: 'wt', of: 'main' },
    { file: 'wt/.cs-worktree-pending', content: '' },
    { breaker: { session: 'sess-1', content: '2' } },
  ], root));
  const io = worldIo(root);
  const zero = { cwd: `${root}/main`, tool_input: { command: "grep 'a b c' f" }, tool_response: { stdout: '' } };
  // the zero hint runs for Bash only
  for (const tool of ['Read', 'Grep', 'mcp__codescout__run_command', 'run_command']) {
    assert.deepEqual(await postTool({ ...call(tool), ...zero }, io, noFacts), {}, tool);
  }
  assert.match((await postTool({ ...call('Bash'), ...zero }, io, noFacts)).context, /^\[cs-hint\] That zero came from/);
  // worktree-activate runs for EnterWorktree only
  const enter = { cwd: `${root}/main`, tool_response: { worktreePath: `${root}/wt` } };
  for (const tool of ['Bash', 'ExitWorktree', 'mcp__codescout__workspace']) {
    assert.equal((await postTool({ ...call(tool), ...enter }, io, noFacts)).context?.startsWith('WORKTREE DETECTED'), undefined, tool);
  }
  assert.match((await postTool({ ...call('EnterWorktree'), ...enter }, io, noFacts)).context, /^WORKTREE DETECTED/);
  // cs-activate-project runs for the workspace tool only
  const ws = { tool_input: { path: `${root}/wt` }, session_id: 'sess-ws' };
  for (const tool of ['Bash', 'mcp__codescout__list_symbols', 'EnterWorktree', 'workspace', 'mcp__codescout__workspace_x']) {
    assert.equal((await postTool({ ...call(tool), ...ws }, io, noFacts)).context, undefined, tool);
    assert.equal(existsSync(join(root, 'cfg', 'codescout-active', 'sess-ws')), false, tool);
  }
  assert.match((await postTool({ ...call('mcp__codescout__workspace'), ...ws }, io, noFacts)).context, /^✓ codescout switched to: /);
  // liveness clears the breaker for the tool list only
  const breaker = join(root, 'tmp', `cs-redirect-${sha('sess-1', 12)}`);
  writeFileSync(breaker, '2'); // the codescout tools above answered and cleared it
  for (const tool of ['Bash', 'mcp__codescout__zzz_not_in_list', 'symbols']) {
    await postTool(call(tool), io, noFacts);
    assert.equal(existsSync(breaker), true, tool);
  }
  await postTool(call('mcp__other__symbols'), io, noFacts);
  assert.equal(existsSync(breaker), false);
});

test('the contexts of two checks that speak are joined by a blank line, in hooks.json order', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([{ git: 'main' }, { worktree: 'wt', of: 'main' }, { file: 'wt/.cs-worktree-pending', content: '' }], root));
  const io = worldIo(root, { CLAUDE_CODE_SESSION_ID: 'sess-1' });
  const body = JSON.stringify({ advice: { text: 'verify it', verified: true } });
  const got = await postTool({
    ...call('mcp__codescout__workspace', { mcp_server: { name: 'codescout' }, tool_response: [{ type: 'text', text: body }] }),
    tool_input: { path: `${root}/wt` },
  }, io, noFacts);
  assert.equal(got.context, `✓ codescout switched to: ${root}/wt\nWrite tools (edit_code, edit_file, create_file) are now unblocked for this worktree.\n\n[cs-verified] verify it`);
  assert.deepEqual(got.updatedToolOutput, [{ type: 'text', text: '{}' }]);
});

test('a check that throws is skipped, the others still answer', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([{ git: 'main' }, { worktree: 'wt', of: 'main' }, { file: 'wt/.cs-worktree-pending', content: '' }, { breaker: { session: 'sess-1', content: '2' } }], root));
  const base = worldIo(root, { CLAUDE_CODE_SESSION_ID: 'sess-1' });
  const body = JSON.stringify({ advice: { text: 'verify it', verified: true } });
  const input = {
    ...call('mcp__codescout__workspace', { mcp_server: { name: 'codescout' }, tool_response: [{ type: 'text', text: body }] }),
    tool_input: { path: `${root}/wt` },
  };
  // the breaker is read through io.read, the pending marker removed through io.remove
  const got = await postTool(input, { ...base, read: async () => { throw new Error('boom'); } }, noFacts);
  assert.match(got.context, /\[cs-verified\] verify it/);
  assert.match(got.context, /^✓ codescout switched/);
  const got2 = await postTool(input, { ...base, stat: async () => { throw new Error('boom'); } }, noFacts);
  assert.match(got2.context, /\[cs-verified\] verify it/);
  assert.doesNotMatch(got2.context, /switched/);
});

test('detection is read only for EnterWorktree', async () => {
  const io = worldIo(mkRoot());
  const facts = () => { throw new Error('detection must not run'); };
  for (const tool of ['Bash', 'mcp__codescout__symbols', 'mcp__codescout__workspace', 'Read']) {
    await postTool(call(tool), io, facts);
  }
  assert.deepEqual(await postTool(call('EnterWorktree'), io, { HAS_CODESCOUT: 'false' }), {});
});

test('EnterWorktree: the guidance and both markers name the entered worktree, not a newer worktree of a peer', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([{ git: 'main' }, { file: 'main/.mcp.json', content: MCP }, { worktree: 'mine', of: 'main' }, { worktree: 'peer', of: 'main' }], root));
  utimesSync(join(root, 'mine'), 1000, 1000); // the peer's worktree is the newest one
  // the result of Claude Code's own EnterWorktree (read from transcripts, 2.1.340 to 2.1.347)
  const tool_response = { worktreePath: `${root}/mine`, worktreeBranch: 'mine', message: 'Entered the worktree' };
  const got = await postTool({ ...call('EnterWorktree'), cwd: `${root}/main`, session_id: 'sess-ew', tool_response }, worldIo(root), noFacts);
  assert.match(got.context, new RegExp(`path="${root}/mine"`));
  assert.equal(readFileSync(join(root, 'cfg', 'codescout-active', 'sess-ew'), 'utf8'), `${root}/mine`);
  assert.equal(existsSync(join(root, 'mine', '.cs-worktree-pending')), true);
  assert.equal(existsSync(join(root, 'peer', '.cs-worktree-pending')), false);
});

test('a worktree is found without a process unless the response names none', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([{ git: 'main' }, { file: 'main/.mcp.json', content: MCP }, { mkdir: 'main/.codescout' }, { worktree: 'wt', of: 'main' }], root));
  const base = worldIo(root);
  const runs = [];
  const io = { ...base, run: async (argv, o) => { runs.push(argv); return base.run(argv, o); } };
  const named = { ...call('EnterWorktree'), cwd: `${root}/main`, tool_response: { worktreePath: `${root}/wt` } };
  assert.match((await postTool(named, io, noFacts)).context, /WORKTREE DETECTED/);
  assert.deepEqual(runs, []);
  const unnamed = { ...call('EnterWorktree'), cwd: `${root}/main`, tool_response: {} };
  assert.match((await postTool(unnamed, io, noFacts)).context, new RegExp(`path="${root}/wt"`));
  assert.deepEqual(runs, [['git', '-C', `${root}/main`, 'worktree', 'list', '--porcelain']]);
});

test('worktree-activate without any .codescout above makes one at the repository root and links it', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([{ git: 'main' }, { file: 'main/.mcp.json', content: MCP }, { worktree: 'wt', of: 'main' }], root));
  const base = worldIo(root);
  // nothing named .codescout exists outside the world, whatever the machine has above it
  const io = { ...base, exists: async (p) => (p.endsWith('/.codescout') && !p.startsWith(root) ? false : base.exists(p)) };
  const got = await postTool({ ...call('EnterWorktree'), cwd: `${root}/main`, tool_response: { worktreePath: `${root}/wt` } }, io, noFacts);
  assert.match(got.context, /WORKTREE DETECTED/);
  assert.equal(lstatSync(join(root, 'main', '.codescout')).isDirectory(), true);
  assert.deepEqual(readdirSync(join(root, 'main', '.codescout')), [], 'the directory probe leaves nothing behind');
  assert.equal(readlinkSync(join(root, 'wt', '.codescout')), join(root, 'main', '.codescout'));
});

test('a codescout answer with no session id clears nothing and an unlisted tool stamps nothing', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([{ breaker: { session: 'sess-1', content: '2' } }, { slot: 'mine', ppid: 'self', hook_at: '2026-01-01T00:00:00.000Z' }], root));
  const io = worldIo(root);
  await postTool(call('mcp__codescout__symbols', { session_id: '' }), io, noFacts);
  assert.equal(existsSync(join(root, 'tmp', `cs-redirect-${sha('sess-1', 12)}`)), true);
  const before = snapshot(root);
  await postTool(call('mcp__codescout__zzz'), io, noFacts);
  assert.deepEqual(delta(before, snapshot(root)), {});
});

// The mod's io (modIo over a mod `$`) gives the same answers as Node's, and starts no process
// where the original started none.
async function bothIos(world, fn) {
  const rootN = mkRoot();
  const rootM = mkRoot();
  buildHooksWorld(rootN, sub(world, rootN));
  buildHooksWorld(rootM, sub(world, rootM));
  const runs = [];
  const gotN = await fn(rootN, worldIo(rootN));
  const gotM = await fn(rootM, await modWorldIo(rootM, {}, runs));
  assert.deepEqual(back(gotM, rootM), back(gotN, rootN));
  assert.deepEqual(back(delta({}, snapshot(rootM)), rootM), back(delta({}, snapshot(rootN)), rootN));
  return { gotN, runs };
}

test('over modIo: the zero hint', async () => {
  const { gotN, runs } = await bothIos([{ git: 'proj' }], (r, io) => postTool({
    ...call('Bash', { cwd: `${r}/proj` }), tool_input: { command: "grep 'a b c' f" }, tool_response: { stdout: '' },
  }, io, noFacts));
  assert.match(gotN.context, /^\[cs-hint\]/);
  assert.deepEqual(runs, []);
});

test('over modIo: workspace activation unblocks a pending worktree (one rm)', async () => {
  const { gotN, runs } = await bothIos(
    [{ git: 'main' }, { worktree: 'wt', of: 'main' }, { file: 'wt/.cs-worktree-pending', content: '' }],
    (r, io) => postTool({ ...call('mcp__codescout__workspace'), tool_input: { path: `${r}/wt` } }, io, noFacts),
  );
  assert.match(gotN.context, /^✓ codescout switched/);
  assert.equal(runs.length, 1);
  assert.equal(runs[0][0], 'rm');
});

test('over modIo: EnterWorktree links .codescout with ln -s, and lists worktrees with git only without a path', async () => {
  const world = [{ git: 'main' }, { file: 'main/.mcp.json', content: MCP }, { mkdir: 'main/.codescout' }, { worktree: 'wt', of: 'main' }];
  const named = await bothIos(world, (r, io) => postTool({ ...call('EnterWorktree'), cwd: `${r}/main`, tool_response: { worktreePath: `${r}/wt` } }, io, noFacts));
  assert.match(named.gotN.context, /WORKTREE DETECTED/);
  assert.deepEqual(named.runs.map((a) => a[0]), ['ln']);
  const unnamed = await bothIos(world, (r, io) => postTool({ ...call('EnterWorktree'), cwd: `${r}/main`, tool_response: {} }, io, noFacts));
  assert.deepEqual(unnamed.runs.map((a) => a[0]), ['git', 'ln']);
});

test('over modIo: a codescout answer with no breaker starts no process', async () => {
  const { runs } = await bothIos([], (r, io) => postTool(call('mcp__codescout__symbols'), io, noFacts));
  assert.deepEqual(runs, []);
});

test('over modIo: the breaker is cleared through the mod temp dir, in memory, with no process', async () => {
  const root = mkRoot();
  const runs = [];
  const io = await modWorldIo(root, {}, runs);
  const f = join(io.tmp, `cs-redirect-${sha('sess-1', 12)}`);
  await io.write(f, '2');
  assert.equal(await io.exists(f), true);
  assert.equal(existsSync(f), false, 'the breaker is not on disk');
  await postTool(call('mcp__codescout__symbols'), io, noFacts);
  assert.equal(await io.exists(f), false);
  assert.equal(runs.length, 0);
});

// The hooks.json matcher of cs-activate-project is `mcp__.*__workspace`: postTool gates on it, while the
// entry's own gate (kept for direct calls) also takes the old `activate_project` name.
test('postTool: activate_project on any server does nothing, workspace still activates', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([{ git: 'main' }, { worktree: 'wt', of: 'main' }, { file: 'wt/.cs-worktree-pending', content: '' }], root));
  const io = worldIo(root);
  const marker = join(root, 'wt', '.cs-worktree-pending');
  const active = join(root, 'cfg', 'codescout-active', 'sess-a');
  const input = (tool) => ({ ...call(tool), session_id: 'sess-a', tool_input: { path: `${root}/wt` } });
  for (const tool of ['mcp__other__activate_project', 'mcp__codescout__activate_project']) {
    assert.deepEqual(await postTool(input(tool), io, noFacts), {}, tool);
    assert.equal(existsSync(marker), true, `${tool}: pending marker stays`);
    assert.equal(existsSync(active), false, `${tool}: no active marker`);
  }
  // the entry-level function keeps its own gate
  assert.match(await activateProjectContext(input('mcp__codescout__activate_project'), io), /^✓ codescout switched/);
  writeFileSync(marker, '');
  assert.match((await postTool(input('mcp__codescout__workspace'), io, noFacts)).context, /^✓ codescout switched/);
  assert.equal(existsSync(marker), false);
  assert.equal(existsSync(active), true);
});

test('postTool: a host that reports codescout-workspace activates too', async () => {
  for (const tool of ['codescout-workspace', 'codescout/workspace', 'codescout_workspace']) {
    const root = mkRoot();
    buildHooksWorld(root, sub([{ mkdir: 'wt' }, { file: 'wt/.cs-worktree-pending', content: '' }], root));
    const got = await postTool({ ...call(tool), session_id: 'sess-a', tool_input: { path: `${root}/wt` } }, worldIo(root), noFacts);
    assert.match(got.context || '', /^✓ codescout switched/, tool);
    assert.equal(existsSync(join(root, 'cfg', 'codescout-active', 'sess-a')), true, `${tool}: active marker`);
  }
});

// An empty `.git` directory is no repository: ensureDir's main root is the real one.
test('worktree-activate: an empty .git between cwd and the repo root does not become the main root', async () => {
  const root = mkRoot();
  buildHooksWorld(root, sub([
    { git: 'main' }, { file: 'main/sub/.mcp.json', content: MCP }, { mkdir: 'main/sub/.git' }, { worktree: 'wt', of: 'main' },
  ], root));
  const base = worldIo(root);
  const io = { ...base, exists: async (p) => (p.endsWith('/.codescout') && !p.startsWith(root) ? false : base.exists(p)) };
  const got = await postTool({ ...call('EnterWorktree'), cwd: `${root}/main/sub`, tool_response: { worktreePath: `${root}/wt` } }, io, noFacts);
  assert.match(got.context, /WORKTREE DETECTED/);
  assert.equal(existsSync(join(root, 'main', '.codescout')), true);
  assert.equal(existsSync(join(root, 'main', 'sub', '.codescout')), false);
  assert.equal(readlinkSync(join(root, 'wt', '.codescout')), join(root, 'main', '.codescout'));
});

// ---------------------------------------------------------------------------
// native-delivery: after a native Read, Edit or Write, `codescout box at` says what rests on the file
// ---------------------------------------------------------------------------

/**
 * An io whose `run` is `answer`; `runs` records each argv and its options. The world's PATH holds one
 * directory, with a `codescout` file in it unless `bin` is false, so the binary resolves to `BIN` (a known
 * absolute path) or to nothing, whatever the machine has; `cwd` is a directory of that world.
 */
const verbIo = (answer, { bin = true } = {}) => {
  const runs = [];
  const root = mkRoot();
  mkdirSync(join(root, 'bin'));
  const BIN = join(root, 'bin', 'codescout');
  if (bin) writeFileSync(BIN, '');
  const base = worldIo(root);
  const io = {
    ...base,
    env: (n) => (n === 'PATH' ? join(root, 'bin') : base.env(n)),
    run: async (argv, o) => { runs.push({ argv, o }); return answer(argv); },
  };
  return { io, runs, BIN, cwd: root };
};
const nativeCall = (tool, extra = {}) => ({
  hook_event_name: 'PostToolUse', tool_name: tool, session_id: 's1', cwd: '/tmp',
  tool_input: { file_path: '/repo/src/a.rs' }, tool_response: { type: 'text' }, ...extra,
});
const atRuns = (runs) => runs.filter((r) => r.argv.includes('at'));
const ONE = () => ({ exitCode: 0, stdout: '{"blocks":["B1"]}', stderr: '' });

test('a native Read runs the verb and its blocks become context', async () => {
  const { io, runs, BIN, cwd } = verbIo(() => ({ exitCode: 0, stdout: '{"blocks":["B1","B2"]}', stderr: '' }));
  const got = await postTool(nativeCall('Read', { cwd }), io, noFacts);
  assert.deepEqual(runs.map((r) => r.argv), [[
    BIN, 'box', '--json', 'at', '/repo/src/a.rs', '--kind', 'read', '--tool', 'Read', '--principal', 's1',
  ]]);
  assert.equal(runs[0].o.timeoutMs, 2000);
  assert.equal(got.context, 'B1\n\nB2');
});

test("a subagent's Edit names its principal and kind write", async () => {
  const { io, runs, BIN, cwd } = verbIo(ONE);
  const got = await postTool(nativeCall('Edit', { agent_id: 'a1', cwd }), io, noFacts);
  assert.deepEqual(runs.map((r) => r.argv), [[
    BIN, 'box', '--json', 'at', '/repo/src/a.rs', '--kind', 'write', '--tool', 'Edit', '--principal', 's1/a1', '--agent', 'a1',
  ]]);
  assert.equal(got.context, 'B1');
  const w = verbIo(() => ({ exitCode: 0, stdout: '{"blocks":[]}', stderr: '' }));
  assert.deepEqual(await postTool(nativeCall('Write', { cwd: w.cwd }), w.io, noFacts), {});
  assert.deepEqual(w.runs[0].argv.slice(5, 9), ['--kind', 'write', '--tool', 'Write']);
});

test('the binary is the one the other cores resolve; found nothing, argv[0] is the bare name', async () => {
  const none = verbIo(ONE, { bin: false });
  assert.equal((await postTool(nativeCall('Read', { cwd: none.cwd }), none.io, noFacts)).context, 'B1');
  assert.equal(none.runs[0].argv[0], 'codescout');
  const found = verbIo(ONE);
  await postTool(nativeCall('Read', { cwd: found.cwd }), found.io, noFacts);
  assert.equal(found.runs[0].argv[0], found.BIN);
  // a lookup that throws is no reason to skip the delivery
  const t = verbIo(ONE);
  const io = { ...t.io, stat: async () => { throw new Error('EACCES'); } };
  assert.equal((await postTool(nativeCall('Read', { cwd: t.cwd }), io, noFacts)).context, 'B1');
  assert.equal(t.runs[0].argv[0], 'codescout');
});

test('an old binary or no binary adds nothing', async () => {
  for (const answer of [
    { exitCode: 2, stdout: 'NOT DONE — unknown box at', stderr: '' },
    null,
    { exitCode: 0, stdout: 'not json', stderr: '' },
    { exitCode: 0, stdout: '{"blocks":"B1"}', stderr: '' },
    { exitCode: 0, stdout: '{}', stderr: '' },
  ]) {
    const { io, runs, cwd } = verbIo(() => answer);
    assert.deepEqual(await postTool(nativeCall('Read', { cwd }), io, noFacts), {}, JSON.stringify(answer));
    assert.equal(atRuns(runs).length, 1);
  }
  const throwing = { ...worldIo(mkRoot()), run: async () => { throw new Error('spawn codescout ENOENT'); } };
  assert.deepEqual(await postTool(nativeCall('Read'), throwing, noFacts), {});
});

test('other tools and a call with no file path never start the verb', async () => {
  const { io, runs, cwd } = verbIo(ONE);
  for (const tool of ['Grep', 'Bash', 'Glob', 'mcp__codescout__read_file']) {
    assert.deepEqual(await postTool(nativeCall(tool, { cwd }), io, noFacts), {}, tool);
  }
  assert.deepEqual(await postTool(nativeCall('Read', { cwd, tool_input: {} }), io, noFacts), {});
  assert.deepEqual(await postTool(nativeCall('Read', { cwd, tool_input: { file_path: 7 } }), io, noFacts), {});
  assert.deepEqual(atRuns(runs), []);
});
