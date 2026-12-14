// The scratch box pointer: teaches a session `codescout box scratch`, and tells a subagent when its
// parent's scratch box holds open entries. Spec:
// docs/superpowers/specs/2026-11-29-scratch-box-pointer-design.md
//
// The gate is one call, `codescout box --project <root> scratch list --json`, with the session id in
// the child's environment. Not `--session <id>`: that addresses another session's box, and a missing
// box of another session is refused, so a fresh session (no box yet) would never be taught. Without
// it, a missing own box answers `{"shown":true,"entries":[]}`. Every text holds only the count, never
// an entry's title or key: the payload must not grow with what a user wrote.
import { codescoutJson } from './lib.mjs';

export const SCRATCH_SESSION_TEXT =
  'Scratch box: a note this session needs later and git must not hold goes in `codescout box scratch add --kind note|todo|question|ruling|plan|friction|residual --title T`. File a `plan` when you plan, a `friction` when a call cost you a turn, a `residual` when you leave work undone. Entries expire 14 days after the session stops; `friction` and `residual` entries left open are promoted by the next `codescout box`; `codescout box scratch promote <entry> --to <box>/<collection>` moves another one that lasts. The harness scratchpad directory is for files. When you have no work left, run `codescout box scratch list`: do, close or promote each open entry; when none is open, tell the operator the session can end and propose it.';

const entries = (n) => `${n} open ${n === 1 ? 'entry' : 'entries'}`;

// codescout's Session::from_env gives no session when both variables are set, so the child gets one.
export function scratchChildEnv(baseEnv, sessionId, codex) {
  const env = { ...baseEnv };
  delete env.CLAUDE_CODE_SESSION_ID;
  delete env.CODEX_SESSION_ID;
  env[codex ? 'CODEX_SESSION_ID' : 'CLAUDE_CODE_SESSION_ID'] = sessionId;
  return env;
}

// The number of open entries in the session's scratch box, or null when the gate is shut: no root,
// binary or session id, a binary without the verb, a refusal, a timeout, or an answer of another shape.
export function scratchOpenCount({ root, binary, sessionId, codex, timeoutMs = 3000, env = process.env }) {
  if (!root || !binary || !sessionId) return null;
  const answer = codescoutJson(binary, ['box', '--project', root, 'scratch', 'list', '--json'], timeoutMs, scratchChildEnv(env, sessionId, codex));
  if (answer?.shown !== true || !Array.isArray(answer.entries)) return null;
  return answer.entries.length;
}

// The number of open entries that OTHER sessions left in their scratch boxes, or null when the call fails:
// no root, binary or session id, a refusal, a timeout, or an answer without a `scratch` array. One call,
// `codescout box --project <root> --json`, unless the caller hands over `answer`: the root view that
// SessionStart already asked for (`null` for a call that failed). Its `scratch` field has one row per session
// whose box holds open entries ({session, open, ...}). This session's own row is left out: its box has its own text.
export function scratchEarlierCount({ root, binary, sessionId, codex, timeoutMs = 3000, env = process.env, answer = undefined }) {
  if (!root || !binary || !sessionId) return null;
  if (answer === undefined) answer = codescoutJson(binary, ['box', '--project', root, '--json'], timeoutMs, scratchChildEnv(env, sessionId, codex));
  if (answer?.shown !== true || !Array.isArray(answer.scratch)) return null;
  return answer.scratch
    .filter((row) => row && row.session !== sessionId)
    .reduce((sum, row) => sum + (Number.isInteger(row.open) ? row.open : 0), 0);
}

// The line for a main session when earlier sessions left open entries. An instruction tied to a step of the
// task, not a fact: the fact ("the next session sees them") moved 0 of 6 fresh sessions; this form is Result R.
export function scratchEarlierLine(count) {
  if (!count) return '';
  return `Earlier sessions left ${entries(count).replace(' open', ' open scratch')} in this repository. Before you tell the operator what is still open, run \`codescout box\`: it lists them by kind (note, todo, question, ruling, plan, friction, residual), and \`codescout box scratch --session <id> list\` shows one.`;
}

// The main session's text: the teaching line whenever the gate is open, and after a resume or a
// compaction the count of the entries it left open.
export function scratchSessionText(count, source) {
  if (count === null || count === undefined) return '';
  if (count > 0 && (source === 'resume' || source === 'compact')) {
    return `${SCRATCH_SESSION_TEXT}\nThis session's scratch box has ${entries(count)}: \`codescout box scratch list\`.`;
  }
  return SCRATCH_SESSION_TEXT;
}

// The subagent's line: only when the parent's box holds open entries, so most subagents pay nothing. The hook
// puts it FIRST in the payload (STEP 0): last in STEP 4 it moved 0 of 17 subagents, first it moved 11 of 12.
// The write sentence (stage C) is the graded string of Result C: close 6 of 6 against 0 of 6, add 1 of 6 against 0 of 6.
export function scratchSubagentLine(count) {
  if (!count) return '';
  return `Before anything else, run \`codescout box scratch list\`: the parent session's scratch box has ${entries(count)} (its notes, todos, questions, rulings, plans, frictions and residuals); a ruling is a rule the parent fixed for this project. When you finish a listed todo, run \`codescout box scratch close <entry> done\`; a ruling stays open. When you meet something the parent or the next session must decide, run \`codescout box scratch add --kind question --title T\`.`;
}
