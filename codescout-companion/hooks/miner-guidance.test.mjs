import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMinerAgent, minerGuide, minerLessons, MINER_LESSON_CAP } from './miner-guidance.mjs';

const hook = fileURLToPath(new URL('./subagent-guidance.mjs', import.meta.url));
const TEMPLATE = fileURLToPath(new URL('../box-templates/miner-box', import.meta.url));
const FALLBACK = 'Your guide did not load: call get_guide("context-miner") first.';
const bytes = (s) => Buffer.byteLength(s, 'utf8');
const sh = (s) => `'${s.replaceAll("'", `'\\''`)}'`;

// A fake codescout that answers only the exact argument strings it is given, in the style of fakeBox in
// subagent-guidance.test.mjs: a call shape it does not know exits 101, which reads as a failure. Every reply is
// a file, so no quoting of the reply text is needed. The binary is named `codescout` and lives in <dir>/bin,
// so a PATH that starts with that directory finds it. It never touches the user's state: no test here runs
// a real binary.
function fakeCs(dir, answers) {
  const bin = join(dir, 'bin');
  mkdirSync(bin, { recursive: true });
  const cases = Object.entries(answers).map(([args, { out = '', status = 0 }], i) => {
    const reply = join(bin, `reply-${i}`);
    writeFileSync(reply, out);
    return `  ${sh(args)}) cat ${sh(reply)}; exit ${status};;`;
  });
  const path = join(bin, 'codescout');
  writeFileSync(path, `#!/usr/bin/env bash\ncase "$*" in\n${cases.join('\n')}\n  *) exit 101;;\nesac\n`);
  chmodSync(path, 0o755);
  return path;
}

// A guide of exactly `size` bytes (ASCII) that starts as the real one does.
const guideOf = (size) => '# Context miner\n' + ('Search memory first, then boxes, then code.\n'.repeat(200)).slice(0, size - 16);
// `n` lessons of exactly 80 bytes each, newline included.
const lessonLines = (n) => Array.from({ length: n }, (_, i) => `L${String(i).padStart(2, '0')} `.padEnd(79, 'x') + '\n').join('');

test('isMinerAgent matches the bare and the plugin-scoped type only', () => {
  assert.equal(isMinerAgent('context-miner'), true);
  assert.equal(isMinerAgent('codescout-companion:context-miner'), true);
  for (const t of ['context-miner-v2', 'general-purpose', '', 'my-context-miner', 'context-miner:x', 'a:b:context-miner', undefined, null]) {
    assert.equal(isMinerAgent(t), false, `${t} must not match`);
  }
});

test('minerGuide returns the guide, or the fallback when guide is unknown', () => {
  const dir = mkdtempSync(join(tmpdir(), 'miner-guide-'));
  try {
    const ok = fakeCs(dir, { 'guide context-miner': { out: '# Context miner\nbody\n' } });
    assert.equal(minerGuide(ok), '# Context miner\nbody\n');
    // An older binary has no `guide`: exit 2 and empty stdout. A refusal exits 2 with a reason on stdout.
    const old = fakeCs(dir, { 'guide context-miner': { out: '', status: 2 } });
    assert.equal(minerGuide(old), FALLBACK);
    const refused = fakeCs(dir, { 'guide context-miner': { out: 'NOT SHOWN — unknown guide topic\n', status: 2 } });
    assert.equal(minerGuide(refused), FALLBACK);
    // Exit 0 with nothing on stdout is not a guide either.
    const empty = fakeCs(dir, { 'guide context-miner': { out: '' } });
    assert.equal(minerGuide(empty), FALLBACK);
    assert.equal(minerGuide(null), FALLBACK);
    assert.equal(minerGuide(''), FALLBACK);
    assert.equal(minerGuide('/nonexistent/codescout'), FALLBACK);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('minerGuide and minerLessons give up at the timeout', () => {
  const dir = mkdtempSync(join(tmpdir(), 'miner-slow-'));
  try {
    const bin = join(dir, 'slow');
    writeFileSync(bin, '#!/usr/bin/env bash\nsleep 5\necho late\n');
    chmodSync(bin, 0o755);
    const t = Date.now();
    assert.equal(minerGuide(bin, 300), FALLBACK);
    assert.ok(minerLessons(dir, bin, TEMPLATE, false, 300).includes('No miner box yet'));
    assert.ok(Date.now() - t < 3000, 'returned too late');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('lessons are cut at the cap on a line boundary with an overflow line', () => {
  const dir = mkdtempSync(join(tmpdir(), 'miner-cap-'));
  try {
    const bin = fakeCs(dir, { 'box miner lessons': { out: lessonLines(60) } });
    const part = minerLessons(dir, bin, TEMPLATE, false);
    const lines = part.split('\n');
    const lessons = lines.filter((l) => /^L\d\d /.test(l));
    assert.equal(MINER_LESSON_CAP, 2000);
    assert.equal(lessons.length, 25);
    assert.ok(lessons.reduce((n, l) => n + bytes(l) + 1, 0) <= MINER_LESSON_CAP);
    for (const l of lessons) assert.equal(bytes(l), 79, 'no lesson line is cut');
    assert.equal(lines.at(-1), '35 more: codescout box miner lessons');
    assert.ok(part.startsWith('## Lessons\nBox command: codescout box miner\n'));
    assert.ok(!part.includes('codescout box new'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('lessons within the cap are printed whole, with no overflow line', () => {
  const dir = mkdtempSync(join(tmpdir(), 'miner-fit-'));
  try {
    const out = lessonLines(3);
    const part = minerLessons(dir, fakeCs(dir, { 'box miner lessons': { out } }), TEMPLATE, false);
    assert.equal(part, `## Lessons\nBox command: codescout box miner\n${out.trimEnd()}`);
    // A project with a box and no open lesson: the verb says so on stdout, exit 0.
    const none = 'nothing to apply: no open lessons in quality/miner\n';
    assert.ok(minerLessons(dir, fakeCs(dir, { 'box miner lessons': { out: none } }), TEMPLATE, false).endsWith(none.trimEnd()));
    // A multi-byte lesson line counts in bytes, not characters.
    const wide = ('é'.repeat(500) + '\n').repeat(3); // 1,001 bytes a line
    const cut = minerLessons(dir, fakeCs(dir, { 'box miner lessons': { out: wide } }), TEMPLATE, false);
    assert.equal(cut.split('\n').filter((l) => l.startsWith('é')).length, 1);
    assert.ok(cut.endsWith('2 more: codescout box miner lessons'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a project without the miner box gets the box new command', () => {
  const dir = mkdtempSync(join(tmpdir(), 'miner-nobox-'));
  try {
    const refusal = fakeCs(dir, { 'box miner lessons': { out: 'NOT SHOWN — no box miner\n', status: 2 } });
    for (const bin of [refusal, null, '/nonexistent/codescout']) {
      const part = minerLessons(dir, bin, TEMPLATE, false);
      assert.ok(part.startsWith('## Lessons\nBox command: codescout box miner\n'));
      assert.ok(part.includes(`codescout box new ${TEMPLATE} --title "Context miner log"`), part);
      assert.ok(part.includes('commit lines'), part);
      // The command can be refused (a missing ignore line, no git commit): say what to do then.
      assert.ok(part.includes('Filed: none (miner box not set up)'), part);
      assert.ok(!part.includes('NOT SHOWN'), 'the refusal text is not a lesson');
      assert.ok(!part.includes(' more: '));
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a linked worktree reads lessons from main and prints --project main', () => {
  const dir = mkdtempSync(join(tmpdir(), 'miner-wt-'));
  try {
    const main = join(dir, 'main');
    mkdirSync(main);
    const bin = fakeCs(dir, { [`box --project ${main} miner lessons`]: { out: lessonLines(2) } });
    const part = minerLessons(main, bin, TEMPLATE, true);
    assert.ok(part.includes(`Box command: codescout box --project ${main} miner\n`), part);
    assert.equal(part.split('\n').filter((l) => /^L\d\d /.test(l)).length, 2);
    // No box yet: the printed box new command carries --project main too.
    const none = fakeCs(dir, { [`box --project ${main} miner lessons`]: { status: 2 } });
    const noBox = minerLessons(main, none, TEMPLATE, true);
    assert.ok(noBox.includes(`codescout box new --project ${main} ${TEMPLATE} --title "Context miner log"`), noBox);
    // The same fake does not answer the call without --project.
    assert.ok(minerLessons(main, bin, TEMPLATE, false).includes('codescout box new'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---- the hook, end to end ----

// A project the hook accepts: companion config, a system prompt, and a git repo with one commit.
function project(dir) {
  const root = join(dir, 'proj');
  mkdirSync(join(root, '.claude'), { recursive: true });
  mkdirSync(join(root, '.codescout'));
  writeFileSync(join(root, '.claude', 'codescout-companion.json'), '{"server_name":"codescout"}');
  writeFileSync(join(root, '.codescout', 'system-prompt.md'), 'rules\n');
  const g = (...a) => execFileSync('git', ['-C', root, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { stdio: 'ignore' });
  g('init', '-q');
  g('add', '.');
  g('commit', '-q', '-m', 'init');
  return { root, g };
}

function runHook(dir, input, { pathDirs = [join(dir, 'bin')] } = {}) {
  mkdirSync(join(dir, 'empty-profile'), { recursive: true });
  const r = spawnSync(process.execPath, [hook], {
    env: { PATH: [...pathDirs, process.env.PATH].join(delimiter), HOME: dir, CLAUDE_CONFIG_DIR: join(dir, 'empty-profile') },
    input: JSON.stringify(input),
    encoding: 'utf8',
  });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout).hookSpecificOutput.additionalContext;
}

test('the miner payload replaces the generic routing and stays under 10,000 characters', () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'miner-hook-')));
  try {
    const { root } = project(dir);
    // The worst case: a guide of 4,000 bytes, lessons at the cap, and the scratch line (open entries).
    fakeCs(dir, {
      'guide context-miner': { out: guideOf(4000) },
      'box miner lessons': { out: lessonLines(60) },
      [`box --project ${root} scratch list --json`]: { out: '{"shown":true,"entries":[{"key":"a"}]}' },
    });
    const ctx = runHook(dir, { cwd: root, agent_type: 'context-miner', session_id: 's1' });
    for (const part of ['STEP 0', 'STEP 1', 'STEP 2', 'STEP 3 — your job:', '# Context miner', '## Lessons', 'Box command: codescout box miner', '.codescout/system-prompt.md']) {
      assert.ok(ctx.includes(part), `missing ${part}`);
    }
    for (const gone of ['pick the tool by what you do', 'Verify at the bytes', 'box find', 'STEP 4', FALLBACK]) {
      assert.ok(!ctx.includes(gone), `must not hold ${gone}`);
    }
    assert.ok(ctx.indexOf('STEP 2') < ctx.indexOf('STEP 3 — your job:'));
    assert.ok(ctx.indexOf('STEP 3 — your job:') < ctx.indexOf('## Lessons'));
    assert.ok(ctx.endsWith('35 more: codescout box miner lessons'));
    assert.ok(ctx.length < 10000, `payload is ${ctx.length} chars`);
    console.log(`# worst-case miner payload: ${ctx.length} chars`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('an older binary without guide: the payload tells the miner to call get_guide', () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'miner-hook-old-')));
  try {
    const { root } = project(dir);
    fakeCs(dir, { 'guide context-miner': { status: 2 }, 'box miner lessons': { status: 2 } });
    const ctx = runHook(dir, { cwd: root, agent_type: 'codescout-companion:context-miner' });
    assert.ok(ctx.includes(FALLBACK));
    assert.ok(ctx.includes('STEP 3 — your job:'));
    assert.ok(ctx.includes(`codescout box new ${TEMPLATE} --title "Context miner log"`));
    assert.ok(ctx.includes('Filed: none (miner box not set up)'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('no codescout binary at all: the miner payload is still valid', () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'miner-hook-nobin-')));
  try {
    const { root } = project(dir);
    const noBinary = (process.env.PATH || '').split(delimiter).filter((d) => d && spawnSync('test', ['-x', join(d, 'codescout')]).status !== 0);
    const r = spawnSync(process.execPath, [hook], {
      env: { PATH: noBinary.join(delimiter), HOME: dir, CLAUDE_CONFIG_DIR: join(dir, 'empty-profile') },
      input: JSON.stringify({ cwd: root, agent_type: 'context-miner' }),
      encoding: 'utf8',
    });
    assert.equal(r.status, 0, r.stderr);
    const ctx = JSON.parse(r.stdout).hookSpecificOutput.additionalContext;
    assert.ok(ctx.includes(FALLBACK));
    assert.ok(ctx.includes('## Lessons'));
    assert.ok(ctx.includes('codescout box new'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a linked worktree: lessons come from main and every box command carries --project main', () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'miner-hook-wt-')));
  try {
    const { root: main, g } = project(dir);
    const wt = join(dir, 'wt');
    g('worktree', 'add', '-q', '-b', 'side', wt);
    fakeCs(dir, {
      'guide context-miner': { out: guideOf(4000) },
      [`box --project ${main} miner lessons`]: { out: lessonLines(60) },
    });
    const ctx = runHook(dir, { cwd: wt, agent_type: 'context-miner' });
    assert.ok(ctx.includes(`Box command: codescout box --project ${main} miner\n`), ctx);
    assert.equal(ctx.split('\n').filter((l) => /^L\d\d /.test(l)).length, 25);
    assert.ok(ctx.endsWith(`35 more: codescout box --project ${main} miner lessons`));
    assert.ok(ctx.includes('STEP 3 — your job:') && !ctx.includes('pick the tool by what you do'));
    assert.ok(ctx.length < 10000, `payload is ${ctx.length} chars`);
    // The worktree pin text of STEP 2 stays, and the system prompt is read from the worktree.
    assert.ok(ctx.includes(`workspace="${wt}"`));
    // A worktree and no miner box: the printed box new command carries --project main.
    fakeCs(dir, { 'guide context-miner': { out: guideOf(4000) } });
    const noBox = runHook(dir, { cwd: wt, agent_type: 'context-miner' });
    assert.ok(noBox.includes(`codescout box new --project ${main} ${TEMPLATE} --title "Context miner log"`), noBox);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a general-purpose subagent payload is unchanged by the miner branch', () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'miner-hook-gp-')));
  try {
    const { root } = project(dir);
    fakeCs(dir, { 'guide context-miner': { out: guideOf(4000) } });
    for (const type of ['general-purpose', 'context-miner-v2']) {
      const ctx = runHook(dir, { cwd: root, agent_type: type });
      assert.ok(ctx.includes('pick the tool by what you do') && ctx.includes('Verify at the bytes'), type);
      assert.ok(!ctx.includes('## Lessons') && !ctx.includes('your job'), type);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
