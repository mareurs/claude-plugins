// Finds a new compaction in an agy transcript. agy has no compaction event: it appends a CHECKPOINT row to
// the JSONL file at `transcriptPath`, one line per step, and earlier rows stay (agy 1.6.1).
//
// PreInvocation runs before every model call, so a call reads only what was appended since the last one. This
// file imports nothing from codescout-companion's lib.mjs, whose import alone costs about 20 ms.
import { closeSync, fstatSync, mkdirSync, openSync, readFileSync, readSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join } from 'node:path';

const NEWLINE = 10;
// A quoted value: the same word inside a JSON string ends in `\"` and does not match.
const NEEDLE = '"CHECKPOINT"';

// <state home>/codescout-companion/agy-checkpoint/<conversation>.json: { offset, at }. `offset` is the end of the
// last whole line read, `at` the latest time (ms) of a CHECKPOINT seen, 0 for none.
function stateFile(conversationId, env) {
  const xdg = env.XDG_STATE_HOME;
  const base = xdg && isAbsolute(xdg) ? xdg : join(env.HOME || homedir(), '.local', 'state');
  return join(base, 'codescout-companion', 'agy-checkpoint', `${conversationId.replace(/[^A-Za-z0-9_-]/g, '_')}.json`);
}

function readState(file) {
  try {
    const s = JSON.parse(readFileSync(file, 'utf8'));
    return Number.isInteger(s?.offset) && s.offset >= 0 && Number.isFinite(s.at) ? s : null;
  } catch {
    return null;
  }
}

function saveState(file, state) {
  try {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

// The bytes from `offset` to the end, or the whole file when it is shorter than `offset` (it was cut back).
function readFrom(path, offset) {
  const fd = openSync(path, 'r');
  try {
    const { size } = fstatSync(fd);
    const start = size < offset ? 0 : offset;
    const buf = Buffer.alloc(size - start);
    let got = 0;
    while (got < buf.length) {
      const n = readSync(fd, buf, got, buf.length - got, start + got);
      if (n === 0) break;
      got += n;
    }
    return { start, buf: buf.subarray(0, got) };
  } finally {
    closeSync(fd);
  }
}

function parseRow(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// The newest CHECKPOINT row in `buf` (whole lines): its time, and whether a model row follows it.
function newestCheckpoint(buf) {
  let from = buf.length;
  while (from > 0) {
    const hit = buf.lastIndexOf(NEEDLE, from - 1);
    if (hit < 0) return null;
    const lineStart = buf.lastIndexOf(NEWLINE, hit) + 1;
    const lineEnd = buf.indexOf(NEWLINE, hit);
    const row = parseRow(buf.toString('utf8', lineStart, lineEnd));
    if (row?.type === 'CHECKPOINT') {
      const answered = buf.toString('utf8', lineEnd).split('\n').some((line) => parseRow(line)?.source === 'MODEL');
      return { at: Date.parse(row.created_at) || 0, answered };
    }
    from = lineStart;
  }
  return null;
}

/**
 * Whether this conversation loaded a codescout-companion skill: the model opened its installed file, or the user
 * started it as `/codescout-companion:<skill>`, which agy expands into the user row with the path above the text.
 * Reads the whole transcript, so it is for the call after a compaction only. The `plugins/` directory tells the
 * installed file from the source file.
 */
export function loadedSkill(transcriptPath, skill) {
  const file = `/plugins/codescout-companion/skills/${skill}/SKILL.md`;
  return readFileSync(transcriptPath, 'utf8')
    .split('\n')
    .some((line) => {
      if (!line.includes(file)) return false;
      const row = parseRow(line);
      if (JSON.stringify(row?.tool_calls ?? '').includes(file)) return true;
      const [, path = ''] = (row?.type === 'USER_INPUT' && /<SKILL>[^\n]*The path to the skill file is:\n([^\n]+)/.exec(row.content)) || [];
      return path.trim().endsWith(file);
    });
}

/**
 * True once per new compaction of the conversation, false on every other call and on every error.
 *
 * With no saved state (the first call of a conversation, or a state that cannot be saved) a CHECKPOINT counts as
 * new only while no model row follows it: an older one is history that the session has already worked past.
 */
export function takeNewCheckpoint({ conversationId, transcriptPath, env = process.env }) {
  if (typeof conversationId !== 'string' || !conversationId) return false;
  if (typeof transcriptPath !== 'string' || !transcriptPath) return false;
  try {
    const file = stateFile(conversationId, env);
    const state = readState(file);
    const { start, buf } = readFrom(transcriptPath, state?.offset ?? 0);
    if (state && start === state.offset && buf.length === 0) return false;

    // A line that is still being written waits for the next call.
    const whole = buf.subarray(0, buf.lastIndexOf(NEWLINE) + 1);
    const found = newestCheckpoint(whole);
    const seen = state?.at ?? 0;
    // An appended row is new by its position. Only a file that was cut back, and so is read again from its start,
    // needs the time to tell a new row from one seen before.
    const isNew = found !== null && (state === null || start === state.offset || found.at > seen);
    // Saved before the block is built, so a hook that agy stops at its timeout does not repeat it.
    const saved = saveState(file, { offset: start + whole.length, at: Math.max(seen, found?.at ?? 0) });
    return isNew && ((state !== null && saved) || !found.answered);
  } catch {
    return false;
  }
}
