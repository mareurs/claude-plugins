import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { nodeIo } from '../../../codescout-companion/hooks/io-node.mjs';
import { detectFacts } from '../../../codescout-companion/hooks/core/lib-core.mjs';
import {
  translateToolCall,
  handlePreToolUse,
  hasAgyCodescout,
  detectFactsForAgy,
  emitInjectSteps,
  resolveCwd,
  subHookEnv,
} from '../codescout-companion/hooks/agy-bridge.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PLUGIN_DIR = join(HERE, '..', 'codescout-companion');

test('translateToolCall maps native agy tools and codescout MCP calls', () => {
  assert.deepEqual(
    translateToolCall({ name: 'read_file', args: { Path: '/repo/src/a.ts', StartLine: 10, EndLine: 25 } }),
    { tool_name: 'Read', tool_input: { file_path: '/repo/src/a.ts', offset: 10, limit: 16 }, isMcpCall: false },
  );

  assert.deepEqual(
    translateToolCall({ name: 'edit_file', args: { Path: '/repo/src/a.ts', Target: 'old', Replacement: 'new' } }),
    { tool_name: 'Edit', tool_input: { file_path: '/repo/src/a.ts', old_string: 'old', new_string: 'new' }, isMcpCall: false },
  );

  assert.deepEqual(
    translateToolCall({
      name: 'edit_file',
      args: { Path: '/repo/src/a.ts', Edits: [{ Target: 'a', Replacement: 'b' }, { Target: 'c', Replacement: 'd' }] },
    }),
    { tool_name: 'Edit', tool_input: { file_path: '/repo/src/a.ts', old_string: 'a\nc', new_string: 'b\nd' }, isMcpCall: false },
  );

  assert.deepEqual(
    translateToolCall({ name: 'write_file', args: { Path: '/repo/src/b.ts', Content: 'export const x = 1;' } }),
    { tool_name: 'Write', tool_input: { file_path: '/repo/src/b.ts', content: 'export const x = 1;' }, isMcpCall: false },
  );

  assert.deepEqual(
    translateToolCall({ name: 'run_command', args: { CommandLine: 'rg foo src/' } }),
    { tool_name: 'Bash', tool_input: { command: 'rg foo src/' }, isMcpCall: false },
  );

  assert.deepEqual(
    translateToolCall({
      name: 'call_mcp_tool',
      args: { ServerName: 'codescout', ToolName: 'edit_file', Arguments: { path: 'src/a.ts' } },
    }),
    { tool_name: 'mcp__codescout__edit_file', tool_input: { path: 'src/a.ts' }, isMcpCall: true },
  );

  assert.equal(
    translateToolCall({ name: 'call_mcp_tool', args: { ServerName: 'session-bridge', ToolName: 'list_sessions', Arguments: {} } }),
    null,
  );
  assert.equal(translateToolCall({ name: 'update_steps', args: {} }), null);
});

test('handlePreToolUse never blocks native agy tools even when codescout is active', async () => {
  const factsOn = {
    HAS_CODESCOUT: 'true',
    BLOCK_READS: 'true',
    TOOLS_LISTED: 'true',
    CS_SERVER_NAME: 'codescout',
    CS_PREFIX: 'mcp__codescout__',
  };

  for (const toolCall of [
    { name: 'read_file', args: { Path: '/repo/src/app.ts' } },
    { name: 'edit_file', args: { Path: '/repo/src/app.ts', Target: 'a', Replacement: 'b' } },
    { name: 'write_file', args: { Path: '/repo/src/app.ts', Content: 'x' } },
    { name: 'run_command', args: { CommandLine: 'cat /repo/src/app.ts' } },
    { name: 'update_steps', args: {} },
  ]) {
    const res = await handlePreToolUse(
      { conversationId: 'conv-1', cwd: '/repo', toolCall },
      { facts: factsOn },
    );
    assert.deepEqual(res, { decision: 'allow' }, `expected allow for ${toolCall.name}`);
  }
});

test('hasAgyCodescout detects codescout from agy mcp dir or mcp_config.json', () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-cs-detect-'));
  try {
    const emptyEnv = { HOME: dir, ANTIGRAVITY_APP_DATA_DIR: join(dir, 'app'), AGY_CONFIG_DIR: join(dir, 'cfg') };
    assert.equal(hasAgyCodescout(emptyEnv), false);

    mkdirSync(join(dir, 'app', 'mcp', 'codescout'), { recursive: true });
    assert.equal(hasAgyCodescout(emptyEnv), true);

    rmSync(join(dir, 'app'), { recursive: true, force: true });
    assert.equal(hasAgyCodescout(emptyEnv), false);

    mkdirSync(join(dir, 'cfg'), { recursive: true });
    writeFileSync(
      join(dir, 'cfg', 'mcp_config.json'),
      JSON.stringify({ mcpServers: { cs: { command: '/usr/local/bin/codescout' } } }),
    );
    assert.equal(hasAgyCodescout(emptyEnv), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('detectFactsForAgy never carries native_tools: the key is Claude Code mod only', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-cs-native-'));
  try {
    mkdirSync(join(dir, 'proj', '.claude'), { recursive: true });
    writeFileSync(join(dir, 'proj', '.claude', 'codescout-companion.json'), JSON.stringify({ native_tools: true }));
    const proj = join(dir, 'proj');
    // detectFacts must not see this machine's codescout: HOME, CLAUDE_CONFIG_DIR and the two switches that
    // force presence or ignore the project config are pinned.
    const real = nodeIo();
    const isolated = {
      HOME: dir,
      CLAUDE_CONFIG_DIR: join(dir, 'claude-config'),
      CS_COMPANION_HOST_ARMED: '',
      CS_COMPANION_IGNORE_PROJECT_CONFIG: '',
    };
    const io = { ...real, home: dir, env: (k) => (k in isolated ? isolated[k] : real.env(k)) };
    // The project config does set the key: detectFacts reads it, the bridge must not pass it on.
    assert.equal((await detectFacts(proj, io)).NATIVE_TOOLS, 'true');
    assert.equal((await detectFacts(proj, io)).HAS_CODESCOUT, 'false');
    const env = { HOME: dir, ANTIGRAVITY_APP_DATA_DIR: join(dir, 'app'), AGY_CONFIG_DIR: join(dir, 'cfg') };
    // Path 1: no codescout found by detectFacts and none in the agy config.
    const plain = await detectFactsForAgy(proj, io, env);
    assert.equal(plain.HAS_CODESCOUT, 'false');
    assert.equal(plain.NATIVE_TOOLS, 'false');
    assert.equal(plain.TOOLS_LISTED, 'true');
    // Path 2: codescout found only through the agy config.
    mkdirSync(join(dir, 'app', 'mcp', 'codescout'), { recursive: true });
    const viaAgy = await detectFactsForAgy(proj, io, env);
    assert.equal(viaAgy.HAS_CODESCOUT, 'true');
    assert.equal(viaAgy.NATIVE_TOOLS, 'false');
    assert.equal(viaAgy.TOOLS_LISTED, 'true');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('emitInjectSteps and resolveCwd follow agy hook contract', () => {
  assert.deepEqual(emitInjectSteps(''), {});
  assert.deepEqual(emitInjectSteps('hello'), {
    injectSteps: [{ systemMessage: { systemMessage: 'hello' } }],
  });
  assert.equal(resolveCwd({ cwd: '/a', workspacePaths: ['/b'] }), '/a');
  assert.equal(resolveCwd({ workspacePaths: ['/b'] }), '/b');
});

test('subHookEnv marks the child as an agy hook and leaves the environment it was given alone', () => {
  const base = { PATH: '/x', CLAUDE_CODE_SESSION_ID: 'inherited' };
  assert.deepEqual(subHookEnv(base), { ...base, CS_COMPANION_HARNESS: 'agy' });
  assert.deepEqual(base, { PATH: '/x', CLAUDE_CODE_SESSION_ID: 'inherited' });
});

test('run.sh pre-tool-use returns valid agy JSON on stdout and exits 0', () => {
  const r = spawnSync('./hooks/run.sh', ['pre-tool-use'], {
    cwd: PLUGIN_DIR,
    input: JSON.stringify({ conversationId: 'conv-1', cwd: '/tmp', toolCall: { name: 'update_steps', args: {} } }),
    encoding: 'utf8',
  });
  assert.equal(r.status, 0);
  assert.deepEqual(JSON.parse(r.stdout.trim()), { decision: 'allow' });
});

test('run.sh session-start uses agy wording (call_mcp_tool) and omits Claude-only blocks', () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-cs-start-'));
  try {
    const proj = join(dir, 'proj');
    mkdirSync(proj, { recursive: true });
    writeFileSync(
      join(proj, '.mcp.json'),
      JSON.stringify({ mcpServers: { codescout: { command: '/usr/local/bin/codescout', args: ['serve'] } } }),
    );
    const r = spawnSync('./hooks/run.sh', ['session-start'], {
      cwd: PLUGIN_DIR,
      input: JSON.stringify({ conversationId: 'agy-conv-1', cwd: proj }),
      encoding: 'utf8',
      env: { ...process.env, XDG_STATE_HOME: join(dir, 'state') },
    });
    assert.equal(r.status, 0, r.stderr);
    const out = JSON.parse(r.stdout.trim());
    const msg = out?.injectSteps?.[0]?.systemMessage?.systemMessage || '';
    assert.ok(msg.includes('call_mcp_tool(ServerName="codescout"'), `expected call_mcp_tool wording, got:\n${msg}`);
    assert.ok(!msg.includes('ToolSearch'), `unexpected ToolSearch in agy SessionStart:\n${msg}`);
    assert.ok(!msg.includes('claude mcp list'), `unexpected claude mcp list in agy SessionStart:\n${msg}`);
    assert.ok(!msg.includes("Skill('codescout-companion"), `unexpected Skill() in agy SessionStart:\n${msg}`);
    assert.ok(!msg.includes('CONTEXT MINER'), `unexpected CONTEXT MINER in agy SessionStart:\n${msg}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
