// codescoutJson marks the call as the hook's own, so codescout's usage row names its caller.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { codescoutJson } from './lib.mjs';

function fakeBinary() {
  const dir = mkdtempSync(join(tmpdir(), 'cs-json-'));
  const bin = join(dir, 'codescout');
  writeFileSync(bin, '#!/bin/sh\nprintf \'{"caller":"%s","other":"%s"}\' "$CODESCOUT_CALLER" "$OTHER"\n');
  chmodSync(bin, 0o755);
  return bin;
}

test('the child sees CODESCOUT_CALLER=hook, with the inherited environment', () => {
  process.env.OTHER = 'kept';
  const answer = codescoutJson(fakeBinary(), ['box', '--json']);
  assert.deepEqual(answer, { caller: 'hook', other: 'kept' });
});

test('a given environment is kept and gains the caller', () => {
  const answer = codescoutJson(fakeBinary(), ['box', '--json'], 3000, { PATH: process.env.PATH, OTHER: 'given' });
  assert.deepEqual(answer, { caller: 'hook', other: 'given' });
});
