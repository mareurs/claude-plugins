import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, chmodSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  SCRATCH_SEED_TITLE,
  SCRATCH_SESSION_TEXT,
  scratchChildEnv,
  scratchDemoText,
  scratchEarlierCount,
  scratchEarlierLine,
  scratchSeed,
  scratchSeedDue,
  scratchSessionText,
  scratchState,
  scratchSubagentLine,
} from './scratch-pointer.mjs';

const roots = [];
function mkRoot() {
  const r = mkdtempSync(join(tmpdir(), 'scratch-pointer-test-'));
  roots.push(r);
  return r;
}
// A fake `codescout`: logs its arguments and the two session variables, answers from files in `dir`.
function fakeBinary(dir) {
  const bin = join(dir, 'fake-codescout');
  writeFileSync(
    bin,
    `#!/usr/bin/env bash
echo "$*" >> "${dir}/calls.log"
echo "\${CLAUDE_CODE_SESSION_ID-}|\${CODEX_SESSION_ID-}" >> "${dir}/env.log"
# Four call shapes are part of the contract: box --project <root> scratch list --all --json (the gate),
# box --project <root> --json (the root view), and the seed: box --project <root> scratch add --kind plan
# --title <title>, then box --project <root> scratch list. Anything else is a failure.
if [ "$1" = "box" ] && [ "$2" = "--project" ] && [ "$4" = "scratch" ] && [ "$5" = "add" ] && [ "$#" -eq 9 ]; then
  [ -f "${dir}/add-slow" ] && sleep 5
  if [ -f "${dir}/add-exit" ]; then echo 'NOT DONE — unknown kind plan'; exit "$(cat "${dir}/add-exit")"; fi
  cat "${dir}/add.out"; exit 0
fi
if [ "$1" = "box" ] && [ "$2" = "--project" ] && [ "$4" = "scratch" ] && [ "$5" = "list" ] && [ "$#" -eq 5 ]; then
  if [ -f "${dir}/list-exit" ]; then echo 'NOT DONE'; exit "$(cat "${dir}/list-exit")"; fi
  cat "${dir}/list.out"; exit 0
fi
if [ "$1" = "box" ] && [ "$2" = "--project" ] && [ "$4" = "--json" ] && [ "$#" -eq 4 ]; then
  if [ -f "${dir}/root-exit" ]; then echo 'NOT DONE'; exit "$(cat "${dir}/root-exit")"; fi
  cat "${dir}/root.json"; exit 0
fi
if [ "$1" != "box" ] || [ "$2" != "--project" ] || [ "$4" != "scratch" ] || [ "$5" != "list" ] || [ "$6" != "--all" ] || [ "$7" != "--json" ] || [ "$#" -ne 7 ]; then exit 101; fi
[ -f "${dir}/scratch-slow" ] && sleep 5
if [ -f "${dir}/scratch-exit" ]; then echo 'NOT DONE — no such verb'; exit "$(cat "${dir}/scratch-exit")"; fi
cat "${dir}/scratch.json"; exit 0
`,
  );
  chmodSync(bin, 0o755);
  return bin;
}
const answer = (dir, obj) => writeFileSync(join(dir, 'scratch.json'), JSON.stringify(obj));
const rootView = (dir, obj) => writeFileSync(join(dir, 'root.json'), JSON.stringify(obj));
const earlier = (root, extra = {}) =>
  scratchEarlierCount({ root, binary: fakeBinary(root), sessionId: 's-1', codex: false, env: { PATH: process.env.PATH }, ...extra });
const KEY = '2026-12-15-plan-of-this-session';
const ROW = `${KEY}  open  Plan of this session #1`;
const seedFiles = (dir) => {
  writeFileSync(join(dir, 'add.out'), `${KEY}\nnote: made the scratch box of session s-1 in /x/y/boxes/s-1\n`);
  writeFileSync(join(dir, 'list.out'), `${ROW}\n1 live of 1 entries; 0 terminal and 0 archived are not shown (--all)\n`);
};
const seed = (root, extra = {}) =>
  scratchSeed({ root, binary: fakeBinary(root), sessionId: 's-1', codex: false, env: { PATH: process.env.PATH }, ...extra });
const lines = (dir, f) => (existsSync(join(dir, f)) ? readFileSync(join(dir, f), 'utf8').trim().split('\n') : []);
const state = (root, extra = {}) =>
  scratchState({ root, binary: fakeBinary(root), sessionId: 's-1', codex: false, env: { PATH: process.env.PATH }, ...extra });

const tests = {
  earlier_sessions_count_the_open_entries_of_the_other_sessions_with_the_exact_call() {
    const root = mkRoot();
    rootView(root, {
      shown: true,
      scratch: [
        { session: 's-1', open: 2, action: 'listed', expires: '2026-12-13' },
        { session: 'other-a', open: 3, action: 'listed', expires: '2026-12-13' },
        { session: 'other-b', open: 1, action: 'listed', expires: '2026-12-13' },
      ],
    });
    assert.equal(earlier(root), 4);
    assert.deepEqual(lines(root, 'calls.log'), [`box --project ${root} --json`]);
    assert.deepEqual(lines(root, 'env.log'), ['s-1|']);
  },
  earlier_sessions_use_a_given_answer_without_a_call() {
    const root = mkRoot();
    const answer = { shown: true, scratch: [{ session: 's-1', open: 2 }, { session: 'other', open: 3 }] };
    assert.equal(earlier(root, { answer }), 3);
    assert.equal(earlier(root, { answer: null }), null);
    assert.deepEqual(lines(root, 'calls.log'), []);
  },
  earlier_sessions_count_zero_when_only_this_session_holds_entries() {
    const root = mkRoot();
    rootView(root, { shown: true, scratch: [{ session: 's-1', open: 5 }] });
    assert.equal(earlier(root), 0);
    rootView(root, { shown: true, scratch: [] });
    assert.equal(earlier(root), 0);
  },
  earlier_sessions_gate_shuts_on_a_refusal_or_another_shape_or_missing_input() {
    const root = mkRoot();
    writeFileSync(join(root, 'root-exit'), '2');
    assert.equal(earlier(root), null);
    const r2 = mkRoot();
    for (const obj of [{ shown: true }, { shown: true, scratch: {} }, { shown: false, scratch: [] }]) {
      rootView(r2, obj);
      assert.equal(earlier(r2), null, JSON.stringify(obj));
    }
    assert.equal(scratchEarlierCount({ root: '', binary: fakeBinary(r2), sessionId: 's-1' }), null);
    assert.equal(scratchEarlierCount({ root: r2, binary: '', sessionId: 's-1' }), null);
    assert.equal(scratchEarlierCount({ root: r2, binary: fakeBinary(r2), sessionId: '' }), null);
  },
  earlier_line_only_above_zero_and_holds_the_count_and_the_command() {
    assert.equal(scratchEarlierLine(null), '');
    assert.equal(scratchEarlierLine(0), '');
    const one = scratchEarlierLine(1);
    assert.ok(one.startsWith('Earlier sessions left 1 open scratch entry in this repository.'));
    assert.ok(scratchEarlierLine(4).startsWith('Earlier sessions left 4 open scratch entries in this repository.'));
    assert.ok(one.includes('Before you tell the operator what is still open, run `codescout box`'));
    assert.ok(one.includes('it lists them, and `codescout box scratch --session <id> list` shows one.'));
    assert.ok(!one.includes('by kind'));
    assert.ok(one.length < 400);
  },
  child_env_under_claude_code_holds_only_the_claude_id() {
    const base = { PATH: '/x', CLAUDE_CODE_SESSION_ID: 'a', CODEX_SESSION_ID: 'b' };
    assert.deepEqual(scratchChildEnv(base, 's-1', false), { PATH: '/x', CLAUDE_CODE_SESSION_ID: 's-1' });
    assert.deepEqual(base, { PATH: '/x', CLAUDE_CODE_SESSION_ID: 'a', CODEX_SESSION_ID: 'b' });
  },
  child_env_under_codex_holds_only_the_codex_id() {
    assert.deepEqual(scratchChildEnv({ PATH: '/x', CLAUDE_CODE_SESSION_ID: 'a' }, 's-1', true), { PATH: '/x', CODEX_SESSION_ID: 's-1' });
  },
  // The bug: agy exports ANTIGRAVITY_AGENT and ANTIGRAVITY_CONVERSATION_ID to the shell of its agent, and
  // codescout's Session::from_env reads them there. A box seeded under CLAUDE_CODE_SESSION_ID is one the
  // agent's bare `codescout box scratch` never opens.
  child_env_under_agy_holds_only_the_agy_conversation() {
    const base = {
      PATH: '/x',
      CS_COMPANION_HARNESS: 'agy',
      CLAUDE_CODE_SESSION_ID: 'inherited',
      CODEX_SESSION_ID: 'b',
      ANTIGRAVITY_SOURCE_METADATA: '{"rootConversationId":"other"}',
    };
    assert.deepEqual(scratchChildEnv(base, 's-1', false), {
      PATH: '/x',
      CS_COMPANION_HARNESS: 'agy',
      ANTIGRAVITY_AGENT: '1',
      ANTIGRAVITY_CONVERSATION_ID: 's-1',
    });
    assert.equal(base.CLAUDE_CODE_SESSION_ID, 'inherited', 'the base environment is not changed');
  },
  child_env_without_the_agy_marker_ignores_agy_variables() {
    const base = { PATH: '/x', ANTIGRAVITY_AGENT: '1', ANTIGRAVITY_CONVERSATION_ID: 'leftover' };
    assert.deepEqual(scratchChildEnv(base, 's-1', false), { ...base, CLAUDE_CODE_SESSION_ID: 's-1' });
  },
  two_open_entries_count_two_with_the_exact_call() {
    const root = mkRoot();
    answer(root, { shown: true, key: 'scratch', entries: [{ status: 'open' }, { status: 'open' }] });
    assert.deepEqual(state(root, { env: { PATH: process.env.PATH, CODEX_SESSION_ID: 'stale' } }), { exists: true, open: 2 });
    assert.deepEqual(lines(root, 'calls.log'), [`box --project ${root} scratch list --all --json`]);
    assert.deepEqual(lines(root, 'env.log'), ['s-1|']);
  },
  a_missing_box_does_not_exist() {
    const root = mkRoot();
    answer(root, { shown: true, key: 'scratch', entries: [] });
    assert.deepEqual(state(root), { exists: false, open: 0 });
  },
  a_box_with_only_closed_entries_exists_with_nothing_open() {
    const root = mkRoot();
    answer(root, { shown: true, key: 'scratch', entries: [{ status: 'done', kind: 'plan' }, { status: 'dropped', kind: 'todo' }] });
    assert.deepEqual(state(root), { exists: true, open: 0 });
  },
  a_refusal_shuts_the_gate() {
    const root = mkRoot();
    writeFileSync(join(root, 'scratch-exit'), '2');
    assert.equal(state(root), null);
  },
  shown_without_an_entries_array_shuts_the_gate() {
    for (const obj of [{ shown: true }, { shown: true, entries: {} }, { shown: false, entries: [] }]) {
      const root = mkRoot();
      answer(root, obj);
      assert.equal(state(root), null, JSON.stringify(obj));
    }
  },
  a_hung_binary_shuts_the_gate_within_the_timeout() {
    const root = mkRoot();
    answer(root, { shown: true, entries: [] });
    writeFileSync(join(root, 'scratch-slow'), '');
    const t0 = Date.now();
    assert.equal(state(root, { timeoutMs: 300 }), null);
    assert.ok(Date.now() - t0 < 2000, `took ${Date.now() - t0} ms`);
  },
  no_session_id_spawns_nothing() {
    const root = mkRoot();
    answer(root, { shown: true, entries: [] });
    assert.equal(state(root, { sessionId: '' }), null);
    assert.deepEqual(lines(root, 'calls.log'), []);
  },
  no_binary_shuts_the_gate() {
    const root = mkRoot();
    assert.equal(state(root, { binary: null }), null);
    assert.equal(state(root, { binary: '/nonexistent/codescout' }), null);
  },
  plan_entries_are_not_counted_as_open() {
    const root = mkRoot();
    answer(root, { shown: true, key: 'scratch', entries: [{ kind: 'plan', status: 'open' }] });
    assert.deepEqual(state(root), { exists: true, open: 0 });
    answer(root, { shown: true, key: 'scratch', entries: [{ kind: 'plan', status: 'open' }, { kind: 'todo', status: 'open' }] });
    assert.deepEqual(state(root), { exists: true, open: 1 });
  },
  seed_runs_add_then_list_and_keeps_the_key_and_the_row() {
    const root = mkRoot();
    seedFiles(root);
    assert.equal(SCRATCH_SEED_TITLE, 'Plan of this session');
    assert.deepEqual(seed(root, { env: { PATH: process.env.PATH, CODEX_SESSION_ID: 'stale' } }), { key: KEY, row: ROW });
    assert.deepEqual(lines(root, 'calls.log'), [
      `box --project ${root} scratch add --kind plan --title Plan of this session`,
      `box --project ${root} scratch list`,
    ]);
    assert.deepEqual(lines(root, 'env.log'), ['s-1|', 's-1|']);
  },
  seed_is_null_when_add_fails_times_out_or_prints_nothing() {
    const refused = mkRoot();
    seedFiles(refused);
    writeFileSync(join(refused, 'add-exit'), '2');
    assert.equal(seed(refused), null);
    assert.deepEqual(lines(refused, 'calls.log'), [`box --project ${refused} scratch add --kind plan --title Plan of this session`]);
    const slow = mkRoot();
    seedFiles(slow);
    writeFileSync(join(slow, 'add-slow'), '');
    const t0 = Date.now();
    assert.equal(seed(slow, { timeoutMs: 300 }), null);
    assert.ok(Date.now() - t0 < 2000, `took ${Date.now() - t0} ms`);
    const silent = mkRoot();
    seedFiles(silent);
    writeFileSync(join(silent, 'add.out'), '\n\n');
    assert.equal(seed(silent), null);
  },
  seed_is_null_when_list_fails() {
    const root = mkRoot();
    seedFiles(root);
    writeFileSync(join(root, 'list-exit'), '2');
    assert.equal(seed(root), null);
    const silent = mkRoot();
    seedFiles(silent);
    writeFileSync(join(silent, 'list.out'), '');
    assert.equal(seed(silent), null);
    assert.equal(seed(mkRoot(), { sessionId: '' }), null);
    assert.equal(seed(root, { binary: null }), null);
  },
  seed_is_due_when_the_box_does_not_exist_only() {
    assert.equal(scratchSeedDue({ exists: false, open: 0 }), true);
    assert.equal(scratchSeedDue({ exists: true, open: 0 }), false);
    assert.equal(scratchSeedDue({ exists: true, open: 2 }), false);
    assert.equal(scratchSeedDue(null), false);
  },
  demo_text_holds_the_commands_the_real_key_and_the_rules() {
    const key = '2026-12-15-plan-of-this-session';
    const row = `${key}  open  Plan of this session #1`;
    assert.equal(Buffer.byteLength(key), 31);
    assert.equal(Buffer.byteLength(row), 62);
    const t = scratchDemoText({ key, row });
    for (const part of [
      'codescout created a scratch box for you, for your plans, todos, notes, frictions and residuals:',
      '$ codescout box scratch add --kind plan --title "Plan of this session"',
      `\n${key}\n`,
      '$ codescout box scratch list',
      `\n${row}\n`,
      'codescout box scratch close',
      'Before your final answer, run `codescout box scratch add --kind residual --title T` once for each step of your task that you leave undone; the next session reads it.',
      `Then run \`codescout box scratch close ${key} done\`.`,
      '--kind residual',
      'next session',
      'The box is kept 14 days after the session stops.',
      'Finish each open entry, or hand it to a box with better context: `codescout box scratch promote <entry> --to <box>/<collection>`.',
      'promoted by the next `codescout box` in the main checkout',
      'A lesson or friction that must outlive this box belongs in its proper place: `codescout box` lists the boxes and what each takes.',
      'friction',
    ]) {
      assert.ok(t.includes(part), part);
    }
    assert.ok(t.indexOf('--kind residual --title T') < t.indexOf(`scratch close ${key} done`), 'the residual step comes before the close step');
    assert.ok(!t.includes('Files go in the scratchpad dir'));
    // A scratch box is one collection and its name is reserved: the binary refuses an own collection in it.
    assert.ok(!/own collection/i.test(t), 'no promise of own collections');
    assert.ok(Buffer.byteLength(t) <= 1300, `${Buffer.byteLength(t)} bytes`);
  },
  fallback_text_names_the_kinds_the_step_and_the_expiry_within_770_bytes() {
    const t = SCRATCH_SESSION_TEXT;
    assert.ok(t.includes('--kind note|todo|question|ruling|plan|friction|residual --title T'));
    assert.ok(t.includes('before your final answer'));
    assert.ok(t.includes('14 days'));
    assert.ok(!t.includes('Files go in the scratchpad dir'));
    assert.ok(!t.includes('tell the operator'));
    assert.ok(!t.includes('exists') || t.includes('if a target exists'));
    assert.ok(!/your plan|the plan/.test(t), 'no claim that a plan exists');
    assert.ok(Buffer.byteLength(t) <= 770, `${Buffer.byteLength(t)} bytes`);
  },
  session_text_follows_the_count_and_the_source() {
    assert.equal(scratchSessionText(null, 'startup'), '');
    assert.equal(scratchSessionText(0, 'startup'), SCRATCH_SESSION_TEXT);
    assert.equal(scratchSessionText(3, 'startup'), SCRATCH_SESSION_TEXT);
    assert.equal(scratchSessionText(0, 'compact'), SCRATCH_SESSION_TEXT);
    assert.equal(
      scratchSessionText(3, 'resume'),
      SCRATCH_SESSION_TEXT + "\nThis session's scratch box has 3 open entries: `codescout box scratch list`.",
    );
    assert.ok(scratchSessionText(1, 'compact').endsWith("This session's scratch box has 1 open entry: `codescout box scratch list`."));
    assert.ok(SCRATCH_SESSION_TEXT.startsWith('Scratch box: a note this session needs later and git must not hold'));
    assert.ok(SCRATCH_SESSION_TEXT.endsWith('moves what lasts.'));
  },
  session_text_teaches_the_seven_kinds_the_expiry_and_the_end_of_work_duty() {
    const t = SCRATCH_SESSION_TEXT;
    assert.ok(t.includes('`codescout box scratch add --kind note|todo|question|ruling|plan|friction|residual --title T`'));
    for (const kind of ['note', 'todo', 'question', 'ruling', 'plan', 'friction', 'residual']) {
      assert.ok(t.includes(kind), kind);
    }
    // Instructions tied to a step of the task, not bare facts.
    assert.ok(t.includes('File a `plan` when you plan'));
    assert.ok(t.includes('a `friction` when a call cost you a turn'));
    assert.ok(t.includes('File each step you leave undone as a `residual` before your final answer; the next session reads it.'));
    assert.ok(t.includes('14 days after the session stops'));
    assert.ok(
      t.includes(
        '`friction` and `residual` entries left open are promoted by the next `codescout box` in the main checkout, an hour after the last write, if a target exists;',
      ),
    );
    assert.ok(!t.includes('When you have no work left'));
    assert.ok(Buffer.byteLength(t) <= 770, `${Buffer.byteLength(t)} bytes`);
  },
  subagent_line_only_above_zero() {
    assert.equal(scratchSubagentLine(null), '');
    assert.equal(scratchSubagentLine(0), '');
    assert.equal(
      scratchSubagentLine(2),
      "Before anything else, run `codescout box scratch list`: the parent session's scratch box has 2 open entries (its notes, todos, questions, rulings, plans, frictions and residuals); a ruling is a rule the parent fixed for this project. When you finish a listed todo, run `codescout box scratch close <entry> done`; a ruling stays open. When you meet something the parent or the next session must decide, run `codescout box scratch add --kind question --title T`.",
    );
    assert.ok(scratchSubagentLine(1).includes('has 1 open entry ('));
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
