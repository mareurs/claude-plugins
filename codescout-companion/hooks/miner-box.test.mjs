import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveCodescoutBinary } from './lib.mjs';

const pluginRoot = fileURLToPath(new URL('..', import.meta.url));
const minerBox = join(pluginRoot, 'box-templates', 'miner-box');
const reconBox = join(pluginRoot, 'skills', 'reconnaissance', 'recon-box');

// The frontmatter of a template readme as a flat map. Lists stay raw lines, nested maps are
// read one level deep; that is all the miner readme uses.
function frontmatter(path) {
  const text = readFileSync(path, 'utf8');
  const match = /^---\n([\s\S]*?)\n---\n/.exec(text);
  assert.ok(match, `${path} has no frontmatter`);
  const out = {};
  let key = null;
  for (const line of match[1].split('\n')) {
    let m;
    if ((m = /^([a-z_]+):\s*(.*)$/.exec(line))) {
      key = m[1];
      out[key] = m[2] === '' ? [] : m[2];
    } else if ((m = /^- (.+)$/.exec(line))) {
      out[key].push(m[1]);
    } else if ((m = /^\s+([a-z_]+):\s*(.+)$/.exec(line))) {
      if (Array.isArray(out[key])) out[key] = {};
      out[key][m[1]] = m[2];
    }
  }
  return out;
}

test('the miner scripts are byte copies of the recon scripts', () => {
  for (const name of ['lessons.py', 'check.py']) {
    const miner = readFileSync(join(minerBox, 'scripts', name));
    const recon = readFileSync(join(reconBox, 'scripts', name));
    assert.ok(miner.equals(recon), `${name} differs between miner-box and recon-box`);
  }
});

test('the miner box readme declares the miner collection', () => {
  const fm = frontmatter(join(minerBox, 'readme.md'));
  assert.equal(fm.box, 'codescout');
  assert.equal(fm.collection, 'miner');
  assert.equal(fm.lifetime, 'stream');
  assert.equal(fm.commit, 'new-entries');
  assert.deepEqual(fm.entry_kinds, ['friction', 'win', 'lesson']);
  assert.deepEqual(fm.statuses, { open: 'open', done: 'terminal', promoted: 'terminal', dropped: 'terminal' });
});

// Two authors file in this box: the miner (its routes) and the main agent that gets the brief. The readme is
// printed once per session by every open of the box, so its body stays under the budget of codescout
// (README_BODY_BUDGET, 3000 bytes) and it carries the template of the caller's friction (2026-12-14).
test('the miner box readme is version 2, within the readme budget, and has the main-agent friction template', () => {
  const path = join(minerBox, 'readme.md');
  const fm = frontmatter(path);
  assert.equal(fm.version, '2');
  const body = readFileSync(path, 'utf8').replace(/^---\n[\s\S]*?\n---\n/, '');
  assert.ok(Buffer.byteLength(body, 'utf8') <= 3000, `readme body is ${Buffer.byteLength(body, 'utf8')} bytes, over 3000`);
  for (const line of ['Main-agent friction:', '**Asked:**', '**Got:**', '**Truth:**']) {
    assert.ok(body.includes(line), `the readme lacks ${line}`);
  }
});

const binary = resolveCodescoutBinary(pluginRoot);

// The environment of every codescout child. codescout writes a Python venv under XDG_STATE_HOME, a
// stamp under XDG_CACHE_HOME and, when a session id is set, the guide ledger of that session. Pointing
// both XDG dirs into the temp dir and dropping the session ids keeps the run off the user's real state
// and off the ledger of the Claude or Codex session that runs this test (docs/conventions/test-env-isolation.md:
// resolve the environment once, at the edge, and pass it in).
function isolatedEnv(tmp) {
  const env = { ...process.env, XDG_STATE_HOME: join(tmp, 'state'), XDG_CACHE_HOME: join(tmp, 'cache') };
  for (const name of ['CLAUDE_CODE_SESSION_ID', 'CODEX_SESSION_ID', 'CODEX_THREAD_ID']) delete env[name];
  return env;
}

test('box new makes a box whose lessons and check verbs answer', { skip: binary ? false : 'no codescout binary resolves' }, () => {
  const tmp = mkdtempSync(join(tmpdir(), 'miner-box-'));
  try {
    const env = isolatedEnv(tmp);
    const git = (...args) => spawnSync('git', args, { cwd: tmp, encoding: 'utf8', env });
    const cs = (args, input) => {
      const r = spawnSync(binary, args, { encoding: 'utf8', env, input });
      return { status: r.status, out: `${r.stdout}${r.stderr}`, stdout: r.stdout };
    };
    assert.equal(git('init', '-q').status, 0);
    git('config', 'user.email', 'test@example.invalid');
    git('config', 'user.name', 'test');
    // codescout refuses doc writes in a checkout that has not committed the derived-index ignore line.
    writeFileSync(join(tmp, '.gitignore'), '/.codescout/derived.db*\n');
    git('add', '.gitignore');
    assert.equal(git('commit', '-q', '-m', 'init').status, 0);

    const created = cs(['box', 'new', '--project', tmp, minerBox, '--title', 'Context miner log']);
    assert.equal(created.status, 0, `box new failed: ${created.out}`);

    const empty = cs(['box', '--project', tmp, 'miner', 'lessons']);
    assert.equal(empty.status, 0, `lessons failed: ${empty.out}`);
    assert.match(empty.stdout, /^nothing to apply: no open lessons/);

    // File a friction, then a lesson that cites it, with the CLI shape of the guide's Learn section.
    const friction = cs(
      ['box', '--project', tmp, 'miner', 'add', '--kind', 'friction', '--title', 'search: looked in the wrong box', '--text', 'body', '-'],
      '**Searched:** box find, then memory\n**Found in:** docs/a.md:1\n**Worth keeping:** start with memory\n',
    );
    assert.equal(friction.status, 0, `add friction failed: ${friction.out}`);
    const key = /\b(\d{4}-\d{2}-\d{2}-[a-z0-9-]+)\b/.exec(friction.out)?.[1];
    assert.ok(key, `no entry key in the add answer: ${friction.out}`);

    const lesson = cs(
      ['box', '--project', tmp, 'miner', 'add', '--kind', 'lesson', '--title', 't: r', '--text', 'body', '-'],
      `**Rule:** Start with memory before box find.\n**Applies when:** a question names a decision\n**Because:** [[${key}]]\n`,
    );
    assert.equal(lesson.status, 0, `add lesson failed: ${lesson.out}`);

    const lessons = cs(['box', '--project', tmp, 'miner', 'lessons']);
    assert.equal(lessons.status, 0, `lessons failed: ${lessons.out}`);
    assert.match(lessons.stdout, /Start with memory before box find\./);

    const check = cs(['box', '--project', tmp, 'miner', 'check']);
    assert.equal(check.status, 0, `check failed: ${check.out}`);
    assert.match(check.stdout, /no findings\./);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
