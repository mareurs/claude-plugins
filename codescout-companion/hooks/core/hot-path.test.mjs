// node --test codescout-companion/hooks/core/hot-path.test.mjs
// The hot-path process audit: representative payloads run through the four cores (editGuards,
// preToolGuard, agentHooks, postTool, as the mod runs them on one call) over a counting Io, and the
// number of processes started (io.run calls) is pinned per payload. A process costs 0.2-0.5 s on the
// Windows VDI, so a core that starts one more process on a hot path must fail here. The table with the
// VDI cost per payload is in the design spec, section "Hot-path processes".
// HOT_PATH_DUMP=1 prints the measured argv of every payload.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync, chmodSync } from 'node:fs';
import { join, basename } from 'node:path';
import { editGuards } from './edit-guards.mjs';
import { preToolGuard } from './pre-tool.mjs';
import { agentHooks } from './agent-hooks.mjs';
import { postTool } from './post-tool.mjs';
import { detectFacts } from './lib-core.mjs';
import { norm } from './guard-rules.mjs';
import { buildHooksWorld, mkRoot, worldIo, sub } from './fixtures/hooks-world.mjs';

const MCP = '{"mcpServers":{"codescout":{"command":"/usr/local/bin/codescout"}}}';
const CORES = { editGuards, preToolGuard, agentHooks, postTool };

/** An Io that counts every `run` call and records its argv; the rest is the wrapped Io. */
function countingIo(io) {
  const calls = [];
  return { ...io, calls, run: async (argv, opts) => { calls.push(argv); return io.run(argv, opts); } };
}

// One world for all payloads: the repos are read-only for the cores except their own markers.
const root = mkRoot();
buildHooksWorld(root, sub([
  { git: 'plain' }, { file: 'plain/.mcp.json', content: MCP }, { file: 'plain/src/a.rs', content: 'fn a() {}' },
  { git: 'cons' }, { file: 'cons/.mcp.json', content: MCP }, { file: 'cons/src/a.rs', content: 'fn a() {}' },
  { file: 'cons/docs/boxes/b/constitution/readme.md', content: '---\nkind: collection\n---\n' },
  { git: 'main' }, { file: 'main/.mcp.json', content: MCP },
  { worktree: 'main/.worktrees/feat', of: 'main' }, { file: 'main/.worktrees/feat/.mcp.json', content: MCP },
  { file: 'main/.worktrees/feat/src/a.rs', content: 'fn a() {}' },
  { file: 'main/.worktrees/feat/.cs-worktree-pending', content: '' },
  { git: 'solo' }, { file: 'solo/.mcp.json', content: MCP },
  { git: 'enter' }, { file: 'enter/.mcp.json', content: MCP },
  { worktree: 'enter/.worktrees/new', of: 'enter' },
  { file: 'noscm/.mcp.json', content: MCP }, { file: 'noscm/src/a.rs', content: 'fn a() {}' },
], root));

// A codescout stand-in on PATH for the constitution check: one process, an empty rule list.
const bin = join(root, 'bin');
mkdirSync(bin);
writeFileSync(join(bin, 'codescout'), '#!/bin/sh\necho "[]"\n');
chmodSync(join(bin, 'codescout'), 0o755);
const PATH = `${bin}:${process.env.PATH}`;

let n = 0;
/** Run one payload through the four cores; returns the argv list per core. */
async function measure(cwd, payload) {
  const session = `hp-${++n}`;
  const input = { hook_event_name: 'PreToolUse', session_id: session, cwd, ...payload };
  const out = {};
  for (const [name, core] of Object.entries(CORES)) {
    const io = countingIo(worldIo(root, { CS_COMPANION_HOST_ARMED: '1', CLAUDE_CODE_SESSION_ID: session, PATH }));
    const facts = () => detectFacts(norm(cwd), io);
    await core(input, io, facts);
    out[name] = io.calls;
  }
  const flat = Object.values(out).flat();
  if (process.env.HOT_PATH_DUMP) console.error(JSON.stringify({ payload: payload.tool_name, cwd, count: flat.length, per: out }));
  return { out, flat };
}

const P = (...a) => join(root, ...a);
const read = (p) => ({ tool_name: 'Read', tool_input: { file_path: p } });

// [name (with the count and its cause), cwd, payload, argv[0..1] of every process started, in order]
const CASES = [
  ['Edit of a source file, repo without a constitution starts 1: the dirty-check git status',
    P('plain'), { tool_name: 'Edit', tool_input: { file_path: P('plain/src/a.rs') } }, [['git', 'status']]],
  ['Edit of a source file, repo with a constitution starts 2: the constitution check plus the dirty-check git status',
    P('cons'), { tool_name: 'Edit', tool_input: { file_path: P('cons/src/a.rs') } }, [['codescout', 'constitution-check'], ['git', 'status']]],
  ['Edit of a source file outside any repository starts 1: the dirty check starts git status even where no repository exists (it fails and warns nothing)',
    P('noscm'), { tool_name: 'Edit', tool_input: { file_path: P('noscm/src/a.rs') } }, [['git', 'status']]],
  ['native Write in a linked worktree starts 1: the dirty-check git status',
    P('main/.worktrees/feat'), { tool_name: 'Write', tool_input: { file_path: P('main/.worktrees/feat/src/b.rs'), content: 'x' } }, [['git', 'status']]],
  ['codescout edit_file in a linked worktree before workspace() (denied) starts 1: the dirty check still runs beside the worktree deny',
    P('main/.worktrees/feat'), { tool_name: 'mcp__codescout__edit_file', tool_input: { path: 'src/a.rs' } }, [['git', 'status']]],
  ['native Read of a source file (denied) starts 0',
    P('plain'), read(P('plain/src/a.rs')), []],
  ['native Read of an exempt path (image) starts 0',
    P('plain'), read(P('plain/logo.png')), []],
  ['Bash ls starts 0',
    P('plain'), { tool_name: 'Bash', tool_input: { command: 'ls' } }, []],
  ['Bash git worktree add, repo with one worktree starts 0: git worktree add is not a guarded verb',
    P('solo'), { tool_name: 'Bash', tool_input: { command: 'git worktree add x' } }, []],
  ['Bash git worktree add, repo with two worktrees starts 0: git worktree add is not a guarded verb',
    P('main'), { tool_name: 'Bash', tool_input: { command: 'git worktree add x' } }, []],
  ['Bash git commit, repo with one worktree starts 1: worktree list --porcelain',
    P('solo'), { tool_name: 'Bash', tool_input: { command: 'git commit -m x' } }, [['git', '-C']]],
  ['Bash git commit, repo with two worktrees starts 2: worktree list --porcelain, then worktree list for the refusal text',
    P('main'), { tool_name: 'Bash', tool_input: { command: 'git commit -m x' } }, [['git', '-C'], ['git', '-C']]],
  ['Agent dispatch starts 0',
    P('plain'), { tool_name: 'Agent', tool_input: { subagent_type: 'general-purpose', description: 'd', prompt: 'look at src' } }, []],
  ['codescout read_file PostToolUse starts 0',
    P('plain'), { hook_event_name: 'PostToolUse', tool_name: 'mcp__codescout__read_file', tool_input: { path: 'src/a.rs' }, tool_response: [{ type: 'text', text: 'ok' }] }, []],
  ['EnterWorktree, the response names the worktree starts 0: the response names the worktree; the symlink is an io.symlink, not a process',
    P('enter'), { hook_event_name: 'PostToolUse', tool_name: 'EnterWorktree', tool_input: {}, tool_response: { worktree_path: P('enter/.worktrees/new') } }, []],
  ['EnterWorktree, the response names none (git worktree list finds it) starts 1: git worktree list --porcelain',
    P('enter'), { hook_event_name: 'PostToolUse', tool_name: 'EnterWorktree', tool_input: {}, tool_response: {} }, [['git', '-C']]],
];

for (const [name, cwd, payload, want] of CASES) {
  test(name, async () => {
    const { flat } = await measure(cwd, payload);
    assert.deepEqual(flat.map((a) => [basename(a[0]), a[1]]), want);
  });
}
