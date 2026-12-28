// node --test codescout-companion/hooks/core/review-range.test.mjs
// The packages here hold what `git log --format=medium` prints for real commits, in the layout of
// the script `review-package` of superpowers:subagent-driven-development.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { nodeIo } from '../io-node.mjs';
import { postTool } from './post-tool.mjs';

const ME = 'f42df70a-0593-4712-9136-c96c5b3e4928';
const PEER = '097928bc-cddd-4b86-94ea-4b1edcde9ae7';
const AGY = '9bb52739-139c-415c-b94d-93334dcc2d2c';
const dirs = [];
process.on('exit', () => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });
const noFacts = async () => assert.fail('no detection for this check');

/** A repository with one base commit, then one commit per `[subject, trailer value, body?]`. */
function packageOf(commits, { name = 'review-aaaaaaa..bbbbbbb.diff', log = [] } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'review-range-'));
  dirs.push(dir);
  const git = (...a) =>
    execFileSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@example.com', '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...a], { cwd: dir, encoding: 'utf8' });
  git('init', '-q');
  git('commit', '-q', '--allow-empty', '-m', 'base');
  const base = git('rev-parse', 'HEAD').trim();
  const shas = commits.map(([subject, session, body, merge]) => {
    if (merge) {
      git('checkout', '-q', '-b', 'side', base);
      git('commit', '-q', '--allow-empty', '-m', 'on the side');
      git('checkout', '-q', '-');
    }
    const text = [subject, body, session && `Co-Authored-By: X <x@example.com>\nSession-Id: ${session}`].filter(Boolean).join('\n\n');
    git(...(merge ? ['merge', '-q', '--no-ff', '-m', text, 'side'] : ['commit', '-q', '--allow-empty', '-m', text]));
    return git('rev-parse', 'HEAD').trim().slice(0, 9);
  });
  const file = join(dir, name);
  const text = `# Review package: ${base}..HEAD\n\n## Commits\n${git(...log.flatMap((c) => ['-c', c]), 'log', '--format=medium', `${base}..HEAD`)}\n## Files changed\n\n## Diff\n`;
  writeFileSync(file, text);
  const line = `wrote ${file}: ${commits.length} commit(s), ${text.length} bytes\n`;
  return { dir, file, shas, line };
}

const COMMAND = 'bash "$SK/scripts/review-package" docs/plan.md aaaaaaa HEAD';
const viaBash = (p, extra = {}) => ({
  hook_event_name: 'PostToolUse', tool_name: 'Bash', session_id: ME, cwd: p.dir,
  tool_input: { command: COMMAND }, tool_response: { stdout: p.line, stderr: '' }, ...extra,
});
const viaRunCommand = (p, extra = {}) => ({
  ...viaBash(p), tool_name: 'mcp__codescout__run_command',
  tool_response: [{ type: 'text', text: JSON.stringify({ exit_code: 0, stdout: `clean\n${p.line}` }) }], ...extra,
});
const contextOf = async (input) => (await postTool(input, nodeIo(), noFacts)).context;

const MIXED = [['mine one', ME], ['docs(x): a peer entry', PEER], ['mine two', ME], ['agy work', `agy:${AGY}`]];

for (const [host, call] of [['Bash', viaBash], ['run_command', viaRunCommand]]) {
  test(`${host}: a package that mixes sessions names the commits of the others, and which are yours`, async () => {
    const p = packageOf(MIXED);
    const text = await contextOf(call(p));
    assert.equal(
      text,
      `[cs-hint] This review package holds commits of other sessions, 2 of 4:\n` +
        `  ${p.shas[1]} docs(x): a peer entry (session 097928bc)\n` +
        `  ${p.shas[3]} agy work (session 9bb52739)\n` +
        `Yours, oldest first: ${p.shas[0]} ${p.shas[2]}. To review only the commits of this session, package \`<first>^ <last>\` for commits in a row and \`<sha>^ <sha>\` for a single one. Keep this package if the review is of all of them.`,
    );
  });
}

test('silent: all commits of this session', async () => {
  assert.equal(await contextOf(viaBash(packageOf([['a', ME], ['b', ME]]))), undefined);
});

test('silent: a review of the work of another session holds none of yours', async () => {
  assert.equal(await contextOf(viaBash(packageOf([['a', PEER], ['b', `agy:${AGY}`]]))), undefined);
});

test('a commit with no Session-Id is of an unknown session: it never counts as a peer', async () => {
  assert.equal(await contextOf(viaBash(packageOf([['a', ME], ['no trailer', null]]))), undefined);
  assert.equal(await contextOf(viaBash(packageOf([['a', null], ['b', null]]))), undefined);
  const p = packageOf([['a', ME], ['no trailer', null], ['b', PEER]]);
  const text = await contextOf(viaBash(p));
  assert.match(text, /^\[cs-hint\] This review package holds commits of other sessions, 1 of 3:/);
  assert.ok(!text.includes('no trailer') && !text.includes(p.shas[1]));
});

test('the trailer decides, not a Session-Id quoted in the text of the message', async () => {
  const quoted = `The hook writes a line:\n\nSession-Id: ${PEER}\n\nand no more.`;
  assert.equal(await contextOf(viaBash(packageOf([['a', ME], ['b', ME, quoted]]))), undefined);
  assert.equal(await contextOf(viaBash(packageOf([['a', ME], ['b', null, quoted]]))), undefined);
});

test('a long list is cut, and says how many are left', async () => {
  const p = packageOf([['mine', ME], ...Array.from({ length: 9 }, (_, i) => [`peer ${i}`, PEER])]);
  const text = await contextOf(viaBash(p));
  assert.match(text, /^\[cs-hint\] This review package holds commits of other sessions, 9 of 10:/);
  assert.match(text, /peer 4 \(session 097928bc\)\n {2}and 4 more\nYours, oldest first: /);
  assert.ok(!text.includes('peer 5'));
});

test('a relative path is read from the directory of the call', async () => {
  const p = packageOf(MIXED, { name: 'out.diff' });
  const line = p.line.replace(p.file, 'out.diff');
  assert.match(await contextOf(viaBash(p, { tool_response: { stdout: line } })), /^\[cs-hint\] This review package holds commits of other sessions, 2 of 4:/);
});

test('silent: another tool, another command, no written line, a file that is gone or is no package', async () => {
  const p = packageOf(MIXED);
  assert.equal(await contextOf(viaBash(p, { tool_name: 'Read' })), undefined);
  assert.equal(await contextOf(viaBash(p, { tool_input: { command: 'cat log.txt' } })), undefined);
  assert.equal(await contextOf(viaBash(p, { tool_response: { stdout: 'bad BASE: x\n' } })), undefined);
  assert.equal(await contextOf(viaBash(p, { session_id: '' })), undefined);
  assert.equal(await contextOf(viaRunCommand(p, { tool_response: [{ type: 'text', text: 'not json' }] })), undefined);
  assert.equal(await contextOf(viaBash(p, { tool_response: { stdout: p.line.replace(p.file, `${p.file}.gone`) } })), undefined);
  writeFileSync(p.file, 'something else\n');
  assert.equal(await contextOf(viaBash(p)), undefined);
});

test('a merge of this session is not listed: its `<sha>^ <sha>` is the whole merged branch', async () => {
  const p = packageOf([['mine', ME], ['peer', PEER], ['Merge branch side', ME, null, true]]);
  const text = await contextOf(viaBash(p));
  assert.match(text, /^\[cs-hint\] This review package holds commits of other sessions, 1 of 4:/);
  assert.match(text, new RegExp(`Yours, oldest first: ${p.shas[0]}\\. `));
  // a merge of a peer's branch, with no other commit of this session: nothing of yours to review alone
  assert.equal(await contextOf(viaBash(packageOf([['peer', PEER], ['Merge branch side', ME, null, true]]))), undefined);
});

test('the list of yours is cut too', async () => {
  const p = packageOf([['peer', PEER], ...Array.from({ length: 7 }, (_, i) => [`mine ${i}`, ME])]);
  assert.ok((await contextOf(viaBash(p))).includes(`Yours, oldest first: ${p.shas.slice(1, 6).join(' ')} and 2 more. `));
});

test('git settings that change the commit line of the log', async () => {
  for (const log of [['log.decorate=short'], ['log.abbrevCommit=true'], ['log.abbrevCommit=true', 'core.abbrev=7']]) {
    const p = packageOf(MIXED, { log });
    const text = await contextOf(viaBash(p));
    assert.match(text, /^\[cs-hint\] This review package holds commits of other sessions, 2 of 4:/, log.join());
    assert.ok(text.includes(`  ${p.shas[1].slice(0, 7)}`), log.join());
    assert.equal(text.split('\n').length, 4, text);
    assert.ok(!text.includes('(HEAD'), text);
  }
});
