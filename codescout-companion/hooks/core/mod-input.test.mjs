// node --test codescout-companion/hooks/core/mod-input.test.mjs
// One recorded session in which a command hook and a mod both saw each call (scripts/record-hook-payloads.py):
// what mod-input.mjs makes of the mod's view must be what the command hook got.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { isScriptCall, mcpServerOf, toHookInput, toolResponseOf } from './mod-input.mjs';

const DIR = new URL('../../../tests/fixtures/claude-code-payloads/', import.meta.url);
const load = (name) => JSON.parse(readFileSync(new URL(`${name}.json`, DIR), 'utf8'));
const CASES = readdirSync(DIR).filter((f) => f.startsWith('mod-') && f !== 'mod-host.json').map((f) => f.slice(4, -5));
const host = (classic, agent) => ({
  session: { id: async () => classic.session_id, cwd: async () => classic.cwd },
  agent: { list: async () => (agent ? [{ id: 'another', type: 'x', cwd: '/x' }, agent] : []) },
});

test('the recordings hold a failed call, a call of a subagent and a codescout call', () => {
  for (const name of ['bash-fail', 'subagent-bash', 'mcp-buffered']) assert.ok(CASES.includes(name), name);
});

for (const name of CASES) {
  test(`${name}: the mod's input is the command hook's`, async () => {
    const classic = load(name);
    const { call, result, agent } = load(`mod-${name}`);
    const input = await toHookInput(host(classic, agent), call, classic.hook_event_name);
    const { permission_mode, ...same } = input; // the mod cannot know it: 'auto' stands for unknown
    assert.equal(permission_mode, 'auto');
    const keys = ['hook_event_name', 'tool_name', 'tool_input', 'session_id', 'cwd', 'agent_id', 'agent_type'].filter((k) => k in classic);
    assert.deepEqual(same, Object.fromEntries(keys.map((k) => [k, classic[k]])));

    const failed = classic.hook_event_name === 'PostToolUseFailure';
    assert.equal(result.isError === true, failed, 'afterTool leaves out a call that failed by isError');
    const server = mcpServerOf(call.tool);
    assert.equal(server ?? undefined, classic.mcp_server?.name);
    if (!failed) assert.deepEqual(toolResponseOf(result, server !== null), classic.tool_response);
  });
}

test('an isolated subagent works in its own folder; a list that fails leaves the type out', async () => {
  const { call, agent } = load('mod-subagent-bash');
  const classic = load('subagent-bash');
  const own = await toHookInput(host(classic, { ...agent, cwd: '/w/own' }), call, 'PreToolUse');
  assert.equal(own.cwd, '/w/own');
  const $ = { ...host(classic), agent: { list: async () => { throw new Error('no list'); } } };
  const input = await toHookInput($, call, 'PreToolUse');
  assert.deepEqual([input.agent_id, input.agent_type, input.cwd], [call.agentId, undefined, classic.cwd]);
});

test('no key of the envelope is an argument of the tool', async () => {
  const e = { tool: 'Bash', tool_use_id: 't', agentId: '', consent: 'x', requestMeta: {}, command: 'ls' };
  assert.deepEqual((await toHookInput(host(load('bash-pass')), e, 'PreToolUse')).tool_input, { command: 'ls' });
});

test('a text result of an MCP tool is read as one block', () => {
  assert.deepEqual(toolResponseOf({ result: 'a' }, true), [{ type: 'text', text: 'a' }]);
  assert.deepEqual(toolResponseOf({ result: { x: 1 }, text: 'b' }, true), [{ type: 'text', text: 'b' }]);
  assert.deepEqual(toolResponseOf({ result: { x: 1 } }, true), { x: 1 });
  assert.equal(mcpServerOf('mcp__a__b__tool'), 'a__b');
});

// What register.ts and the io port of the mod read of `$` beside the calls: [noun, path in its answer, type].
const READ = [
  ['session.info', ['platform'], 'string'],
  ['process.hookEnv', ['CLAUDE_PLUGIN_DATA'], 'string'],
  ['process.hookEnv', ['CLAUDE_PID'], 'string'],
  ['process.hookEnv', ['CLAUDE_PROJECT_DIR'], 'string'],
  ['process.run', ['exitCode'], 'number'],
  ['process.run', ['stdout'], 'string'],
  ['process.run', ['stderr'], 'string'],
  ['process.run', ['isStdoutTruncated'], 'boolean'],
  ['fs.list', [0, 'name'], 'string'],
  ['fs.list', [0, 'kind'], 'string'],
  ['fs.list', [0, 'mtimeMs'], 'number'],
  ['tool.list', [0, 'name'], 'string'],
  ['tool.describe', ['description'], 'string'],
  ['tool.describe', ['isDeferred'], 'boolean'],
  ['mcp.call', ['read_file', 'content', 0, 'text'], 'string'],
  ['mcp.call', ['read_file', 'isError'], 'boolean'],
  ['agent.spawn', ['prompt'], 'string'],
  ['agent.spawn', ['subagentType'], 'string'],
];
test('the nouns the mod reads answer with the fields it reads', () => {
  const said = load('mod-host');
  for (const [noun, path, type] of READ) {
    assert.equal(typeof path.reduce((v, k) => v?.[k], said[noun]), type, `${noun} ${path.join('.')}`);
  }
});

test("a Code Mode script's call is known by its recorded id, and no other call is taken for one", () => {
  assert.ok(isScriptCall(load('script-read')), `Claude Code sends ${load('script-read').tool_use_id}`);
  for (const name of CASES) assert.ok(!isScriptCall(load(name)), name);
  assert.ok(!isScriptCall({}));
});
