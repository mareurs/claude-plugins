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

// The regex reader above takes the value as written, so it cannot see invalid YAML: a description holding `: `
// or `"` outside quotes. The line must be one double-quoted scalar, and hold no unescaped quote inside.
test('context-miner agent: the description is one double-quoted YAML scalar that routes by need', () => {
  const { fm } = parse(agentPath);
  assert.ok(fm.description.startsWith('"') && fm.description.endsWith('"'), 'the description line must start and end with "');
  const inner = fm.description.slice(1, -1);
  assert.ok(!/(^|[^\\])"/.test(inner), 'an unescaped " inside the quoted description');
  assert.ok(inner.includes('Send the question, the depth (fast or deep)'));
  assert.ok(inner.includes('Use it when you need what this project already recorded (memories, boxes, filed bugs, decisions) about one question.'));
  assert.ok(!inner.includes('before you plan or edit'));
});

// The caller reads the description, so the two lines it must put in the dispatch prompt live there: the size
// sentence that the evals (runs 3 and 4, 2026-12-14) showed holds a Haiku miner under the limit. The reconnaissance
// load is not sent: run 6 (2026-12-14, N=36 per arm) showed no gain in answers and fewer right Known lines, for 40% more tokens.
test('context-miner agent: the description tells the caller to send the size line and no reconnaissance load', () => {
  const { fm } = parse(agentPath);
  assert.ok(fm.description.includes('Hard limit: 2,000 bytes in all; at most 4 Evidence lines; every field except Evidence is one line of 200 characters or fewer.'));
  assert.ok(!fm.description.includes('reconnaissance'));
});

test('context-miner agent: the description tells the caller to file one friction when a brief cost a turn', () => {
  const { fm } = parse(agentPath);
  assert.ok(fm.description.includes('file one friction: codescout box miner add --kind friction'));
  assert.ok(!/(^|[^\\])"/.test(fm.description.slice(1, -1)), 'an unescaped " inside the quoted description');
});

test('context-miner agent: read-only tools, no edit tool', () => {
  const { fm } = parse(agentPath);
  const codescout = ['symbols', 'references', 'read_file', 'grep', 'search_by_description',
    'run_command', 'memory', 'workspace', 'get_guide'].map((t) => `mcp__codescout__${t}`);
  assert.deepEqual([...fm.tools].sort(), ['Skill', 'ToolSearch', ...codescout].sort());
  assert.ok(!fm.tools.some((t) => /edit|create_file|Write|Edit/.test(t)));
});

test('context-miner agent: body points at the guide and stays tiny', () => {
  const { body } = parse(agentPath);
  assert.ok(body.includes('get_guide("context-miner")'));
  assert.ok(Buffer.byteLength(body.trim(), 'utf8') <= 600, 'body over 600 bytes');
});
