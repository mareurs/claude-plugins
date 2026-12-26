// node --test codescout-companion/hooks/core/hot-path.test.mjs
// The hot-path process audit: representative payloads run through the four cores (editGuards,
// preToolGuard, exploreInjectInput, postTool, as the mod runs them on one call) and the processes started are
// pinned per payload, in two worlds. [node] is nodeIo (Codex and command hooks): only `io.run` starts a
// process. [mod] is modIo over a fake `$` (the Claude Code mod): `io.symlink` is `ln -s` and `io.remove`
// is `rm -rf` outside io.tmp, so they start processes too; counted at `$.process.run`, on a fake linux
// platform. A path under io.tmp (window markers, the redirect breaker) is the mod's in-memory temp
// state: no file and no process.
// A process costs 0.2-0.5 s on the Windows VDI, so a core that starts one more process on a hot path
// must fail here. The tables with the VDI cost per payload are in the design spec, section
// "Hot-path processes". HOT_PATH_DUMP=1 prints the measured argv of every payload.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, chmodSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, basename } from 'node:path';
import { editGuards } from './edit-guards.mjs';
import { preToolGuard } from './pre-tool.mjs';
import { exploreInjectInput } from './agent-hooks.mjs';
import { postTool } from './post-tool.mjs';
import { detectFacts, breakerFile } from './lib-core.mjs';
import { norm } from './guard-rules.mjs';
import { modIo } from '../io-mod.mjs';
import { buildHooksWorld, mkRoot, worldIo, fakeDollar, hooksEnv, sub } from './fixtures/hooks-world.mjs';

const MCP = '{"mcpServers":{"codescout":{"command":"/usr/local/bin/codescout"}}}';
const CORES = { editGuards, preToolGuard, exploreInjectInput, postTool };
const sha = (t, n) => createHash('sha256').update(t).digest('hex').slice(0, n);

/** A new world with the given setup list ({ROOT} placeholders allowed). */
function world(setup) {
  const r = mkRoot();
  buildHooksWorld(r, sub(setup, r));
  return r;
}

// One world for the payloads that only write their own markers: the repos are otherwise read-only.
const shared = world([
  { git: 'plain' }, { file: 'plain/.mcp.json', content: MCP }, { file: 'plain/src/a.rs', content: 'fn a() {}' },
  { git: 'cons' }, { file: 'cons/.mcp.json', content: MCP }, { file: 'cons/src/a.rs', content: 'fn a() {}' },
  { file: 'cons/docs/boxes/b/constitution/readme.md', content: '---\nkind: collection\n---\n' },
  { git: 'main' }, { file: 'main/.mcp.json', content: MCP },
  { worktree: 'main/.worktrees/feat', of: 'main' }, { file: 'main/.worktrees/feat/.mcp.json', content: MCP },
  { file: 'main/.worktrees/feat/src/a.rs', content: 'fn a() {}' },
  { file: 'main/.worktrees/feat/.cs-worktree-pending', content: '' },
  { git: 'solo' }, { file: 'solo/.mcp.json', content: MCP },
  { file: 'noscm/.mcp.json', content: MCP }, { file: 'noscm/src/a.rs', content: 'fn a() {}' },
]);

// A codescout stand-in on PATH for the constitution check: one process, an empty rule list.
const bin = join(shared, 'bin');
mkdirSync(bin);
writeFileSync(join(bin, 'codescout'), '#!/bin/sh\necho "[]"\n');
chmodSync(join(bin, 'codescout'), 0o755);
const PATH = `${bin}:${process.env.PATH}`;

let n = 0;
/**
 * Run one payload through the four cores in `mode` ('node' | 'mod'); the argv of every process started.
 * `maskOutside` hides every `.codescout` outside the world, as on a machine that has none above it.
 */
async function measure(mode, R, cwd, payload, { seed, maskOutside } = {}) {
  const session = `hp-${++n}`;
  // Both worlds name <root>/tmp: the command hooks through TMPDIR (on disk), the mod through
  // <CLAUDE_PLUGIN_DATA>/tmp (in memory). `seed(io, session)` writes through the first core's io.
  const tmpDir = join(R, 'tmp');
  const input = { hook_event_name: 'PreToolUse', session_id: session, cwd, ...payload };
  const env = { CS_COMPANION_HOST_ARMED: '1', CLAUDE_CODE_SESSION_ID: session, PATH };
  const hidden = (p) => maskOutside && p.endsWith('/.codescout') && !p.startsWith(R);
  const out = {};
  let last;
  for (const [name, core] of Object.entries(CORES)) {
    const calls = [];
    let io;
    if (mode === 'node') {
      const base = worldIo(R, env);
      io = { ...base, exists: async (p) => !hidden(p) && base.exists(p), run: async (argv, o) => { calls.push(argv); return base.run(argv, o); } };
    } else {
      const $ = fakeDollar(R, hooksEnv(R, env), calls);
      const exists = $.fs.exists;
      $.fs.exists = async (p) => !hidden(p) && exists(p);
      io = await modIo($);
    }
    if (seed && !last) await seed(io, session);
    last = io;
    await core(input, io, () => detectFacts(norm(cwd), io));
    out[name] = calls;
  }
  const flat = Object.values(out).flat();
  if (process.env.HOT_PATH_DUMP) console.error(JSON.stringify({ mode, payload: payload.tool_name, cwd, count: flat.length, per: out }));
  return { out, flat, session, tmpDir, io: last };
}

const read = (p) => ({ tool_name: 'Read', tool_input: { file_path: p } });
const GS = ['git', 'status'];
const WL = ['git', '-C'];
const LN = ['ln', '-s'];
const RM = ['rm', '-rf'];
const BOX_AT = ['codescout', 'box']; // nativeDeliveryContext, last: postTool runs after the guards. Only the mod runs it (register.ts); no Codex hook routes Read, Edit or Write to postTool, so the [node] rows that hold it are the test's count, not a Codex process
const ENTER = (extra = []) => [{ git: 'enter' }, { file: 'enter/.mcp.json', content: MCP }, { worktree: 'enter/.worktrees/new', of: 'enter' }, ...extra];
const post = (tool, tool_input, tool_response) => ({ hook_event_name: 'PostToolUse', tool_name: tool, tool_input, tool_response });

// name (with the count and its cause); world (a setup list for a fresh world, none for the shared one);
// at(R) -> { cwd, payload }; options of measure; the argv[0..1] of every process, in order, per mode
// (`mod` defaults to `node`).
const CASES = [
  { name: 'Edit of a source file, repo without a constitution starts 2: the dirty-check git status, then the post-call `codescout box at`',
    at: (R) => ({ cwd: join(R, 'plain'), payload: { tool_name: 'Edit', tool_input: { file_path: join(R, 'plain/src/a.rs') } } }),
    node: [GS, BOX_AT] },
  { name: 'Edit of a source file, repo with a constitution starts 3: the constitution check plus the dirty-check git status, then the post-call `codescout box at`',
    at: (R) => ({ cwd: join(R, 'cons'), payload: { tool_name: 'Edit', tool_input: { file_path: join(R, 'cons/src/a.rs') } } }),
    node: [['codescout', 'constitution-check'], GS, BOX_AT] },
  { name: 'Edit of a source file outside any repository starts 2: the dirty check starts git status even where no repository exists (it fails and warns nothing), then the post-call `codescout box at`',
    at: (R) => ({ cwd: join(R, 'noscm'), payload: { tool_name: 'Edit', tool_input: { file_path: join(R, 'noscm/src/a.rs') } } }),
    node: [GS, BOX_AT] },
  { name: 'native Write in a linked worktree starts 2: the dirty-check git status, then the post-call `codescout box at`',
    at: (R) => ({ cwd: join(R, 'main/.worktrees/feat'), payload: { tool_name: 'Write', tool_input: { file_path: join(R, 'main/.worktrees/feat/src/b.rs'), content: 'x' } } }),
    node: [GS, BOX_AT] },
  { name: 'codescout edit_file of a subagent in a linked worktree before workspace() (denied) starts 1: the dirty check still runs beside the deny',
    at: (R) => ({ cwd: join(R, 'main/.worktrees/feat'), payload: { tool_name: 'mcp__codescout__edit_file', tool_input: { path: 'src/a.rs' }, agent_id: 'ag' } }),
    node: [GS] },
  { name: 'native Read of a source file (denied) starts 1 in this test, which runs every core on every payload; a real session pays 0 for a denied Read (the guard denies without calling next, so postTool never runs)',
    at: (R) => ({ cwd: join(R, 'plain'), payload: read(join(R, 'plain/src/a.rs')) }), node: [BOX_AT] },
  { name: 'native Read of an exempt path (image) starts 1: only the post-call `codescout box at`; the guard starts none',
    at: (R) => ({ cwd: join(R, 'plain'), payload: read(join(R, 'plain/logo.png')) }), node: [BOX_AT] },
  { name: 'Bash ls starts 0',
    at: (R) => ({ cwd: join(R, 'plain'), payload: { tool_name: 'Bash', tool_input: { command: 'ls' } } }), node: [] },
  { name: 'Bash git worktree add, repo with one worktree starts 0: git worktree add is not a guarded verb',
    at: (R) => ({ cwd: join(R, 'solo'), payload: { tool_name: 'Bash', tool_input: { command: 'git worktree add x' } } }), node: [] },
  { name: 'Bash git worktree add, repo with two worktrees starts 0: git worktree add is not a guarded verb',
    at: (R) => ({ cwd: join(R, 'main'), payload: { tool_name: 'Bash', tool_input: { command: 'git worktree add x' } } }), node: [] },
  { name: 'Bash git commit, repo with one worktree starts 1: worktree list --porcelain',
    at: (R) => ({ cwd: join(R, 'solo'), payload: { tool_name: 'Bash', tool_input: { command: 'git commit -m x' } } }), node: [WL] },
  { name: 'Bash git commit, repo with two worktrees starts 2: worktree list --porcelain, then worktree list for the refusal text',
    at: (R) => ({ cwd: join(R, 'main'), payload: { tool_name: 'Bash', tool_input: { command: 'git commit -m x' } } }), node: [WL, WL] },
  { name: 'Agent dispatch starts 0',
    at: (R) => ({ cwd: join(R, 'plain'), payload: { tool_name: 'Agent', tool_input: { subagent_type: 'general-purpose', description: 'd', prompt: 'look at src' } } }), node: [] },
  { name: 'codescout read_file PostToolUse, no breaker file, starts 0: proofOfLife and refreshLivenessStamp stamp nothing without a pid and a rename',
    at: (R) => ({ cwd: join(R, 'plain'), payload: post('mcp__codescout__read_file', { path: 'src/a.rs' }, [{ type: 'text', text: 'ok' }]) }), node: [] },
  { name: 'run_command of review-package PostToolUse starts 0: reviewRangeContext reads the package file, no git',
    at: (R) => ({ cwd: join(R, 'plain'), payload: post('mcp__codescout__run_command', { command: 'bash review-package p a b' }, [{ type: 'text', text: JSON.stringify({ stdout: 'wrote src/a.rs: 2 commit(s), 9 bytes\n' }) }]) }), node: [] },
  { name: 'EnterWorktree naming the worktree, a .codescout above it, starts 0 under nodeIo and 1 under modIo: the .codescout link is ln -s',
    world: ENTER([{ mkdir: 'enter/.codescout' }]),
    at: (R) => ({ cwd: join(R, 'enter'), payload: post('EnterWorktree', {}, { worktreePath: join(R, 'enter/.worktrees/new') }) }),
    node: [], mod: [LN] },
  { name: 'EnterWorktree naming the worktree, no .codescout anywhere, starts 0 under nodeIo and 2 under modIo: ensureDir removes its probe (rm -rf), then ln -s',
    world: ENTER(), maskOutside: true,
    at: (R) => ({ cwd: join(R, 'enter'), payload: post('EnterWorktree', {}, { worktreePath: join(R, 'enter/.worktrees/new') }) }),
    node: [], mod: [RM, LN] },
  { name: 'EnterWorktree naming none starts 1 under nodeIo (git worktree list) and 2 under modIo (plus the ln -s of the link)',
    world: ENTER([{ mkdir: 'enter/.codescout' }]),
    at: (R) => ({ cwd: join(R, 'enter'), payload: post('EnterWorktree', {}, {}) }),
    node: [WL], mod: [WL, LN] },
  { name: 'codescout workspace() activating a pending worktree starts 0 under nodeIo and 1 under modIo: removing the pending marker is rm -rf',
    world: ENTER([{ file: 'enter/.worktrees/new/.cs-worktree-pending', content: '' }]),
    at: (R) => ({ cwd: join(R, 'enter'), payload: post('mcp__codescout__workspace', { action: 'activate', path: join(R, 'enter/.worktrees/new') }, [{ type: 'text', text: 'ok' }]) }),
    node: [], mod: [RM],
    after: (R) => assert.equal(existsSync(join(R, 'enter/.worktrees/new/.cs-worktree-pending')), false) },
  { name: 'codescout call that clears a breaker file starts 0 in both worlds: under modIo the breaker is in the in-memory temp state, so proofOfLife removes it with no process',
    world: [{ git: 'plain' }, { file: 'plain/.mcp.json', content: MCP }],
    seed: async (io, session) => {
      const f = await breakerFile(session, io);
      await io.write(f, '3\tread_file');
      assert.equal(await io.exists(f), true);
    },
    at: (R) => ({ cwd: join(R, 'plain'), payload: post('mcp__codescout__read_file', { path: 'a' }, [{ type: 'text', text: 'ok' }]) }),
    node: [],
    after: async (R, m, mode) => {
      assert.equal(await m.io.exists(join(m.tmpDir, `cs-redirect-${sha(m.session, 12)}`)), false);
      // the mod's breaker never reached the disk
      if (mode === 'mod') assert.equal(existsSync(join(m.tmpDir, `cs-redirect-${sha(m.session, 12)}`)), false);
    } },
];

for (const c of CASES) {
  for (const mode of ['node', 'mod']) {
    test(`[${mode}] ${c.name}`, async () => {
      const R = c.world ? world(c.world) : shared;
      const { cwd, payload } = c.at(R);
      const m = await measure(mode, R, cwd, payload, { seed: c.seed, maskOutside: c.maskOutside });
      const want = mode === 'mod' && c.mod ? c.mod : c.node;
      assert.deepEqual(m.flat.map((a) => [basename(a[0]), a[1]]), want);
      if (c.after) await c.after(R, m, mode);
    });
  }
}
