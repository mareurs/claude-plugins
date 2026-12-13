import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pluginRoot = fileURLToPath(new URL('..', import.meta.url));
const agentPath = join(pluginRoot, 'agents', 'context-miner.md');

// Frontmatter as a flat map; `tools` is a YAML block list and comes back as an array.
function parse(path) {
  const text = readFileSync(path, 'utf8');
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  assert.ok(match, `${path} has no frontmatter`);
  const fm = {};
  let key = null;
  for (const line of match[1].split('\n')) {
    let m;
    if ((m = /^([a-zA-Z_]+):\s*(.*)$/.exec(line))) {
      key = m[1];
      fm[key] = m[2] === '' ? [] : m[2];
    } else if ((m = /^\s+-\s+(.*)$/.exec(line)) && Array.isArray(fm[key])) {
      fm[key].push(m[1].trim());
    }
  }
  return { fm, body: match[2] };
}

test('context-miner agent: name and model', () => {
  const { fm } = parse(agentPath);
  assert.equal(fm.name, 'context-miner');
  assert.equal(fm.model, 'haiku');
  assert.ok(fm.description.length > 0);
});

test('context-miner agent: read-only tools, no edit tool', () => {
  const { fm } = parse(agentPath);
  const codescout = ['symbols', 'references', 'read_file', 'grep', 'search_by_description',
    'run_command', 'memory', 'workspace', 'get_guide'].map((t) => `mcp__codescout__${t}`);
  assert.deepEqual([...fm.tools].sort(), ['ToolSearch', ...codescout].sort());
  assert.ok(!fm.tools.some((t) => /edit|create_file|Write|Edit/.test(t)));
});

test('context-miner agent: body points at the guide and stays tiny', () => {
  const { body } = parse(agentPath);
  assert.ok(body.includes('get_guide("context-miner")'));
  assert.ok(Buffer.byteLength(body.trim(), 'utf8') <= 600, 'body over 600 bytes');
});
