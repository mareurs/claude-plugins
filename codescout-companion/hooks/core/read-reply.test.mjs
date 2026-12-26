// node --test codescout-companion/hooks/core/read-reply.test.mjs
// The replies are recorded (scripts/record-hook-payloads.py). lines.txt is one, two, an empty line, four, five; nN.txt counts to N.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileOfReply } from './read-reply.mjs';

const said = JSON.parse(readFileSync(new URL('../../../tests/fixtures/claude-code-payloads/mod-host.json', import.meta.url), 'utf8'))['mcp.call'];
const reply = (name) => said[`read_file${name}`].content[0].text;
const count = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i).join('\n');

test('a whole file, and an empty one', () => {
  assert.deepEqual(fileOfReply(reply(''), 'lines.txt', 1), { content: 'one\ntwo\n\nfour\nfive\n', numLines: 6, totalLines: 6, notes: [] });
  assert.deepEqual(fileOfReply(reply('_empty'), 'empty.txt', 1), { content: '', numLines: 1, totalLines: 1, notes: [] });
});

test('the head of a longer file begins with line 1; that it is cut is a note', () => {
  const { notes, ...file } = fileOfReply(reply('_head'), 'n300.txt', 1);
  assert.deepEqual(file, { content: count(1, 200), numLines: 200, totalLines: 300 });
  assert.equal(notes.length, 1);
  assert.match(notes[0], /^… showing 200 of 300 — /);
});

test('an outline says first that it is not the file', () => {
  const file = fileOfReply(reply('_outline'), 'n3000.txt', 1);
  assert.match(file.content, /^ {2}… showing 0 of 3000 — Outline only/);
  assert.equal(file.totalLines, 3000);
  assert.deepEqual(file.notes, []);
});

test('a range that was cut: the lines, the length of the file, and the way to the rest as a note', () => {
  const { content, numLines, totalLines, notes } = fileOfReply(reply('_cut'), 'n3000.txt', 11);
  assert.equal(content, count(11, 10 + numLines));
  assert.ok(numLines > 200 && numLines < 2500);
  assert.equal(totalLines, 3000);
  assert.match(notes[0], new RegExp(`\\[${numLines} of 3000 lines shown\\]\\n {2}Next: read_file\\("n3000.txt", start_line=${11 + numLines}, `));
});

test('a line that was cut inside is one line, and what codescout says of it is a note', () => {
  for (const [name, more] of [['_wide', false], ['_wide_more', true]]) {
    const { content, notes, ...n } = fileOfReply(reply(name), 'wide.txt', 2);
    assert.match(content, /^y+…?$/);
    assert.deepEqual(n, { numLines: 1, totalLines: 4 }, name);
    assert.match(notes[0], /^…\[truncated: this line is wider/);
    assert.equal(notes[0].includes('Next: read_file('), more);
  }
});

test('an outline with the name of its format', () => {
  const file = fileOfReply(reply('_json_outline'), 'big.json', 1);
  assert.match(file.content, /^ {2}… showing 0 of 3002 /);
  assert.equal(file.totalLines, 3002);
});

test('a range: the last line that is known', () => {
  assert.deepEqual(fileOfReply(reply('_range'), 'lines.txt', 2), { content: 'two\n', numLines: 2, totalLines: 3, notes: [] });
});

test('a refusal is no file', () => {
  assert.equal(fileOfReply(reply('_past'), 'n300.txt', 900), null);
  assert.equal(fileOfReply(reply('_md_past'), 'doc.md', 90), null);
});

test('markdown has no line of codescout in front: its own text stays', () => {
  assert.equal(fileOfReply(reply('_md_range'), 'doc.md', 3).content, '{"ok": false, "error": "no such user"}');
  for (const own of ['3 lines\n\nthe poem\n', '0 lines', 'see "ok": false\n']) assert.equal(fileOfReply(own, 'a.MD', 1).content, own);
});

test('a file that ends with lines like the footer keeps them', () => {
  const own = 'text\n  [2 of 9 lines shown]\n  Next: read_file("a", start_line=3, end_line=9)';
  for (const raw of [`3 lines\n\n${own}`, own]) {
    const file = fileOfReply(raw, raw === own ? 'a.md' : 'a.txt', 1);
    assert.deepEqual(file, { content: own, numLines: 3, totalLines: 3, notes: [] });
  }
});

test('a cut range of markdown has the length of the file in its footer alone', () => {
  const foot = reply('_cut').match(/\n\n {2}Buffer: [^]*$/)[0].replace(/\[\d+ of/, '[2 of');
  assert.equal(fileOfReply(`# T\ntext${foot}`, 'a.md', 1).totalLines, 3000);
});

test('a file that quotes the mark of a cut line, with more text after it, is whole', () => {
  const own = 'a\n…[truncated: this line is wider than the inline budget]\n\n  b\nc\n';
  assert.equal(fileOfReply(`5 lines\n\n${own}`, 'a.txt', 1).content, own);
});

test('an example of a refusal in markdown is text', () => {
  const own = '{\n  "ok": false,\n  "error": "not_found"\n}';
  assert.equal(fileOfReply(own, 'api.md', 4).content, own);
  assert.equal(fileOfReply(own, 'api.txt', 4), null);
});

test('a file whose own text has the form of a refusal or of a head', () => {
  const json = '{\n  "ok": false,\n  "error": "x"\n}';
  assert.equal(fileOfReply(`4 lines\n\n${json}`, 'a.json', 1).content, json);
  assert.equal(fileOfReply('3 lines\n\n7 lines\n\nx', 'a.txt', 1).content, '7 lines\n\nx');
  assert.equal(fileOfReply('{\n  "ok": false,\n  "error": "x"\n}\nmore', 'a.md', 1).content, `${json}\nmore`);
});
