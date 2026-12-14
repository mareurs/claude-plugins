import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PIN, blockReadsOffOf, nativeToolsOnOf, sessionSelect } from './pin.mjs';

test('PIN keeps memory and leaves tree behind ToolSearch (A/B 2026-12-06)', () => {
  assert.ok(PIN.includes('memory'));
  assert.ok(!PIN.includes('tree'));
});

test('blockReadsOffOf: only false or "false" in the deciding file turns the guard off', () => {
  assert.equal(blockReadsOffOf(null), false);
  assert.equal(blockReadsOffOf('{"block_reads": false}'), true);
  assert.equal(blockReadsOffOf('{"block_reads": "false"}'), true);
  assert.equal(blockReadsOffOf('{"block_reads": true}'), false);
  assert.equal(blockReadsOffOf('{}'), false);
  assert.equal(blockReadsOffOf('not json'), false);
});

test('nativeToolsOnOf: only true or "true" in the deciding file turns native tools on', () => {
  assert.equal(nativeToolsOnOf(null), false);
  assert.equal(nativeToolsOnOf('{"native_tools": true}'), true);
  assert.equal(nativeToolsOnOf('{"native_tools": "true"}'), true);
  assert.equal(nativeToolsOnOf('{"native_tools": false}'), false);
  assert.equal(nativeToolsOnOf('{"native_tools": "false"}'), false);
  assert.equal(nativeToolsOnOf('{"native_tools": null}'), false);
  assert.equal(nativeToolsOnOf('{"native_tools": 1}'), false);
  assert.equal(nativeToolsOnOf('{}'), false);
  assert.equal(nativeToolsOnOf('not json'), false);
});

test('sessionSelect: a pinned tool is not offered to ToolSearch', () => {
  assert.equal(sessionSelect(true), 'mcp__codescout__references,mcp__codescout__workspace');
});

test('sessionSelect: without the pin every tool of the line is offered', () => {
  assert.equal(sessionSelect(false), 'mcp__codescout__symbols,mcp__codescout__references,mcp__codescout__workspace');
});
