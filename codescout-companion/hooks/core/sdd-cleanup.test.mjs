import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const bashHook = fileURLToPath(new URL('../pre-tool-guard.mjs', import.meta.url));
const mcpHook = fileURLToPath(new URL('../pre-edit-guards.mjs', import.meta.url));
const plan = '.superpowers/sdd/test plan';
const archive = 'docs/sdd/test plan';
const records = ['progress.md', 'task-1-brief.md', 'task-1-report.md'];

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'sdd-cleanup-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', [
    '-C', root, '-c', 'user.name=SDD Test', '-c', 'user.email=sdd@example.test',
    '-c', 'commit.gpgsign=false', ...args,
  ], { stdio: 'pipe' });
  git('init', '-q');
  writeFileSync(join(root, '.gitignore'), '.superpowers/\n');
  git('add', '.gitignore');
  git('commit', '-qm', 'init');
  mkdirSync(join(root, plan), { recursive: true });
  for (const name of [...records, 'review-1.diff']) {
    writeFileSync(join(root, plan, name), name + '\n');
  }

  function result(command, tool_name = 'Bash', args = {}, cwd = root) {
    const raw = execFileSync(process.execPath, [tool_name === 'Bash' ? bashHook : mcpHook], {
      input: JSON.stringify({ cwd, tool_name, tool_input: { command, ...args } }),
      encoding: 'utf8',
    });
    return raw.trim() ? JSON.parse(raw).hookSpecificOutput?.permissionDecisionReason ?? '' : '';
  }
  return { root, git, result };
}

test('SDD cleanup requires matching committed copies of every plan record', (t) => {
  const { root, git, result } = fixture(t);
  const command = 'rm -rf -- "' + plan + '"';
  const deny = /Archive the SDD plan/;
  assert.match(result(command), deny);
  assert.match(result(command, 'mcp__codescout__run_command'), deny);
  assert.match(result(command, 'mcp__codescout__run_command', { workspace: root }, tmpdir()), deny);

  const destination = join(root, archive);
  mkdirSync(destination, { recursive: true });
  for (const name of records.slice(0, -1)) cpSync(join(root, plan, name), join(destination, name));
  git('add', '--', archive);
  git('commit', '-qm', 'partial archive');
  assert.match(result(command), deny, 'a committed ledger alone is insufficient');

  const report = records.at(-1);
  cpSync(join(root, plan, report), join(destination, report));
  git('add', '--', archive);
  assert.match(result(command), deny, 'staging the archive is insufficient');
  git('commit', '-qm', 'complete archive');
  assert.doesNotMatch(result(command), deny, 'the committed archive allows cleanup');
  assert.doesNotMatch(result(command, 'mcp__codescout__run_command'), deny);

  writeFileSync(join(root, plan, report), 'updated report\n');
  assert.match(result(command), deny, 'a committed but stale archive is insufficient');
});

test('SDD cleanup accepts a committed copy whose name carries a prefix', (t) => {
  const { root, git, result } = fixture(t);
  const command = 'rm -rf -- "' + plan + '"';
  const deny = /Archive the SDD plan/;
  const destination = join(root, archive);
  mkdirSync(destination, { recursive: true });
  for (const name of records) cpSync(join(root, plan, name), join(destination, 'work-stream-' + name));
  git('add', '--', archive);
  git('commit', '-qm', 'prefixed archive');
  assert.doesNotMatch(result(command), deny, 'prefixed copies of the same bytes allow cleanup');

  writeFileSync(join(root, plan, 'progress.md'), 'updated ledger\n');
  assert.match(result(command), deny, 'a prefixed copy of other bytes is insufficient');

  cpSync(join(root, plan, 'progress.md'), join(destination, 'unrelated.md'));
  git('add', '--', archive);
  git('commit', '-qm', 'copy under a name that does not end with the record');
  assert.match(result(command), deny, 'the name must end with the record name');
});

test('SDD cleanup recognizes literal paths without treating shell text as cleanup', (t) => {
  const { root, result } = fixture(t);
  const deny = /Archive the SDD plan/;
  assert.match(result('rm -rf "' + join(root, plan) + '/"'), deny);
  assert.match(result('cd "' + root + '" && rm -rf "' + plan + '"', 'Bash', {}, tmpdir()), deny);
  assert.match(result('rm -rf "test plan"', 'mcp__codescout__run_command', { cwd: '.superpowers/sdd' }), deny);
  assert.match(result('rm -rf .superpowers/sdd'), deny);
  assert.doesNotMatch(result('echo "rm -rf ' + plan + '"'), deny);
  assert.doesNotMatch(result("cat <<'EOF'\nrm -rf \"" + plan + "\"\nEOF"), deny);
  assert.doesNotMatch(result('rm -f "' + plan + '/review-1.diff"'), deny);
  assert.doesNotMatch(result('rm -rf ".superpowers/sdd/missing plan"'), deny);
});
