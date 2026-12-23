import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, chmodSync, existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import {
  SCRATCH_SESSION_TEXT,
  scratchChildEnv,
  scratchCompactStep,
  scratchEarlierCount,
  scratchEarlierLine,
  scratchOpen,
  scratchOpenCount,
  scratchSessionText,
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
# Two call shapes are part of the contract: box --project <root> scratch list --json (the gate) and
# box --project <root> --json (the root view). Anything else is a failure.
if [ "$1" = "box" ] && [ "$2" = "--project" ] && [ "$4" = "--json" ] && [ "$#" -eq 4 ]; then
  if [ -f "${dir}/root-exit" ]; then echo 'NOT DONE'; exit "$(cat "${dir}/root-exit")"; fi
  cat "${dir}/root.json"; exit 0
fi
if [ "$1" != "box" ] || [ "$2" != "--project" ] || [ "$4" != "scratch" ] || [ "$5" != "list" ] || [ "$6" != "--json" ] || [ "$#" -ne 6 ]; then exit 101; fi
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
const lines = (dir, f) => (existsSync(join(dir, f)) ? readFileSync(join(dir, f), 'utf8').trim().split('\n') : []);
const state = (root, extra = {}) =>
  scratchOpenCount(scratchOpen({ root, binary: fakeBinary(root), sessionId: 's-1', codex: false, env: { PATH: process.env.PATH }, ...extra }));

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
    assert.deepEqual(state(root, { env: { PATH: process.env.PATH, CODEX_SESSION_ID: 'stale' } }), 2);
    assert.deepEqual(lines(root, 'calls.log'), [`box --project ${root} scratch list --json`]);
    assert.deepEqual(lines(root, 'env.log'), ['s-1|']);
  },
  a_missing_box_does_not_exist() {
    const root = mkRoot();
    answer(root, { shown: true, key: 'scratch', entries: [] });
    assert.deepEqual(state(root), 0);
  },
  a_box_with_only_closed_entries_exists_with_nothing_open() {
    const root = mkRoot();
    answer(root, { shown: true, key: 'scratch', entries: [{ status: 'done', kind: 'plan' }, { status: 'dropped', kind: 'todo' }] });
    assert.deepEqual(state(root), 0);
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
    assert.deepEqual(state(root), 0);
    answer(root, { shown: true, key: 'scratch', entries: [{ kind: 'plan', status: 'open' }, { kind: 'todo', status: 'open' }] });
    assert.deepEqual(state(root), 1);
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
    assert.ok(scratchSessionText(1, 'resume').endsWith("This session's scratch box has 1 open entry: `codescout box scratch list`."));
    assert.equal(scratchSessionText(3, 'compact'), SCRATCH_SESSION_TEXT);
  },
  start_text_asks_for_a_plan_with_its_body_before_the_first_change_of_every_task() {
    const t = SCRATCH_SESSION_TEXT;
    for (const part of [
      'At the start of every task, before your first change, file your plan with its body: `codescout box scratch add --kind plan --title T --text body -` (body on stdin)',
      '**Goal** in the operator\'s words and **Done when**; two lines are enough for a small task.',
      'the path of the plan file that holds them',
      'file it at once as a `residual`, or as a `question` if the operator must decide',
      'When "Done when" holds, run `codescout box scratch close <entry> done`; a new task gets a new plan.',
      'Before your final answer, run `codescout box scratch add --kind residual --title T` once for each step of your task that you leave undone; the next session reads it.',
      'Kinds: note|todo|question|ruling|plan|friction|residual.',
      'File a `friction` when a call cost you a turn.',
      'Entries are kept 14 days after the session stops.',
      'if a target exists',
    ]) {
      assert.ok(t.includes(part), part);
    }
    assert.ok(!/empty plan|your plan is/.test(t), 'no claim that a plan exists');
    // The measured string: another one needs a new run of tests/acceptance/scratch-pointer/plan.py.
    assert.equal(createHash('sha256').update(t).digest('hex').slice(0, 16), '5568e8d99af057ac');
    assert.ok(Buffer.byteLength(t) <= 1200, `${Buffer.byteLength(t)} bytes`);
  },
  compact_step_counts_written_plans_and_every_other_open_entry() {
    const plan = (summary) => ({ kind: 'plan', status: 'open', summary });
    const todo = { kind: 'todo', status: 'open', summary: null };
    for (const nothing of [null, [], [plan(null)]]) assert.equal(scratchCompactStep(nothing), '', JSON.stringify(nothing));
    assert.ok(scratchCompactStep([plan('**Goal:** x')]).includes('It prints the 1 open entry this session wrote'));
    const t = scratchCompactStep([plan('**Goal:** x'), plan(null), todo]);
    assert.ok(t.startsWith('→ FIRST, before you continue the task, run `codescout box scratch list --full --json`. It prints the 2 open entries this session wrote'));
    for (const part of [
      "The operator's latest message outranks it; git outranks its status lines.",
      '`codescout box scratch edit <entry> --old T --new T`',
      '(`close <entry> dropped`)',
      '(`close <entry> done`)',
    ]) {
      assert.ok(t.includes(part), part);
    }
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
