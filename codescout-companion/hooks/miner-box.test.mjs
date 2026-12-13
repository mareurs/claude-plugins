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

const binary = resolveCodescoutBinary(pluginRoot);
test('box new makes a box whose lessons verb answers', { skip: binary ? false : 'no codescout binary resolves' }, () => {
  const tmp = mkdtempSync(join(tmpdir(), 'miner-box-'));
  try {
    const git = (...args) => spawnSync('git', args, { cwd: tmp, encoding: 'utf8' });
    assert.equal(git('init', '-q').status, 0);
    git('config', 'user.email', 'test@example.invalid');
    git('config', 'user.name', 'test');
    // codescout refuses doc writes in a checkout that has not committed the derived-index ignore line.
    writeFileSync(join(tmp, '.gitignore'), '/.codescout/derived.db*\n');
    git('add', '.gitignore');
    assert.equal(git('commit', '-q', '-m', 'init').status, 0);
    const created = spawnSync(binary, ['box', 'new', '--project', tmp, minerBox, '--title', 'Context miner log'], { encoding: 'utf8' });
    assert.equal(created.status, 0, `box new failed: ${created.stdout}${created.stderr}`);
    const lessons = spawnSync(binary, ['box', '--project', tmp, 'miner', 'lessons'], { encoding: 'utf8' });
    assert.equal(lessons.status, 0, `lessons failed: ${lessons.stdout}${lessons.stderr}`);
    assert.match(lessons.stdout, /^nothing to apply: no open lessons/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
