import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, chmodSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fetchRootView, findHotCollections, hotViewBlock, MAX_BYTES, MAX_ENTRIES } from './hot-view.mjs';

const HEADER = 'HOT VIEW (codescout hot-view; this hook shows collections whose readme declares hot_cap, except codescout/* and the ledgers read on request):';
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
// A fake `codescout`: logs its arguments and answers by key.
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
# The call shape is part of the contract: hot-view <key> --project <root>. Anything else is a failure.
if [ "$1" != "hot-view" ] || [ "$3" != "--project" ] || [ "$#" -ne 4 ]; then exit 101; fi
case "$2" in
  busy) printf 'hot view: busy (docs/trackers/ledgers/busy): 1 of 1 hot, 1 live. Scope: x.\\n- [[e1]] t: open since 2026-11-01\\n\\n\\n'; exit 0 ;;
  quality/frictions) printf 'hot view: frictions (docs/boxes/quality/frictions): 1 of 1 hot, 1 live. Scope: x.\\n- [[b1]] t: open since 2026-11-01\\n'; exit 0 ;;
  own) printf 'hot view: own (d/own): 1 of 1 hot, 1 live. Scope: y.\\n- [[o1]] t: open since 2026-11-01\\n'; exit 0 ;;
  calm) printf 'hot view: calm (docs/trackers/streams/calm): 0 of 0 hot, 0 live. Scope: x.\\n'; exit 0 ;;
  calmplus) printf 'hot view: calmplus (docs/trackers/ledgers/calmplus): 0 of 0 hot, 0 live. Scope: x.\\n(2 problems found while reading this folder; an entry file with a problem is not listed. Run the doctor for detail.)\\n'; exit 0 ;;
  big*) printf 'hot view: %s (d/%s): 12 of 12 hot, 12 live. Scope: x.\\n' "$2" "$2"; for i in 1 2 3 4 5 6 7 8; do printf -- '- [[e%s]] a line that fills the view with bytes: open since 2026-11-01\\n' "$i"; done; exit 0 ;;
  refused) printf 'NOT SHOWN — broken readme\\n'; exit 2 ;;
  old) echo "error: unrecognized subcommand 'hot-view'" >&2; exit 2 ;;
  panic) exit 101 ;;
  slow) sleep 5; exit 0 ;;
  empty) exit 0 ;;
  *) exit 2 ;;
esac
`,
  );
  chmodSync(bin, 0o755);
  return bin;
}
const calls = (dir) => (existsSync(join(dir, 'calls.log')) ? readFileSync(join(dir, 'calls.log'), 'utf8').trim().split('\n') : []);
const hotViewCalls = (dir) => calls(dir).filter((l) => l.startsWith('hot-view '));

const tests = {
  a_given_root_view_answer_means_no_root_view_call() {
    const root = mkRoot();
    const bin = fakeBinary(root); // box.json is absent: a call for the root view would fail with exit 2
    const answer = { collections: [col('quality/frictions')] };
    assert.deepEqual(findHotCollections(root, bin, 3000, answer), ['quality/frictions']);
    const block = hotViewBlock({ root, binary: bin, answer });
    assert.match(block, /hot view: frictions /);
    assert.deepEqual(calls(root).filter((l) => l.startsWith('box ')), []);
    assert.equal(hotViewCalls(root).length, 1);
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
    assert.deepEqual(hotViewCalls(root), []);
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
    const block = hotViewBlock({ root, binary: bin });
    assert.deepEqual(hotViewCalls(root), [`hot-view quality/frictions --project ${root}`]);
    assert.match(block, /- \[\[b1\]\] t: open since 2026-11-01/);
  },
  duplicate_name_is_called_once() {
    const root = mkRoot();
    boxAnswers(root, [col('refused'), col('refused')]);
    const bin = fakeBinary(root);
    assert.deepEqual(findHotCollections(root, bin), ['refused']);
    hotViewBlock({ root, binary: bin });
    assert.equal(hotViewCalls(root).length, 1);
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
    }
  },
  box_json_timeout_selects_nothing() {
    const root = mkRoot();
    boxAnswers(root, [col('busy')]);
    writeFileSync(join(root, 'box-slow'), '');
    const t = Date.now();
    assert.deepEqual(findHotCollections(root, fakeBinary(root), 300), []);
    assert.ok(Date.now() - t < 2000, 'returned too late');
  },
  composes_the_documented_block() {
    const root = mkRoot();
    boxAnswers(root, ['busy', 'calm', 'refused', 'old', 'panic', 'empty'].map((k) => col(k)));
    const block = hotViewBlock({ root, binary: fakeBinary(root) });
    const expected =
      HEADER + '\n' +
      'hot view: busy (docs/trackers/ledgers/busy): 1 of 1 hot, 1 live. Scope: x.\n' +
      '- [[e1]] t: open since 2026-11-01\n' +
      'quiet (0 hot): calm\n' +
      'not shown: empty (hot-view unavailable); old (hot-view unavailable); panic (hot-view unavailable); refused (broken readme)\n\n';
    assert.equal(block, expected);
    assert.doesNotMatch(block, /\n\n\n/); // trailing_newlines_are_trimmed
    for (const line of hotViewCalls(root)) assert.match(line, new RegExp('^hot-view [a-z]+ --project ' + root.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$'), line);
    // The exact call shape reaches the binary for every key (a wrong shape makes the fake exit 101,
    // which would turn "busy" into "not shown", so the block above would not match).
    assert.ok(calls(root).includes(`hot-view busy --project ${root}`));
  },
  quiet_view_with_problems_is_shown_verbatim() {
    const root = mkRoot();
    boxAnswers(root, [col('calmplus'), col('calm')]);
    const block = hotViewBlock({ root, binary: fakeBinary(root) });
    assert.equal(
      block,
      HEADER + '\n' +
      'hot view: calmplus (docs/trackers/ledgers/calmplus): 0 of 0 hot, 0 live. Scope: x.\n' +
      '(2 problems found while reading this folder; an entry file with a problem is not listed. Run the doctor for detail.)\n' +
      'quiet (0 hot): calm\n\n',
    );
  },
  a_wrong_call_shape_is_not_shown() {
    // Guards the fake itself: a binary that is called the wrong way must not look healthy.
    const root = mkRoot();
    const bin = fakeBinary(root);
    assert.equal(spawnSync(bin, ['hotview', 'busy', '--projekt', root], { encoding: 'utf8' }).status, 101);
    assert.equal(spawnSync(bin, ['box', '--json', '--project', root], { encoding: 'utf8' }).status, 101);
  },
  timeout_is_not_shown() {
    const root = mkRoot();
    boxAnswers(root, [col('slow')]);
    const t = Date.now();
    const block = hotViewBlock({ root, binary: fakeBinary(root), timeoutMs: 300 });
    assert.ok(Date.now() - t < 2000, 'returned too late');
    assert.match(block, /not shown: slow \(hot-view unavailable\)/);
  },
  limit_lists_the_rest_as_not_checked() {
    const root = mkRoot();
    boxAnswers(root, Array.from({ length: 10 }, (_, i) => col('c' + i)));
    const block = hotViewBlock({ root, binary: fakeBinary(root), maxCollections: 8 });
    assert.equal(hotViewCalls(root).length, 8);
    assert.ok(block.endsWith('not checked: 2 more collections (limit 8 per session start)\n\n'), block);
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
  the_collections_of_the_box_codescout_are_never_asked() {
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
    hotViewBlock({ root, binary: fakeBinary(root), answer });
    assert.deepEqual(hotViewCalls(root), [`hot-view quality/frictions --project ${root}`]);
    // A project box that only starts with the same letters stays in.
    const other = { collections: [col('x', 5, { box: 'codescout-notes', address: 'codescout-notes/x' })] };
    assert.deepEqual(findHotCollections(root, fakeBinary(root), 3000, other), ['codescout-notes/x']);
  },
  the_ledgers_a_session_reads_on_purpose_are_never_asked_but_another_box_may_hold_that_name() {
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
  the_limit_keeps_the_best_ranked_collections() {
    const root = mkRoot();
    const answer = { collections: Array.from({ length: 10 }, (_, i) => col('c' + i, 5, { hot: i })) };
    const block = hotViewBlock({ root, binary: fakeBinary(root), answer, maxCollections: 8 });
    assert.deepEqual(hotViewCalls(root), [9, 8, 7, 6, 5, 4, 3, 2].map((i) => `hot-view c${i} --project ${root}`));
    assert.ok(block.endsWith('not checked: 2 more collections (limit 8 per session start)\n\n'), block);
  },
  a_scope_that_two_views_share_is_stated_once() {
    const root = mkRoot();
    const answer = { collections: [col('busy'), col('frictions', 5, { box: 'quality', address: 'quality/frictions' })] };
    const block = hotViewBlock({ root, binary: fakeBinary(root), answer });
    assert.equal(
      block,
      HEADER + '\n' +
      'Scope of each view below, unless it states its own: x.\n' +
      'hot view: frictions (docs/boxes/quality/frictions): 1 of 1 hot, 1 live.\n' +
      '- [[b1]] t: open since 2026-11-01\n' +
      'hot view: busy (docs/trackers/ledgers/busy): 1 of 1 hot, 1 live.\n' +
      '- [[e1]] t: open since 2026-11-01\n\n',
    );
  },
  a_view_with_another_scope_keeps_its_own() {
    const root = mkRoot();
    const answer = { collections: [col('busy'), col('frictions', 5, { box: 'quality', address: 'quality/frictions' }), col('own')] };
    const block = hotViewBlock({ root, binary: fakeBinary(root), answer });
    assert.match(block, /^Scope of each view below, unless it states its own: x\.$/m);
    assert.match(block, /^hot view: own \(d\/own\): 1 of 1 hot, 1 live\. Scope: y\.$/m);
    assert.equal(block.split('Scope: ').length - 1, 1, 'only the view with its own scope names one');
  },
  the_block_opens_with_a_map_of_every_box_and_what_it_takes() {
    const root = mkRoot();
    const answer = { boxes: [box('quality', 'A defect or a gap.'), box('runtime', null)], collections: [col('busy')] };
    const block = hotViewBlock({ root, binary: fakeBinary(root), answer });
    assert.ok(block.startsWith(`${MAP_HEADER}\n  quality: A defect or a gap.\n  runtime\n\n${HEADER}\n`), block);
  },
  a_repository_with_boxes_and_no_hot_cap_gets_the_map_alone() {
    const root = mkRoot();
    const answer = { boxes: [box('quality', 'Takes.')], collections: [col('a', null)] };
    assert.equal(hotViewBlock({ root, binary: fakeBinary(root), answer }), `${MAP_HEADER}\n  quality: Takes.\n\n`);
    assert.deepEqual(hotViewCalls(root), []);
  },
  a_long_summary_is_clipped_in_the_map() {
    const root = mkRoot();
    const answer = { boxes: [box('a', 'x'.repeat(300))], collections: [] };
    const block = hotViewBlock({ root, binary: fakeBinary(root), answer });
    assert.equal(block, `${MAP_HEADER}\n  a: ${'x'.repeat(99)}…\n\n`);
  },
  boxes_past_the_map_limit_are_counted() {
    const root = mkRoot();
    const answer = { boxes: Array.from({ length: 20 }, (_, i) => box('b' + i, 's.')), collections: [] };
    const block = hotViewBlock({ root, binary: fakeBinary(root), answer });
    assert.equal(block.split('\n').filter((l) => /^  b\d+: s\.$/.test(l)).length, 16);
    assert.ok(block.endsWith('  and 4 more: `codescout box`\n\n'), block);
  },
  a_view_over_the_byte_budget_becomes_a_pointer() {
    // Sorted: bigA, bigB, busy. The budget holds busy and one big view, not both big views.
    const root = mkRoot();
    boxAnswers(root, [col('bigA'), col('bigB'), col('busy')]);
    const bin = fakeBinary(root);
    const bigBytes = Buffer.byteLength(spawnSync(bin, ['hot-view', 'bigA', '--project', root], { encoding: 'utf8' }).stdout.trimEnd());
    const busyBytes = Buffer.byteLength(spawnSync(bin, ['hot-view', 'busy', '--project', root], { encoding: 'utf8' }).stdout.trimEnd());
    // The three views share one scope, so the block states it once, and that line counts against the budget.
    const maxBytes = bigBytes + busyBytes + 60;
    const block = hotViewBlock({ root, binary: bin, maxBytes, maxEntries: 99 });
    assert.match(block, /hot view: bigA /);
    assert.doesNotMatch(block, /hot view: bigB /);
    assert.match(block, /hot view: busy /, 'a later, smaller view still fits after one was left out');
    assert.ok(
      block.endsWith(`left out of this block, which holds ${maxBytes} bytes (read one with \`codescout box <name>\`): bigB\n\n`),
      block,
    );
    assert.ok(Buffer.byteLength(block) <= maxBytes + 1000, 'the block stays near the budget');
  },
  a_view_at_exactly_the_budget_is_shown() {
    const root = mkRoot();
    boxAnswers(root, [col('bigA')]);
    const bin = fakeBinary(root);
    const bigBytes = Buffer.byteLength(spawnSync(bin, ['hot-view', 'bigA', '--project', root], { encoding: 'utf8' }).stdout.trimEnd());
    assert.match(hotViewBlock({ root, binary: bin, maxBytes: bigBytes, maxEntries: 99 }), /hot view: bigA /);
    assert.doesNotMatch(hotViewBlock({ root, binary: bin, maxBytes: bigBytes - 1, maxEntries: 99 }), /hot view: bigA /);
  },
  a_view_keeps_its_first_entries_and_points_at_the_rest() {
    // `big` prints 8 entry lines under one header: the first MAX_ENTRIES stay, one line counts the others.
    const root = mkRoot();
    boxAnswers(root, [col('bigA')]);
    const block = hotViewBlock({ root, binary: fakeBinary(root) });
    const entries = block.split('\n').filter((l) => l.startsWith('- [['));
    assert.equal(entries.length, MAX_ENTRIES);
    assert.match(entries[0], /^- \[\[e1\]\]/);
    assert.match(block, new RegExp(`\\(${8 - MAX_ENTRIES} more not listed; read them with \`codescout box bigA\`\\)`));
    assert.match(block, /^hot view: bigA /m, 'the header stays');
  },
  a_view_within_the_entry_limit_is_unchanged() {
    const root = mkRoot();
    boxAnswers(root, [col('busy')]);
    assert.doesNotMatch(hotViewBlock({ root, binary: fakeBinary(root) }), /not listed/);
  },
  every_view_over_the_budget_keeps_the_header_and_the_pointer() {
    const root = mkRoot();
    boxAnswers(root, [col('bigA'), col('bigB')]);
    const block = hotViewBlock({ root, binary: fakeBinary(root), maxBytes: 10, maxEntries: 99 });
    assert.ok(block.startsWith(HEADER + '\n'), block);
    assert.match(block, /left out of this block, which holds 10 bytes \(read one with `codescout box <name>`\): bigA, bigB\n\n$/);
    assert.doesNotMatch(block, /Scope of each view/, 'no view is shown, so no scope line');
  },
  the_default_budget_leaves_room_for_the_head_under_the_inline_limit() {
    // Claude Code cuts a hook payload of about 10 KB to a 2 KB preview. The head (bootstrap, rules)
    // measured 2 KB on 2026-11-27, so the view may not take more than 6 KB.
    assert.ok(MAX_BYTES <= 6000, String(MAX_BYTES));
    assert.ok(MAX_BYTES >= 2000, 'a budget below the size of one view of MAX_ENTRIES entries shows nothing');
  },
  missing_binary_gives_an_empty_block() {
    // Without the binary nothing says which collections are hot, so the block is empty.
    for (const binary of ['', '/nonexistent/codescout']) {
      const root = mkRoot();
      assert.equal(hotViewBlock({ root, binary }), '');
    }
  },
};

let failed = 0;
for (const [name, fn] of Object.entries(tests)) {
  try {
    fn();
    console.log('PASS: ' + name);
  } catch (e) {
    failed++;
    console.log('FAIL: ' + name + '\n' + e.message);
  }
}
for (const r of roots) rmSync(r, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
