import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, delimiter, join } from 'node:path';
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
// The guide in the shape of the real one: it names `codescout box find`, which the generic routing names too, so a
// test can tell the guide's own text from a leak of the generic STEP 3 and STEP 4.
const realShapeGuide = (size) => '# Context miner\nFind a filed item: codescout box find "<words>".\n' + 'Search memory first, then boxes, then code.\n'.repeat(200).slice(0, size - 65);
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
    assert.ok(minerLessons(dir, bin, TEMPLATE, false, 300).includes('There is no miner box'));
    assert.ok(Date.now() - t < 3000, 'returned too late');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('lessons are cut at the cap on a line boundary, keeping the newest, with an overflow line', () => {
  const dir = mkdtempSync(join(tmpdir(), 'miner-cap-'));
  try {
    // lessons.py prints ascending key order: the newest lesson is the LAST line.
    const bin = fakeCs(dir, { 'box miner lessons': { out: lessonLines(60) } });
    const part = minerLessons(dir, bin, TEMPLATE, false);
    const lines = part.split('\n');
    const lessons = lines.filter((l) => /^L\d\d /.test(l));
    assert.equal(MINER_LESSON_CAP, 2000);
    assert.equal(lessons.length, 25);
    assert.ok(lessons.reduce((n, l) => n + bytes(l) + 1, 0) <= MINER_LESSON_CAP);
    for (const l of lessons) assert.equal(bytes(l), 79, 'no lesson line is cut');
    // The tail is kept: L35..L59, newest present, oldest absent.
    assert.deepEqual(lessons.map((l) => l.slice(0, 3)), Array.from({ length: 25 }, (_, i) => `L${35 + i}`));
    assert.ok(part.includes('L59 ') && !part.includes('L00 ') && !part.includes('L34 '));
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
    const wide = [0, 1, 2].map((i) => `${'é'.repeat(500)}${i}\n`).join(''); // 1,002 bytes a line
    const cut = minerLessons(dir, fakeCs(dir, { 'box miner lessons': { out: wide } }), TEMPLATE, false);
    const kept = cut.split('\n').filter((l) => l.startsWith('é'));
    assert.equal(kept.length, 1);
    assert.ok(kept[0].endsWith('2'), 'the newest (last) line is the one kept');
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
      // The miner files nothing and does not make the box: the parent can, with the exact command.
      assert.ok(part.includes('There is no miner box in this project. File nothing.'), part);
      assert.ok(
        part.includes(`Filed: none (no miner box; the parent can make it with: codescout box new ${TEMPLATE} --title "Context miner log")`),
        part,
      );
      assert.ok(!part.includes('commit lines') && !part.includes('Before your first entry') && !part.includes('run: codescout box new'), part);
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
    assert.ok(noBox.includes(`Filed: none (no miner box; the parent can make it with: codescout box --project ${main} new ${TEMPLATE} --title "Context miner log")`), noBox);
    // The same fake does not answer the call without --project.
    assert.ok(minerLessons(main, bin, TEMPLATE, false).includes('There is no miner box'));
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
  const profile = join(dir, 'claude-profile');
  const sessions = join(profile, 'sessions');
  // Exercise Claude tool loading even when Codex launches the outer suite.
  mkdirSync(sessions, { recursive: true });
  writeFileSync(join(sessions, `${process.pid}.json`), JSON.stringify({ pid: process.pid }));
  const r = spawnSync(process.execPath, [hook], {
    env: { PATH: [...pathDirs, process.env.PATH].join(delimiter), HOME: dir, CLAUDE_CONFIG_DIR: profile },
    input: JSON.stringify(input),
    encoding: 'utf8',
  });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout).hookSpecificOutput.additionalContext;
}

const GENERIC_ROUTING = ['pick the tool by what you do', 'STEP 4 — read what the project already wrote', 'Verify at the bytes', 'Know the project:', 'Do not re-report a filed bug'];

test('the miner payload replaces the generic routing and stays under 10,000 characters', () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'miner-hook-')));
  try {
    const { root } = project(dir);
    // The worst case: a guide of 4,000 bytes, lessons at the cap, and a parent scratch box with open entries.
    fakeCs(dir, {
      'guide context-miner': { out: realShapeGuide(4000) },
      'box miner lessons': { out: lessonLines(60) },
      [`box --project ${root} scratch list --json`]: { out: '{"shown":true,"entries":[{"key":"a","kind":"todo","status":"open"}]}' },
    });
    const ctx = runHook(dir, { cwd: root, agent_type: 'context-miner', session_id: 's1' });
    for (const part of ['STEP 1', 'STEP 2', 'STEP 3 — your job:', '# Context miner', 'codescout box find "<words>"', '## Lessons', 'Box command: codescout box miner', '.codescout/system-prompt.md']) {
      assert.ok(ctx.includes(part), `missing ${part}`);
    }
    // The generic routing must not leak in: the real guide names `box find`, so assert the generic strings themselves.
    for (const gone of [...GENERIC_ROUTING, FALLBACK]) assert.ok(!ctx.includes(gone), `must not hold ${gone}`);
    assert.ok(ctx.indexOf('STEP 2') < ctx.indexOf('STEP 3 — your job:'));
    assert.ok(ctx.indexOf('STEP 3 — your job:') < ctx.indexOf('## Lessons'));
    assert.ok(ctx.endsWith('35 more: codescout box miner lessons'));
    assert.ok(ctx.length < 10000, `payload is ${ctx.length} chars`);
    console.log(`# worst-case miner payload: ${ctx.length} chars`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// The miner reads and cites; it writes nothing and has no way out of the project. STEP 2 has four variants (a
// pinned or an activating worktree, an activating or a followed main checkout), and STEP 1 two (Claude, Codex): each is checked.
test('the miner payload has no write scope, no scratch line and no way out of the project; the generic payload keeps them', () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'miner-hook-scope-')));
  try {
    const { root, g } = project(dir);
    const wt = join(dir, 'wt');
    g('worktree', 'add', '-q', '-b', 'side', wt);
    fakeCs(dir, {
      'guide context-miner': { out: realShapeGuide(4000) },
      [`box --project ${root} scratch list --json`]: { out: '{"shown":true,"entries":[{"key":"a","kind":"todo","status":"open"}]}' },
      [`box --project ${wt} scratch list --json`]: { out: '{"shown":true,"entries":[{"key":"a","kind":"todo","status":"open"}]}' },
    });
    for (const isolated of [false, true]) {
      if (isolated) mkdirSync(join(dir, '.local', 'state', 'codescout', 'agent_calls'), { recursive: true });
      for (const cwd of [root, wt]) {
        const where = `${isolated ? 'isolated' : 'shared'} ${cwd === wt ? 'worktree' : 'main'}`;
        const miner = runHook(dir, { cwd, agent_type: 'context-miner', session_id: 's1' });
        // the paths of the temporary folder and of the checkout can hold any word
        const text = miner.replaceAll(dir, '').replaceAll(dirname(dirname(hook)), '');
        for (const gone of ['Exception: if your task names a different project root', 'edit_code', 'edit_file', 'create_file', 'scratch', 'STEP 0', 'Add mcp__codescout__', "call doc '<json>'", 'your brief names']) {
          assert.ok(!text.includes(gone), `${where}: miner payload must not hold ${gone}`);
        }
        assert.ok(miner.includes('ToolSearch call: select:mcp__codescout__symbols,'), where);
        assert.ok(miner.includes('Do this even when the prompt you were sent names only Read and Write.'), where);
        assert.ok(miner.includes('STEP 2 — enter the project.'), where);
        const generic = runHook(dir, { cwd, agent_type: 'general-purpose', session_id: 's1' });
        // An identified subagent in the main checkout gets its parent's project from the server. In a worktree,
        // or when the server cannot tell the callers apart, the payload names the project.
        const atHome = isolated && cwd === root;
        for (const payload of [miner, generic]) {
          assert.equal(payload.includes('PROJECT BOOTSTRAP'), !atHome, where);
          assert.equal(payload.includes("on your parent's project"), atHome, where);
        }
        assert.equal(miner.includes('workspace('), !atHome, where);
        for (const kept of ['Exception: if your task names a different project root', 'edit_code', 'STEP 0 —', 'Add mcp__codescout__edit_code', "call doc '<json>'", 'Do this even when your brief names only Read and Write.']) {
          assert.ok(generic.includes(kept), `${where}: generic payload must hold ${kept}`);
        }
      }
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('both miner and generic subagent name bugs with run_command("codescout call doc ..."), never retired doc()', () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'miner-hook-bugs-')));
  try {
    const { root } = project(dir);
    fakeCs(dir, { 'guide context-miner': { out: realShapeGuide(4000) } }); // no bugs box
    const miner = runHook(dir, { cwd: root, agent_type: 'context-miner' });
    assert.ok(miner.includes('Known bugs (cite under Known:): run_command("codescout call doc '), miner);
    assert.ok(!miner.includes('doc(action=') && !miner.includes('Filed bugs:'), miner);
    const generic = runHook(dir, { cwd: root, agent_type: 'general-purpose' });
    assert.ok(generic.includes('run_command("codescout call doc '), generic);
    assert.ok(!generic.includes('doc(action='), generic);
    fakeCs(dir, { 'guide context-miner': { out: realShapeGuide(4000) }, [`box --project ${root} bugs --json`]: { out: '{"shown":true}' } });
    const withBox = runHook(dir, { cwd: root, agent_type: 'context-miner' });
    assert.ok(withBox.includes('Known bugs (cite under Known:): run_command(command="codescout box bugs list")'), withBox);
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
    assert.ok(ctx.includes(`Filed: none (no miner box; the parent can make it with: codescout box new ${TEMPLATE} --title "Context miner log")`));
    assert.ok(!ctx.includes('Before your first entry'));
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
    assert.ok(ctx.includes('There is no miner box in this project. File nothing.'));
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
      'guide context-miner': { out: realShapeGuide(4000) },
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
    // A worktree and no miner box: the Filed line carries --project main.
    fakeCs(dir, { 'guide context-miner': { out: realShapeGuide(4000) } });
    const noBox = runHook(dir, { cwd: wt, agent_type: 'context-miner' });
    assert.ok(noBox.includes(`codescout box --project ${main} new ${TEMPLATE} --title "Context miner log")`), noBox);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a general-purpose subagent payload is unchanged by the miner branch', () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'miner-hook-gp-')));
  try {
    const { root } = project(dir);
    fakeCs(dir, { 'guide context-miner': { out: realShapeGuide(4000) } });
    for (const type of ['general-purpose', 'context-miner-v2']) {
      const ctx = runHook(dir, { cwd: root, agent_type: type });
      for (const kept of GENERIC_ROUTING) assert.ok(ctx.includes(kept), `${type}: ${kept}`);
      assert.ok(!ctx.includes('## Lessons') && !ctx.includes('your job'), type);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// The miner module is loaded by a dynamic import inside the miner branch: a missing or broken file must leave the
// generic payload, exactly the one a general-purpose subagent gets, and exit 0.
test('a missing or broken miner-guidance.mjs falls back to the generic payload', () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'miner-hook-import-')));
  try {
    const { root } = project(dir);
    fakeCs(dir, { 'guide context-miner': { out: realShapeGuide(4000) } });
    const pkg = join(dir, 'pkg');
    cpSync(fileURLToPath(new URL('..', import.meta.url)), pkg, {
      recursive: true,
      filter: (src) => !/[\\/](node_modules|\.git)([\\/]|$)/.test(src) && !src.endsWith('miner-guidance.mjs') && !src.endsWith('.test.mjs'),
    });
    const copy = join(pkg, 'hooks', 'subagent-guidance.mjs');
    const payload = (type) => {
      const r = spawnSync(process.execPath, [copy], {
        env: { PATH: [join(dir, 'bin'), process.env.PATH].join(delimiter), HOME: dir, CLAUDE_CONFIG_DIR: join(dir, 'empty-profile') },
        input: JSON.stringify({ cwd: root, agent_type: type }),
        encoding: 'utf8',
      });
      assert.equal(r.status, 0, r.stderr);
      return JSON.parse(r.stdout).hookSpecificOutput.additionalContext;
    };
    mkdirSync(join(dir, 'empty-profile'), { recursive: true });
    const generic = payload('general-purpose');
    assert.ok(generic.includes('pick the tool by what you do'));
    assert.equal(payload('context-miner'), generic, 'missing module');
    writeFileSync(join(pkg, 'hooks', 'miner-guidance.mjs'), 'export const x = ;\n');
    assert.equal(payload('context-miner'), generic, 'broken module');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
