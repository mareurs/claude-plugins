import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import {
  translateToolCall,
  handlePreToolUse,
  hasAgyCodescout,
  emitInjectSteps,
  resolveCwd,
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

test('handlePreToolUse denies native source read/bash when codescout is active, allows exempt paths and non-codescout', async () => {
  const factsOn = {
    HAS_CODESCOUT: 'true',
    BLOCK_READS: 'true',
    TOOLS_LISTED: 'true',
    CS_SERVER_NAME: 'codescout',
    CS_PREFIX: 'mcp__codescout__',
  };
  const factsOff = { HAS_CODESCOUT: 'false', BLOCK_READS: 'true', TOOLS_LISTED: 'true' };

  const denyRead = await handlePreToolUse(
    { conversationId: 'conv-1', cwd: '/repo', toolCall: { name: 'read_file', args: { Path: '/repo/src/app.ts' } } },
    { facts: factsOn },
  );
  assert.equal(denyRead.decision, 'deny');
  assert.ok(denyRead.reason && denyRead.reason.length > 0);
  assert.ok(!denyRead.reason.includes('ToolSearch'), 'agy deny message must not mention ToolSearch');

  const allowImage = await handlePreToolUse(
    { conversationId: 'conv-1', cwd: '/repo', toolCall: { name: 'read_file', args: { Path: '/repo/logo.png' } } },
    { facts: factsOn },
  );
  assert.deepEqual(allowImage, { decision: 'allow' });

  const allowBlockReadsOff = await handlePreToolUse(
    { conversationId: 'conv-1', cwd: '/repo', toolCall: { name: 'read_file', args: { Path: '/repo/src/app.ts' } } },
    { facts: { ...factsOn, BLOCK_READS: 'false' } },
  );
  assert.deepEqual(allowBlockReadsOff, { decision: 'allow' });

  const allowNoCs = await handlePreToolUse(
    { conversationId: 'conv-1', cwd: '/repo', toolCall: { name: 'read_file', args: { Path: '/repo/src/app.ts' } } },
    { facts: factsOff },
  );
  assert.deepEqual(allowNoCs, { decision: 'allow' });

  const denyCat = await handlePreToolUse(
    { conversationId: 'conv-1', cwd: '/repo', toolCall: { name: 'run_command', args: { CommandLine: 'cat /repo/src/app.ts' } } },
    { facts: factsOn },
  );
  assert.equal(denyCat.decision, 'deny');

  const allowOther = await handlePreToolUse(
    { conversationId: 'conv-1', cwd: '/repo', toolCall: { name: 'update_steps', args: {} } },
    { facts: factsOn },
  );
  assert.deepEqual(allowOther, { decision: 'allow' });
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

test('emitInjectSteps and resolveCwd follow agy hook contract', () => {
  assert.deepEqual(emitInjectSteps(''), {});
  assert.deepEqual(emitInjectSteps('hello'), {
    injectSteps: [{ systemMessage: { systemMessage: 'hello' } }],
  });
  assert.equal(resolveCwd({ cwd: '/a', workspacePaths: ['/b'] }), '/a');
  assert.equal(resolveCwd({ workspacePaths: ['/b'] }), '/b');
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
