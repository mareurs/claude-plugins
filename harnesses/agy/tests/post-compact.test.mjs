// The post-compaction block of the agy bridge: agy has no compaction event, so PreInvocation finds a new
// CHECKPOINT row in the transcript. Every test runs the real hook (run.sh) against a fake codescout binary.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendFileSync, chmodSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PLUGIN_DIR = join(HERE, '..', 'codescout-companion');
const CONV = 'ec33ebf9-0cba-4100-8142-c61503f6c587';
const RULES = [{ id: 'C-1', title: 'Rule one', rule: 'Do the thing.' }];

const PLAN = { key: 'p', status: 'open', kind: 'plan', title: 'T', summary: '**Goal**: x' };
const TODO = { key: 't', status: 'open', kind: 'todo', title: 'T', summary: null };
const CLOSED = { key: 'c', status: 'done', kind: 'plan', title: 'T', summary: '**Goal**: y' };

// Rows in the shape agy 1.6.1 writes: compact JSON, one line per step, one step_index per row.
const row = (step_index, source, type, at, content) =>
  JSON.stringify({ step_index, source, type, status: 'DONE', created_at: at, content }) + '\n';
const user = (n, at = '2026-01-01T10:00:00Z') => row(n, 'USER_EXPLICIT', 'USER_INPUT', at, '<USER_REQUEST>\ngo on\n</USER_REQUEST>');
const model = (n, at = '2026-01-01T10:00:01Z', content = 'ok') => row(n, 'MODEL', 'PLANNER_RESPONSE', at, content);
const checkpoint = (n, at) => row(n, 'SYSTEM', 'CHECKPOINT', at, '# Resuming from a compaction\n\nYou are continuing work');

function withSession(run, { entries = [], codescout = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'agy-post-compact-'));
  try {
    const proj = join(dir, 'proj');
    const bin = join(dir, 'bin');
    for (const d of [proj, bin, join(dir, 'home')]) mkdirSync(d, { recursive: true });
    spawnSync('git', ['init', '-q', proj]);
    if (codescout) {
      writeFileSync(join(proj, '.mcp.json'), JSON.stringify({ mcpServers: { codescout: { command: 'codescout', args: ['serve'] } } }));
    }
    writeFileSync(join(dir, 'rules.json'), JSON.stringify(RULES));
    writeFileSync(
      join(bin, 'codescout'),
      `#!/usr/bin/env bash
if [ "$1" = constitution-check ]; then cat "${dir}/rules.json"; exit 0; fi
if [ "$1" = box ] && [ "$4" = scratch ] && [ "$5" = list ]; then
  echo "\${ANTIGRAVITY_AGENT-}|\${ANTIGRAVITY_CONVERSATION_ID-}|\${CLAUDE_CODE_SESSION_ID-}" >> "${dir}/scratch-calls.log"
  echo "$3" >> "${dir}/scratch-roots.log"
  cat "${dir}/scratch.json"; exit 0
fi
exit 101
`,
    );
    chmodSync(join(bin, 'codescout'), 0o755);

    const transcript = join(dir, 'transcript.jsonl');
    const env = { PATH: `${bin}:${process.env.PATH}`, HOME: join(dir, 'home'), XDG_STATE_HOME: join(dir, 'state') };
    const s = {
      dir,
      proj,
      transcript,
      env,
      append: (...rows) => appendFileSync(transcript, rows.join('')),
      scratch: (list) => writeFileSync(join(dir, 'scratch.json'), JSON.stringify({ shown: true, key: 'scratch', entries: list })),
      scratchCalls: () => (existsSync(join(dir, 'scratch-calls.log')) ? readFileSync(join(dir, 'scratch-calls.log'), 'utf8').trim().split('\n') : []),
      scratchRoots: () => readFileSync(join(dir, 'scratch-roots.log'), 'utf8').trim().split('\n'),
      state: (conv = CONV) => JSON.parse(readFileSync(join(dir, 'state', 'codescout-companion', 'agy-checkpoint', `${conv}.json`), 'utf8')),
      constitution: () => JSON.parse(readFileSync(join(proj, '.codescout', 'constitution-seen', `${CONV}.json`), 'utf8')),
      // One PreInvocation. Returns the injected text ('' for none), after a check of the strict output shape.
      fire(payload = {}) {
        const r = spawnSync('./hooks/run.sh', ['pre-invocation'], {
          cwd: PLUGIN_DIR,
          input: JSON.stringify({
            conversationId: CONV, workspacePaths: [proj], cwd: proj, transcriptPath: transcript,
            hookEventName: 'PreInvocation', invocationNum: 0, initialNumSteps: 1, ...payload,
          }),
          encoding: 'utf8',
          env,
        });
        assert.equal(r.status, 0, r.stderr);
        assert.equal(r.stderr, '');
        const out = JSON.parse(r.stdout);
        if (Object.keys(out).length === 0) return '';
        // agy reads this with protojson: one unknown field and it drops the whole output.
        const text = out.injectSteps?.[0]?.systemMessage?.systemMessage;
        assert.deepEqual(out, { injectSteps: [{ systemMessage: { systemMessage: text } }] });
        assert.equal(typeof text, 'string');
        return text;
      },
    };
    s.scratch(entries);
    return run(s);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const isPostCompact = (text) => text.includes('POST-COMPACT');
const SCRATCH_COMMAND = '`codescout box scratch list --full --json`';

test('a conversation without a CHECKPOINT never gets the post-compact block', () => {
  withSession((s) => {
    s.append(user(0));
    assert.equal(s.fire(), 'Constitution rules — must follow no matter what:\n\n[C-1] Rule one\nDo the thing.');
    s.append(model(1), user(2));
    assert.equal(s.fire(), '');
    assert.deepEqual(s.scratchCalls(), [], 'a normal turn does not ask codescout for the box');
    assert.equal(s.constitution().epoch, 0);
  }, { entries: [PLAN] });
});

test('a new CHECKPOINT gives the block once: scratch command first, then the flush, then the rules again', () => {
  withSession((s) => {
    s.append(user(0));
    s.fire();
    s.append(model(1), user(2), checkpoint(3, '2026-01-01T11:00:00Z'), user(4));
    const text = s.fire();
    const at = (part) => {
      const i = text.indexOf(part);
      assert.ok(i >= 0, `missing: ${part}\n${text}`);
      return i;
    };
    assert.ok(at(SCRATCH_COMMAND) < at('"post_compact":true'), text);
    assert.ok(at('"post_compact":true') < at('`codescout box changes`'), text);
    assert.ok(at('`codescout box changes`') < at('[C-1] Rule one'), text);
    assert.ok(text.includes('2 open entries'), `an open plan counts, a closed one does not:\n${text}`);
    assert.ok(at('POST-COMPACT') === 0, text);
    assert.deepEqual(s.scratchCalls(), [`1|${CONV}|`], 'the box is the one of the agy conversation');
    assert.deepEqual(s.constitution(), { epoch: 1, seen_path_rules: [], global_surfaced_epoch: 1 });

    s.append(model(5), user(6));
    assert.equal(s.fire(), '', 'the next call injects nothing');
    assert.equal(s.fire(), '', 'nor does a call with an unchanged transcript');
    assert.equal(s.constitution().epoch, 1);
  }, { entries: [PLAN, TODO, CLOSED] });
});

test('an open plan alone is enough for the scratch command', () => {
  withSession((s) => {
    s.append(user(0));
    s.fire();
    s.append(checkpoint(1, '2026-01-01T11:00:00Z'));
    const text = s.fire();
    assert.ok(text.includes(SCRATCH_COMMAND), text);
    assert.ok(text.includes('1 open entry'), text);
  }, { entries: [PLAN] });
});

test('with nothing open the block carries not one word about the scratch box', () => {
  for (const entries of [[], [CLOSED]]) {
    withSession((s) => {
      s.append(user(0));
      s.fire();
      s.append(checkpoint(1, '2026-01-01T11:00:00Z'));
      const text = s.fire();
      assert.ok(isPostCompact(text), text);
      assert.ok(!text.includes('scratch'), text);
      assert.ok(text.includes('FIRST action'), text);
    }, { entries });
  }
});

test('each later CHECKPOINT gives the block once more', () => {
  withSession((s) => {
    s.append(user(0));
    s.fire();
    s.append(checkpoint(1, '2026-01-01T11:00:00Z'));
    assert.ok(isPostCompact(s.fire()));
    s.append(model(2));
    assert.equal(s.fire(), '');
    s.append(model(3), checkpoint(4, '2026-01-01T12:00:00Z'));
    const second = s.fire();
    assert.ok(isPostCompact(second), second);
    assert.ok(second.includes('[C-1] Rule one'), second);
    assert.equal(s.constitution().epoch, 2);
    assert.equal(s.fire(), '');
  });
});

test('two CHECKPOINTs between two calls give one block', () => {
  withSession((s) => {
    s.append(user(0));
    s.fire();
    s.append(checkpoint(1, '2026-01-01T11:00:00Z'), checkpoint(2, '2026-01-01T11:30:00Z'));
    assert.ok(isPostCompact(s.fire()));
    assert.equal(s.fire(), '');
    assert.equal(s.constitution().epoch, 1);
  });
});

test('first call in a running conversation: a CHECKPOINT the model already answered is old, a later one fires', () => {
  withSession((s) => {
    s.append(user(0), checkpoint(1, '2026-01-01T11:00:00Z'), user(2), model(3), user(4));
    assert.ok(!isPostCompact(s.fire()));
    s.append(checkpoint(5, '2026-01-01T12:00:00Z'));
    assert.ok(isPostCompact(s.fire()));
    assert.equal(s.fire(), '');
  });
});

test('first call in a running conversation: a CHECKPOINT that no model call followed is new', () => {
  withSession((s) => {
    s.append(user(0), model(1), checkpoint(2, '2026-01-01T11:00:00Z'), user(3));
    assert.ok(isPostCompact(s.fire()));
    assert.equal(s.fire(), '');
  });
});

test('text that only talks about a CHECKPOINT row does not fire', () => {
  withSession((s) => {
    s.append(user(0));
    s.fire();
    s.append(
      model(1, undefined, 'grep: {"source":"SYSTEM","type":"CHECKPOINT","status":"DONE"}'),
      JSON.stringify({ step_index: 2, source: 'MODEL', type: 'GENERIC', status: 'DONE', created_at: '2026-01-01T11:00:00Z', args: { type: 'CHECKPOINT' } }) + '\n',
    );
    assert.equal(s.fire(), '');
  });
});

test('a row that is still being written fires when it is complete', () => {
  withSession((s) => {
    s.append(user(0));
    s.fire();
    const line = checkpoint(1, '2026-01-01T11:00:00Z');
    s.append(line.slice(0, 90));
    assert.equal(s.fire(), '');
    s.append(line.slice(90));
    assert.ok(isPostCompact(s.fire()));
    assert.equal(s.fire(), '');
  });
});

test('a transcript that was cut back does not repeat an old CHECKPOINT and still sees a new one', () => {
  withSession((s) => {
    s.append(user(0));
    s.fire();
    s.append(checkpoint(1, '2026-01-01T11:00:00Z'), model(2), checkpoint(3, '2026-01-01T12:00:00Z'), model(4));
    assert.ok(isPostCompact(s.fire()));
    writeFileSync(s.transcript, [user(0), checkpoint(1, '2026-01-01T11:00:00Z'), model(2)].join(''));
    assert.equal(s.fire(), '');
    s.append(checkpoint(3, '2026-01-01T13:00:00Z'));
    assert.ok(isPostCompact(s.fire()));
  });
});

test('a transcript cut back to just after the newest CHECKPOINT does not repeat it', () => {
  withSession((s) => {
    const kept = [user(0), checkpoint(1, '2026-01-01T11:00:00Z'), model(2)];
    s.append(user(0));
    s.fire();
    s.append(...kept.slice(1), model(3));
    assert.ok(isPostCompact(s.fire()));
    s.append(model(4));
    assert.equal(s.fire(), '', 'a turn without a CHECKPOINT keeps the time of the last one');
    writeFileSync(s.transcript, kept.join(''));
    assert.equal(s.fire(), '');
    writeFileSync(s.transcript, kept.slice(0, 2).join(''));
    assert.equal(s.fire(), '', 'nor does a second cut');
  });
});

test('an appended CHECKPOINT is new whatever its time says', () => {
  withSession((s) => {
    s.append(user(0));
    s.fire();
    s.append(checkpoint(1, '2026-01-01T11:00:00Z'), model(2));
    assert.ok(isPostCompact(s.fire()));
    for (const at of ['2026-01-01T11:00:00Z', '2026-01-01T10:59:59Z', undefined]) {
      s.append(checkpoint(3, at), model(4));
      assert.ok(isPostCompact(s.fire()), `created_at ${at}`);
      assert.equal(s.fire(), '');
    }
  });
});

test('a later row that names CHECKPOINT does not hide the real one before it', () => {
  withSession((s) => {
    s.append(user(0));
    s.fire();
    s.append(
      checkpoint(1, '2026-01-01T11:00:00Z'),
      JSON.stringify({ step_index: 2, source: 'MODEL', type: 'GENERIC', status: 'DONE', args: { type: 'CHECKPOINT' } }) + '\n',
    );
    assert.ok(isPostCompact(s.fire()));
  });
});

test('a call reads only what was appended: the saved position is the end of the last whole line', () => {
  withSession((s) => {
    s.append(user(0), model(1, undefined, 'ășț'));
    s.fire();
    s.append(user(2), model(3));
    s.fire();
    const whole = statSync(s.transcript).size;
    assert.equal(s.state().offset, whole);
    s.append('{"step_index":4,"sour');
    s.fire();
    assert.equal(s.state().offset, whole);
    // A CHECKPOINT written over bytes that were read already is not seen, so those bytes are not read again.
    const old = readFileSync(s.transcript);
    const row1 = Buffer.from(checkpoint(0, '2027-01-01T11:00:00Z'));
    writeFileSync(s.transcript, Buffer.concat([row1, Buffer.alloc(old.length - row1.length + 1, '\n')]));
    assert.equal(s.fire(), '');
  });
});

test('two conversations keep their own position', () => {
  withSession((s) => {
    const other = { conversationId: '11111111-2222-4333-8444-555555555555' };
    s.append(user(0));
    s.fire();
    s.fire(other);
    s.append(checkpoint(1, '2026-01-01T11:00:00Z'));
    assert.ok(isPostCompact(s.fire()));
    assert.ok(isPostCompact(s.fire(other)));
  });
});

test('from a subdirectory the block still finds the box of the checkout', () => {
  withSession((s) => {
    const sub = join(s.proj, 'a', 'b');
    mkdirSync(sub, { recursive: true });
    writeFileSync(join(sub, '.mcp.json'), readFileSync(join(s.proj, '.mcp.json')));
    s.append(user(0));
    s.fire({ cwd: sub });
    s.append(checkpoint(1, '2026-01-01T11:00:00Z'));
    assert.ok(s.fire({ cwd: sub }).includes(SCRATCH_COMMAND));
    assert.deepEqual(s.scratchRoots(), [s.proj]);
  }, { entries: [PLAN] });
});

test('a state that cannot be saved does not repeat the block after the model answered', () => {
  withSession((s) => {
    writeFileSync(join(s.dir, 'state'), 'a file where the state directory should be');
    s.append(user(0), checkpoint(1, '2026-01-01T11:00:00Z'), user(2));
    assert.ok(isPostCompact(s.fire()));
    s.append(model(3));
    assert.equal(s.fire(), '');
  });
});

test('no transcript, an unreadable one or a broken state file: no block and valid output', () => {
  withSession((s) => {
    s.fire();
    assert.equal(s.fire({ transcriptPath: undefined }), '');
    assert.equal(s.fire({ transcriptPath: s.dir }), '');
    s.append(user(0), model(1));
    s.fire();
    writeFileSync(join(s.dir, 'state', 'codescout-companion', 'agy-checkpoint', `${CONV}.json`), 'not json');
    assert.equal(s.fire(), '');
    s.append(checkpoint(2, '2026-01-01T11:00:00Z'));
    assert.ok(isPostCompact(s.fire()));
  });
});

test('a project without codescout gets no block', () => {
  withSession((s) => {
    s.append(user(0));
    s.fire();
    s.append(checkpoint(1, '2026-01-01T11:00:00Z'));
    assert.ok(!isPostCompact(s.fire()));
  }, { codescout: false });
});

// The shape agy 1.6.1 writes for a call: `tool_calls` on the PLANNER_RESPONSE row (recorded 2026-12-27).
const opens = (n, path) =>
  JSON.stringify({
    step_index: n, source: 'MODEL', type: 'PLANNER_RESPONSE', status: 'DONE', created_at: '2026-01-01T10:00:01Z',
    tool_calls: [{ name: 'read_file', args: { Path: JSON.stringify(path) } }],
  }) + '\n';
const RECON = 'skills/reconnaissance/SKILL.md';
const RECON_BODY = '# /codescout-companion:reconnaissance';

test('a reconnaissance skill that the model opened comes back after each compaction, whole and once', () => {
  withSession((s) => {
    s.append(user(0), opens(1, `/home/u/.gemini/config/plugins/codescout-companion/${RECON}`), model(2));
    assert.ok(!s.fire().includes(RECON_BODY), 'nothing before a compaction');
    for (const n of [3, 6]) {
      s.append(checkpoint(n, `2026-01-01T1${n}:00:00Z`));
      const text = s.fire();
      assert.ok(isPostCompact(text));
      assert.equal(text.split(RECON_BODY).length, 2);
      assert.ok(!text.includes('description: Use before'), 'without the front matter');
      s.append(model(n + 1));
      assert.ok(!s.fire().includes(RECON_BODY), 'not again before the next compaction');
    }
  });
});

// The user row that agy 1.6.1 writes for a slash command of a plugin skill (recorded 2026-12-27), shortened.
const slash = (n, path) => row(n, 'USER_EXPLICIT', 'USER_INPUT', '2026-01-01T10:00:00Z',
  `<USER_REQUEST>\n/codescout-companion:reconnaissance go\n</USER_REQUEST>\n<ADDITIONAL_METADATA>\n/codescout-companion:reconnaissance is a [Slash Command]:\n<SKILL>The user has explicitly invoked the (codescout-companion:reconnaissance) skill. You must strictly follow the instructions in this skill to process their request. The path to the skill file is:\n${path}\nHere are its contents:\n# Body`);

test('a reconnaissance skill that the user started with a slash command comes back', () => {
  withSession((s) => {
    s.append(slash(0, `/home/u/.gemini/config/plugins/codescout-companion/${RECON}`), model(1), checkpoint(2, '2026-01-01T11:00:00Z'));
    assert.equal(s.fire().split(RECON_BODY).length, 2);
  });
});

test('a reconnaissance skill that was not loaded does not come', () => {
  withSession((s) => {
    s.append(
      user(0),
      opens(1, `/work/claude-plugins/codescout-companion/${RECON}`), // the source file, worked on
      user(2).replace('go on', `read /home/u/.gemini/config/plugins/codescout-companion/${RECON} later`), // only named
      model(2, undefined, `see /home/u/.gemini/config/plugins/codescout-companion/${RECON}`), // only named
      checkpoint(3, '2026-01-01T11:00:00Z'),
    );
    const text = s.fire();
    assert.ok(isPostCompact(text));
    assert.ok(!text.includes(RECON_BODY));
  });
});
