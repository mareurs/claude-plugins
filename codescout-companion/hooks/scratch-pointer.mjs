// The scratch box pointer: teaches a session `codescout box scratch`, and tells a subagent when its
// parent's scratch box holds open entries. Spec:
// docs/superpowers/specs/2026-11-29-scratch-box-pointer-design.md
//
// The gate is one call, `codescout box --project <root> scratch list --json`, with the session id in
// the child's environment. Not `--session <id>`: that addresses another session's box, and a missing
// box of another session is refused, so a fresh session (no box yet) would never be taught. Without
// it, a missing own box answers `{"shown":true,"entries":[]}`. The texts hold only counts, so the payload does
// not grow with what a user wrote.
import { codescoutJson, isAgyHost } from './lib.mjs';

// The one start text: the plan with its body before the first change of every task, what to file on the way and
// at the end, the kinds, the expiry. The hook files no plan of its own. Runs that saved a plan before their first change, on the
// task that all three texts got: 6 of 6 with this text, 6 of 6 with an empty plan to fill in, 0 of 6 with an empty plan and
// only a request to close it. Over all four tasks 23 of 24 and 24 of 24 for the first two (sonnet 5.6, 2026-12-23,
// tests/acceptance/scratch-pointer/plan.py). A change of a word here needs a new run.
export const SCRATCH_SESSION_TEXT = [
  'Scratch box: this session\'s own notes, outside git. Your first `add` makes it.',
  'At the start of every task, before your first change, file your plan with its body: `codescout box scratch add --kind plan --title T --text body -` (body on stdin): **Goal** in the operator\'s words and **Done when**; two lines are enough for a small task. A larger one adds **Steps**, or the path of the plan file that holds them. When you find something and leave it, file it at once as a `residual`, or as a `question` if the operator must decide. After a compaction this box is what you have left. When "Done when" holds, run `codescout box scratch close <entry> done`; a new task gets a new plan.',
  'Before your final answer, run `codescout box scratch add --kind residual --title T` once for each step of your task that you leave undone; the next session reads it.',
  'Kinds: note|todo|question|ruling|plan|friction|residual. File a `friction` when a call cost you a turn.',
  'Entries are kept 14 days after the session stops. `codescout box scratch promote <entry> --to <box>/<collection>` moves what lasts; the next `codescout box` in the main checkout promotes open `friction`, `residual`, `question` and `ruling` entries if a target exists.',
].join('\n');

const entries = (n) => `${n} open ${n === 1 ? 'entry' : 'entries'}`;

// codescout's Session::from_env gives no session when both variables are set, so the child gets one.
// Under agy the hook child names the agy conversation, the variable that codescout reads in the shell of
// an agy agent (with ANTIGRAVITY_AGENT=1): any other id names a box that the agent's bare
// `codescout box scratch` never opens. The agy bridge marks its hook children with CS_COMPANION_HARNESS=agy.
export function scratchChildEnv(baseEnv, sessionId, codex) {
  const env = { ...baseEnv };
  delete env.CLAUDE_CODE_SESSION_ID;
  delete env.CODEX_SESSION_ID;
  if (isAgyHost(env)) {
    delete env.ANTIGRAVITY_SOURCE_METADATA;
    env.ANTIGRAVITY_AGENT = '1';
    env.ANTIGRAVITY_CONVERSATION_ID = sessionId;
    return env;
  }
  env[codex ? 'CODEX_SESSION_ID' : 'CLAUDE_CODE_SESSION_ID'] = sessionId;
  return env;
}

// How many open entries the session's own scratch box holds, or null when the gate is shut: no root,
// binary or session id, a binary without the verb, a refusal, a timeout, or an answer of another shape.
// Entries of kind `plan` are left out (the sweep of the binary leaves them out too): a plan is for the
// session that wrote it. `plans: true` counts them, for a text to that session. `forSubagent: true` counts only the
// kinds that a subagent can act on: a friction or a residual of the parent is work that the subagent must not start.
const SUBAGENT_KINDS = ['todo', 'question', 'ruling'];
export function scratchOpenCount({ root, binary, sessionId, codex, plans = false, forSubagent = false, timeoutMs = 3000, env = process.env }) {
  if (!root || !binary || !sessionId) return null;
  const answer = codescoutJson(binary, ['box', '--project', root, 'scratch', 'list', '--json'], timeoutMs, scratchChildEnv(env, sessionId, codex));
  if (answer?.shown !== true || !Array.isArray(answer.entries)) return null;
  return answer.entries.filter((e) => e?.status === 'open' && (forSubagent ? SUBAGENT_KINDS.includes(e.kind) : plans || e.kind !== 'plan')).length;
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
// Two steps, because a session that changes something tells nobody "what is still open": with that step alone
// 0 of 6 looked before a fix and all 6 made a change a filed ruling forbade. The last sentence is what made them
// follow the ruling (6 of 6; a pointer alone: found 6 of 6, followed 0 of 6) and leave an unrelated todo alone
// (6 of 6). Result K of the spec; tests/acceptance/scratch-pointer/kinds.py. A change of a word needs a new run.
export function scratchEarlierLine(count) {
  if (!count) return '';
  return `Earlier sessions left ${entries(count).replace(' open', ' open scratch')} in this repository. Before your first change, and before you tell the operator what is still open, run \`codescout box\`: it lists them, and \`codescout box scratch --session <id> list\` shows one. What is filed there about the thing you change (a ruling, a decision, a fix that was tried) decides the change; an entry about something else is not your task.`;
}

// The main session's text: the teaching line whenever the gate is open, and after a resume or a
// compaction the count of the entries it left open.
export function scratchSessionText(count, source, codexSessionId) {
  if (count === null || count === undefined) return '';
  const instructions = /^[\w-]+$/.test(codexSessionId || '')
    ? "Run the scratch commands below through Codescout `run_command` to carry this session's ID. " +
      `In a native shell, set \`CODEX_SESSION_ID\` to \`${codexSessionId}\` for the command.\n`
    : '';
  const start = instructions + SCRATCH_SESSION_TEXT;
  if (count > 0 && (source === 'resume' || source === 'compact')) {
    return `${start}\nThis session's scratch box has ${entries(count)}: \`codescout box scratch list\`.`;
  }
  return start;
}

// The subagent's line: only when the parent's box holds an open todo, question or ruling, so most subagents pay nothing. The hook
// puts it FIRST in the payload (STEP 0): last in STEP 4 it moved 0 of 17 subagents, first it moved 11 of 12.
// The write sentence (stage C) is the graded string of Result C: close 6 of 6 against 0 of 6, add 1 of 6 against 0 of 6.
export function scratchSubagentLine(count) {
  if (!count) return '';
  return `Before anything else, run \`codescout box scratch list\`: the parent session's scratch box has ${entries(count)} (its todos, questions and rulings); a ruling is a rule the parent fixed for this project. When you finish a listed todo, run \`codescout box scratch close <entry> done\`; a ruling stays open. When you meet something the parent or the next session must decide, run \`codescout box scratch add --kind question --title T\`.`;
}
