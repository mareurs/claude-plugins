// codescout configured in Codex only: $CODEX_HOME/config.toml names the server and no Claude Code file does.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { nodeIo } from '../io-node.mjs';
import { detect } from '../detect.mjs';
import { codexMcpConfig } from './codex-config.mjs';
import { detectFacts, resolveCodescoutBinary } from './lib-core.mjs';

const HOOKS = dirname(dirname(fileURLToPath(import.meta.url)));
const PAYLOADS = join(HOOKS, '../../tests/fixtures/codex-payloads');
const roots = [];
const tmp = () => { const r = realpathSync(mkdtempSync(join(tmpdir(), 'codex-config-'))); roots.push(r); return r; };
process.on('exit', () => { for (const r of roots) rmSync(r, { recursive: true, force: true }); });

// Each answer is that of `codex mcp list --json` (codex-cli 0.180.0, 2026-12-28), without the servers it calls disabled.
const CASES = [
  ['a table', '[mcp_servers.codescout]\ncommand = "/x/codescout" # c\nargs = ["start"]\n\n[mcp_servers.codescout.env]\ncommand = "no"',
    { codescout: { command: '/x/codescout', args: ['start'] } }],
  ['a quoted name and a literal string', '[mcp_servers."code-scout.v1"]\ncommand = \'/x/codescout\'',
    { 'code-scout.v1': { command: '/x/codescout', args: [] } }],
  ['an inline table', '[mcp_servers]\ncs = { command = "/x/codescout", args = ["start"] }',
    { cs: { command: '/x/codescout', args: ['start'] } }],
  ['a disabled inline table', '[mcp_servers]\ncs = { command = "/x/codescout", args = ["start"], enabled = false }', {}],
  ['a dotted key', 'mcp_servers.cs.command = "/x/codescout"', { cs: { command: '/x/codescout', args: [] } }],
  ['an array over lines', '[mcp_servers.cs]\ncommand = "uvx"\nargs = [\n  "--from", # c\n  "codescout",\n]',
    { cs: { command: 'uvx', args: ['--from', 'codescout'] } }],
  ['a disabled table', '[mcp_servers.cs]\ncommand = "uvx"\nargs = [\n  "codescout",\n]\nenabled = false', {}],
  ['a header inside a text', 'developer_instructions = """\n[mcp_servers.codescout]\ncommand = "x"\n"""', {}],
  ['spaces in a header and a multi-line string', '[ mcp_servers . cs ]\ncommand = """/x/codescout"""',
    { cs: { command: '/x/codescout', args: [] } }],
  ['another table after it', '[mcp_servers.a]\ncommand = "a"\r\n[tools]\ncommand = "codescout"', { a: { command: 'a', args: [] } }],
];
for (const [name, text, want] of CASES) {
  test(`codexMcpConfig: ${name}`, () => assert.deepEqual(codexMcpConfig(text), { mcpServers: want }));
}

const TOML = '[mcp_servers.codescout-x]\ncommand = "~/bin/cs"\nargs = ["start"]\n';
function world() {
  const home = tmp();
  const cwd = join(home, 'proj');
  mkdirSync(cwd);
  mkdirSync(join(home, 'bin'));
  mkdirSync(join(home, '.codex'));
  writeFileSync(join(home, 'bin', 'cs'), '#!/bin/sh\n', { mode: 0o755 });
  writeFileSync(join(home, '.codex', 'config.toml'), TOML);
  return { home, cwd };
}
/** The port under a host process called `comm`. */
function hosted(comm, env) {
  const io = nodeIo();
  return {
    ...io, platform: 'linux', pid: 30, env: (n) => env[n],
    read: async (f) => {
      const [, pid, what] = /^\/proc\/(\d+)\/(comm|stat)$/.exec(f) ?? [];
      if (!pid) return io.read(f);
      const row = { 30: ['node', 20], 20: [comm, 1] }[pid];
      return what === 'comm' ? `${row[0]}\n` : `${pid} (${row[0]}) S ${row[1]} 0 0`;
    },
  };
}

test('the core detector reads config.toml under Codex only', async () => {
  const { home, cwd } = world();
  const env = { HOME: home, PATH: '' };
  assert.equal((await detectFacts(cwd, hosted('codex', env))).HAS_CODESCOUT, 'true');
  assert.equal((await detectFacts(cwd, hosted('claude', env))).HAS_CODESCOUT, 'false');
  assert.equal(await resolveCodescoutBinary(cwd, hosted('codex', env)), join(home, 'bin', 'cs'));
  assert.equal(await resolveCodescoutBinary(cwd, hosted('claude', env)), null);
  const moved = join(home, 'elsewhere');
  mkdirSync(moved);
  assert.equal((await detectFacts(cwd, hosted('codex', { ...env, CODEX_HOME: moved }))).HAS_CODESCOUT, 'false');
  writeFileSync(join(moved, 'config.toml'), TOML);
  assert.equal((await detectFacts(cwd, hosted('codex', { ...env, CODEX_HOME: moved }))).HAS_CODESCOUT, 'true');
});

test('in a Codex session no file of Claude Code names a server', async () => {
  const { home, cwd } = world();
  const config = JSON.stringify({ mcpServers: { codescout: { command: join(home, 'bin', 'cs') } } });
  rmSync(join(home, '.codex', 'config.toml'));
  mkdirSync(join(home, '.claude'));
  for (const file of [join(cwd, '.mcp.json'), join(home, '.claude.json'), join(home, '.claude', 'settings.json')]) {
    writeFileSync(file, config);
    const env = { HOME: home, PATH: '' };
    assert.equal(detect(cwd, home, null, join(home, '.codex')).HAS_CODESCOUT, 'false', file);
    assert.equal(detect(cwd, home, null).HAS_CODESCOUT, 'true', `control: ${file}`);
    assert.equal((await detectFacts(cwd, hosted('codex', env))).HAS_CODESCOUT, 'false', file);
    assert.equal((await detectFacts(cwd, hosted('claude', env))).HAS_CODESCOUT, 'true', `control: ${file}`);
    assert.equal(await resolveCodescoutBinary(cwd, hosted('codex', env)), null, file);
    rmSync(file);
  }
  mkdirSync(join(cwd, '.claude'));
  writeFileSync(join(cwd, '.claude', 'codescout-companion.json'), '{"server_name": "codescout"}');
  assert.equal(detect(cwd, home, null, join(home, '.codex')).HAS_CODESCOUT, 'true', 'server_name arms a server that config.toml does not name');
  assert.equal((await detectFacts(cwd, hosted('codex', { HOME: home }))).HAS_CODESCOUT, 'true');
});

test('detect: a Codex session reads config.toml, a Claude Code session its own files', () => {
  const { home, cwd } = world();
  writeFileSync(join(home, '.claude.json'), JSON.stringify({ mcpServers: { codescout: { command: '/claude/codescout' } } }));
  const pick = ({ CS_SERVER_NAME, CS_PREFIX, CS_BINARY }) => [CS_SERVER_NAME, CS_PREFIX, CS_BINARY];
  assert.deepEqual(pick(detect(cwd, home, null, join(home, '.codex'))), ['codescout-x', 'mcp__codescout-x__', join(home, 'bin', 'cs')]);
  assert.deepEqual(pick(detect(cwd, home, null)), ['codescout', 'mcp__codescout__', '/claude/codescout']);
});

test('the hooks of a Codex session speak when only config.toml names codescout', { skip: process.platform !== 'linux' }, () => {
  const { home, cwd } = world();
  for (const host of ['codex', 'claude']) { // the kernel names a script process after its file
    writeFileSync(join(home, 'bin', host), '#!/bin/bash\nnode "$@"\n', { mode: 0o755 });
  }
  writeFileSync(join(cwd, 'a.py'), 'x = 1\n');
  mkdirSync(join(home, 'tmp'));
  const env = { PATH: process.env.PATH, HOME: home, TMPDIR: join(home, 'tmp'), XDG_STATE_HOME: join(home, 'state') };
  const run = (host, hook, fixture) => {
    const input = { ...JSON.parse(readFileSync(join(PAYLOADS, fixture), 'utf8')), cwd };
    const r = spawnSync(join(home, 'bin', host), [join(HOOKS, hook)], { input: JSON.stringify(input), env, cwd, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout;
  };
  assert.match(run('codex', 'pre-tool-guard.mjs', 'pre-patch.json'), /"permissionDecision":\s*"deny"/);
  assert.match(run('codex', 'subagent-guidance.mjs', 'subagent-start.json'), /codescout/);
  assert.equal(run('claude', 'pre-tool-guard.mjs', 'pre-patch.json').trim(), '', 'control: Claude Code does not read config.toml');
});
