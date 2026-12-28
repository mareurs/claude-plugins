import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, chmodSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fetchRootView, findHotCollections, hotViewBlock } from './hot-view.mjs';

// The two measured lines (COUNTS and INSTRUCTION of tests/acceptance/scratch-pointer/hotview.py), written out here:
// a change of a word must fail this file, because it needs a new run.
const COUNTS = 'OPEN ENTRIES (`codescout box <name>` lists one collection):';
const INSTRUCTION =
  'Before your first change, run `codescout box find --meaning "<the thing you change>"`: what is filed about it (a decision, a ruling, ' +
  'a fix that was tried) decides the change. Before you report or pick open work, read the collections above. ' +
  'An entry about something else is not your task.';
const block = (counts) => `${COUNTS} ${counts}.\n${INSTRUCTION}\n\n`;
const MAP_HEADER = 'BOXES (what each takes; `codescout box <box>` lists its collections, `codescout box find <text>` searches all):';
// One item of `boxes` in `codescout box --json`.
const box = (key, summary) => ({ key, title: key, summary, collections: [key + '/' + key] });

const roots = [];
function mkRoot() {
  const r = mkdtempSync(join(tmpdir(), 'hot-view-test-'));
  roots.push(r);
  return r;
}
// One item of `collections` in `codescout box --json`.
const col = (key, hot_cap = 5, extra = {}) => ({ key, lifecycle: 'ledger', hot: 1, problem: null, unread: 0, summary: 's', dir: 'd/' + key, hot_cap, ...extra });
// What `codescout box --project <root> --json` prints, as the fake binary answers it.
function boxAnswers(dir, collections) {
  writeFileSync(join(dir, 'box.json'), JSON.stringify({ collections }));
}
// A fake `codescout`: logs its arguments and answers the root view. Any other call, `hot-view` too, is refused,
// and the loop at the end fails a test whose log holds one.
function fakeBinary(dir) {
  const bin = join(dir, 'fake-codescout');
  writeFileSync(
    bin,
    `#!/usr/bin/env bash
echo "$*" >> "${dir}/calls.log"
if [ "$1" = "box" ]; then
  # The call shape is part of the contract: box --project <root> --json. Anything else is a failure.
  if [ "$2" != "--project" ] || [ "$4" != "--json" ] || [ "$#" -ne 4 ]; then exit 101; fi
  [ -f "${dir}/box-slow" ] && sleep 5
  [ -f "${dir}/box-exit" ] && exit "$(cat "${dir}/box-exit")"
  [ -f "${dir}/box.json" ] || exit 2
  cat "${dir}/box.json"; exit 0
fi
exit 101
`,
  );
  chmodSync(bin, 0o755);
  return bin;
}
const calls = (dir) => (existsSync(join(dir, 'calls.log')) ? readFileSync(join(dir, 'calls.log'), 'utf8').trim().split('\n') : []);
const otherCalls = (dir) => calls(dir).filter((l) => l !== `box --project ${dir} --json`);

const tests = {
  a_given_root_view_answer_means_no_root_view_call() {
    const root = mkRoot();
    const bin = fakeBinary(root); // box.json is absent: a call for the root view would fail with exit 2
    const answer = { collections: [col('quality/frictions')] };
    assert.deepEqual(findHotCollections(root, bin, 3000, answer), ['quality/frictions']);
    assert.equal(hotViewBlock({ root, binary: bin, answer }), block('quality/frictions 1'));
    assert.deepEqual(calls(root), []);
  },
  a_null_root_view_answer_selects_nothing_and_makes_no_call() {
    const root = mkRoot();
    boxAnswers(root, [col('busy')]);
    assert.deepEqual(findHotCollections(root, fakeBinary(root), 3000, null), []);
    assert.equal(hotViewBlock({ root, binary: fakeBinary(root), answer: null }), '');
    assert.deepEqual(calls(root), []);
  },
  fetchRootView_makes_the_one_call_and_returns_the_parsed_answer() {
    const root = mkRoot();
    boxAnswers(root, [col('busy')]);
    assert.deepEqual(fetchRootView(root, fakeBinary(root)), { collections: [col('busy')] });
    assert.deepEqual(calls(root), [`box --project ${root} --json`]);
  },
  no_hot_cap_anywhere_gives_empty_block() {
    const root = mkRoot();
    boxAnswers(root, [col('a', null)]);
    assert.equal(hotViewBlock({ root, binary: fakeBinary(root) }), '');
  },
  selects_collections_with_a_hot_cap() {
    const root = mkRoot();
    boxAnswers(root, [col('busy'), col('calm'), col('plain', null)]);
    assert.deepEqual(findHotCollections(root, fakeBinary(root)), ['busy', 'calm']);
    assert.deepEqual(calls(root), [`box --project ${root} --json`]);
  },
  skips_a_collection_with_a_problem() {
    const root = mkRoot();
    boxAnswers(root, [col('busy'), col('refused', 5, { problem: 'broken readme' })]);
    assert.deepEqual(findHotCollections(root, fakeBinary(root)), ['busy']);
  },
  an_old_binary_without_hot_cap_selects_nothing() {
    const root = mkRoot();
    boxAnswers(root, [{ key: 'busy', lifecycle: 'ledger', hot: 1, problem: null, unread: 0, summary: 's' }]);
    const bin = fakeBinary(root);
    assert.deepEqual(findHotCollections(root, bin), []);
    assert.equal(hotViewBlock({ root, binary: bin }), '');
  },
  the_old_layout_refusal_selects_nothing() {
    // What this repository's binary prints before `codescout box migrate --apply`: exit 0, no `collections`.
    const root = mkRoot();
    writeFileSync(join(root, 'box.json'), JSON.stringify({ done: false, not_done: 'the boxes use the old layout', old_layout: ['docs/boxes/bugs/bugs'] }));
    const bin = fakeBinary(root);
    assert.deepEqual(findHotCollections(root, bin), []);
    assert.equal(hotViewBlock({ root, binary: bin }), '');
  },
  prefers_the_address_when_present() {
    const root = mkRoot();
    boxAnswers(root, [col('frictions', 5, { box: 'quality', address: 'quality/frictions' })]);
    const bin = fakeBinary(root);
    assert.deepEqual(findHotCollections(root, bin), ['quality/frictions']);
    assert.equal(hotViewBlock({ root, binary: bin }), block('quality/frictions 1'));
  },
  a_duplicate_name_is_counted_once() {
    const root = mkRoot();
    boxAnswers(root, [col('twice', 5, { hot: 3 }), col('twice', 5, { hot: 4 })]);
    const bin = fakeBinary(root);
    assert.deepEqual(findHotCollections(root, bin), ['twice']);
    assert.equal(hotViewBlock({ root, binary: bin }), block('twice 3'));
  },
  box_json_failures_select_nothing() {
    for (const setup of [
      (r) => writeFileSync(join(r, 'box.json'), 'not json'),
      (r) => writeFileSync(join(r, 'box-exit'), '2'),
      (r) => writeFileSync(join(r, 'box-exit'), '101'),
      () => {}, // the fake exits 2 when box.json is absent
    ]) {
      const root = mkRoot();
      setup(root);
      assert.deepEqual(findHotCollections(root, fakeBinary(root)), []);
      assert.equal(hotViewBlock({ root, binary: fakeBinary(root) }), '');
    }
  },
  box_json_timeout_selects_nothing() {
    const root = mkRoot();
    boxAnswers(root, [col('busy')]);
    writeFileSync(join(root, 'box-slow'), '');
    const t = Date.now();
    assert.equal(hotViewBlock({ root, binary: fakeBinary(root), timeoutMs: 300 }), '');
    assert.ok(Date.now() - t < 2000, 'returned too late');
  },
  two_collections_give_the_map_and_the_two_measured_lines() {
    // The fixture of hotview.py: this is the text its instruction arm carried.
    const root = mkRoot();
    const answer = {
      boxes: [box('knowledge', 'Takes decisions.'), box('runtime', 'Takes open work.')],
      collections: [
        col('adr', 5, { box: 'knowledge', address: 'knowledge/adr', hot: 6 }),
        col('residuals', 5, { box: 'runtime', address: 'runtime/residuals', hot: 8 }),
      ],
    };
    writeFileSync(join(root, 'box.json'), JSON.stringify(answer));
    assert.equal(
      hotViewBlock({ root, binary: fakeBinary(root) }),
      `${MAP_HEADER}\n  knowledge: Takes decisions.\n  runtime: Takes open work.\n\n` +
      'OPEN ENTRIES (`codescout box <name>` lists one collection): runtime/residuals 8, knowledge/adr 6.\n' +
      INSTRUCTION + '\n\n',
    );
    assert.deepEqual(calls(root), [`box --project ${root} --json`], 'one call, for the root view');
  },
  a_collection_without_a_positive_hot_count_is_left_out() {
    const root = mkRoot();
    const answer = {
      collections: [
        col('busy', 5, { hot: 2 }), col('calm', 5, { hot: 0 }), col('none', 5, { hot: null }),
        col('missing', 5, { hot: undefined }), col('text', 5, { hot: '7' }),
      ],
    };
    assert.equal(hotViewBlock({ root, binary: fakeBinary(root), answer }), block('busy 2'));
  },
  no_hot_collection_gives_the_map_alone() {
    const root = mkRoot();
    const answer = { boxes: [box('quality', 'Takes.')], collections: [col('calm', 5, { hot: 0 })] };
    assert.equal(hotViewBlock({ root, binary: fakeBinary(root), answer }), `${MAP_HEADER}\n  quality: Takes.\n\n`);
    assert.equal(hotViewBlock({ root, binary: fakeBinary(root), answer: { collections: answer.collections } }), '', 'and no boxes gives nothing');
  },
  the_fake_refuses_every_call_but_the_root_view() {
    // Guards the fake itself: a binary that is called the wrong way must not look healthy.
    const root = mkRoot();
    const bin = fakeBinary(root);
    boxAnswers(root, [col('busy')]);
    assert.equal(spawnSync(bin, ['box', '--project', root, '--json'], { encoding: 'utf8' }).status, 0);
    assert.equal(spawnSync(bin, ['box', '--json', '--project', root], { encoding: 'utf8' }).status, 101);
    assert.equal(spawnSync(bin, ['hot-view', 'busy', '--project', root], { encoding: 'utf8' }).status, 101);
    assert.deepEqual(otherCalls(root), [`box --json --project ${root}`, `hot-view busy --project ${root}`]);
    rmSync(join(root, 'calls.log')); // made by hand, not by the module
  },
  runtime_then_quality_then_the_rest_by_hot_count() {
    const root = mkRoot();
    const item = (box, name, hot) => col(name, 5, { box, address: box + '/' + name, hot });
    const answer = {
      collections: [
        item('system', 'debug', 20),
        item('knowledge', 'laws', 50),
        item('quality', 'frictions', 1),
        item('runtime', 'small', 3),
        item('knowledge', 'adr', 50),
        item('runtime', 'big', 9),
      ],
    };
    assert.deepEqual(findHotCollections(root, fakeBinary(root), 3000, answer), [
      'runtime/big', 'runtime/small', 'quality/frictions', 'knowledge/adr', 'knowledge/laws', 'system/debug',
    ]);
  },
  the_collections_of_the_box_codescout_are_never_named() {
    // Its skills and schedulers keep those collections; the block is for the boxes of the project.
    const root = mkRoot();
    const answer = {
      collections: [
        col('recon', 5, { box: 'codescout', address: 'codescout/recon', hot: 99 }),
        col('hygiene', 5, { address: 'codescout/hygiene', hot: 50 }), // the box comes from the address when `box` is absent
        col('frictions', 5, { box: 'quality', address: 'quality/frictions', hot: 1 }),
      ],
    };
    assert.deepEqual(findHotCollections(root, fakeBinary(root), 3000, answer), ['quality/frictions']);
    assert.equal(hotViewBlock({ root, binary: fakeBinary(root), answer }), block('quality/frictions 1'));
    // A project box that only starts with the same letters stays in.
    const other = { collections: [col('x', 5, { box: 'codescout-notes', address: 'codescout-notes/x' })] };
    assert.deepEqual(findHotCollections(root, fakeBinary(root), 3000, other), ['codescout-notes/x']);
  },
  the_ledgers_a_session_reads_on_purpose_are_never_named_but_another_box_may_hold_that_name() {
    // The horizon ledger looks ahead, and a session opens the bug ledger when it files or fixes a bug.
    const root = mkRoot();
    const at = (box, name, hot) => col(name, 5, { box, address: box + '/' + name, hot });
    const answer = {
      collections: [
        at('knowledge', 'horizon', 47),
        at('quality', 'bugs', 44),
        at('quality', 'horizon', 2),
        at('knowledge', 'bugs', 1),
        at('runtime', 'residuals', 37),
        at('runtime', 'context-migration', 57), // a finished migration's log, kept for the record
        at('runtime', 'work-streams', 10), // status records that nobody keeps up: STALE for 18 to 27 days
      ],
    };
    assert.deepEqual(findHotCollections(root, fakeBinary(root), 3000, answer), ['runtime/residuals', 'quality/horizon', 'knowledge/bugs']);
  },
  a_collection_without_a_hot_count_ranks_last_and_ties_go_by_name() {
    const root = mkRoot();
    const answer = { collections: [col('c_null', 5, { hot: null }), col('b'), col('a_missing', 5, { hot: undefined }), col('z', 5, { hot: 0 })] };
    assert.deepEqual(findHotCollections(root, fakeBinary(root), 3000, answer), ['b', 'a_missing', 'c_null', 'z']);
  },
  the_counts_line_names_eight_collections_and_counts_the_rest() {
    // Ten hot collections and one with nothing open: the eight that rank first are named, `c10` is not in the rest.
    const root = mkRoot();
    const answer = { collections: Array.from({ length: 11 }, (_, i) => col('c' + i, 5, { hot: 10 - i })) };
    assert.equal(
      hotViewBlock({ root, binary: fakeBinary(root), answer }),
      block('c0 10, c1 9, c2 8, c3 7, c4 6, c5 5, c6 4, c7 3, and 2 more (`codescout box`)'),
    );
  },
  exactly_eight_collections_have_no_rest() {
    const root = mkRoot();
    const answer = { collections: Array.from({ length: 8 }, (_, i) => col('c' + i)) };
    assert.equal(hotViewBlock({ root, binary: fakeBinary(root), answer }), block('c0 1, c1 1, c2 1, c3 1, c4 1, c5 1, c6 1, c7 1'));
  },
  eight_collections_with_long_addresses_stay_under_1500_bytes() {
    const root = mkRoot();
    const answer = { collections: Array.from({ length: 30 }, (_, i) => col(`${'long-box-name-'.repeat(3)}/${'collection-'.repeat(4)}${i}`, 5, { hot: 9999 })) };
    const text = hotViewBlock({ root, binary: fakeBinary(root), answer });
    assert.equal(text.split(' 9999').length - 1, 8);
    assert.ok(Buffer.byteLength(text) < 1500, String(Buffer.byteLength(text)));
  },
  the_block_opens_with_a_map_of_every_box_and_what_it_takes() {
    const root = mkRoot();
    const answer = { boxes: [box('quality', 'A defect or a gap.'), box('runtime', null)], collections: [col('busy')] };
    assert.equal(
      hotViewBlock({ root, binary: fakeBinary(root), answer }),
      `${MAP_HEADER}\n  quality: A defect or a gap.\n  runtime\n\n${block('busy 1')}`,
    );
  },
  a_repository_with_boxes_and_no_hot_cap_gets_the_map_alone() {
    const root = mkRoot();
    const answer = { boxes: [box('quality', 'Takes.')], collections: [col('a', null)] };
    assert.equal(hotViewBlock({ root, binary: fakeBinary(root), answer }), `${MAP_HEADER}\n  quality: Takes.\n\n`);
  },
  a_long_summary_is_clipped_in_the_map() {
    const root = mkRoot();
    const answer = { boxes: [box('a', 'x'.repeat(300))], collections: [] };
    assert.equal(hotViewBlock({ root, binary: fakeBinary(root), answer }), `${MAP_HEADER}\n  a: ${'x'.repeat(99)}…\n\n`);
  },
  boxes_past_the_map_limit_are_counted() {
    const root = mkRoot();
    const answer = { boxes: Array.from({ length: 20 }, (_, i) => box('b' + i, 's.')), collections: [] };
    const text = hotViewBlock({ root, binary: fakeBinary(root), answer });
    assert.equal(text.split('\n').filter((l) => /^  b\d+: s\.$/.test(l)).length, 16);
    assert.ok(text.endsWith('  and 4 more: `codescout box`\n\n'), text);
  },
  missing_binary_gives_an_empty_block() {
    // Without the binary nothing says which boxes there are, so there is no map either.
    for (const binary of ['', '/nonexistent/codescout']) {
      const root = mkRoot();
      assert.equal(hotViewBlock({ root, binary }), '');
    }
  },
  an_answer_of_the_wrong_shape_never_throws() {
    const root = mkRoot();
    for (const answer of [[], 'text', 7, { collections: 'x', boxes: 'y' }, { collections: [null, 3, {}], boxes: [null, {}] }]) {
      assert.equal(hotViewBlock({ root, binary: fakeBinary(root), answer }), '', JSON.stringify(answer));
    }
    // A broken item beside a good one does not hide the good one.
    assert.equal(hotViewBlock({ root, binary: fakeBinary(root), answer: { collections: [null, col('busy')] } }), block('busy 1'));
  },
};

let failed = 0;
for (const [name, fn] of Object.entries(tests)) {
  const from = roots.length;
  try {
    fn();
    for (const r of roots.slice(from)) assert.deepEqual(otherCalls(r), [], 'the module made a call other than the root view');
    console.log('PASS: ' + name);
  } catch (e) {
    failed++;
    console.log('FAIL: ' + name + '\n' + e.message);
  }
}
for (const r of roots) rmSync(r, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
