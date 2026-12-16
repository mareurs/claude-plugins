// The scratch box pointer: teaches a session `codescout box scratch`, and tells a subagent when its
// parent's scratch box holds open entries. Spec:
// docs/superpowers/specs/2026-11-29-scratch-box-pointer-design.md
//
// The gate is one call, `codescout box --project <root> scratch list --all --json`, with the session id in
// the child's environment. Not `--session <id>`: that addresses another session's box, and a missing
// box of another session is refused, so a fresh session (no box yet) would never be taught. Without
// it, a missing own box answers `{"shown":true,"entries":[]}`, and `--all` keeps that apart from a box whose
// entries are all closed. The texts hold only counts, except the demo: its key
// and row are those of the plan the hook itself filed, so the payload does not grow with what a user wrote.
import { codescoutJson, codescoutText } from './lib.mjs';

// The prose text: the seven kinds, the step before the final answer, the expiry. It is what a session
// sees when the seed does not run (the box exists already) or fails.
export const SCRATCH_SESSION_TEXT =
  'Scratch box: a note this session needs later and git must not hold goes in `codescout box scratch add --kind note|todo|question|ruling|plan|friction|residual --title T`. File a `plan` when you plan, a `friction` when a call cost you a turn. File each step you leave undone as a `residual` before your final answer; the next session reads it. Entries expire 14 days after the session stops; `friction` and `residual` entries left open are promoted by the next `codescout box` in the main checkout, an hour after the last write, if a target exists; `codescout box scratch promote <entry> --to <box>/<collection>` moves what lasts.';

// The title of the entry the start hook files. The binary's sweep ignores `plan` entries.
export const SCRATCH_SEED_TITLE = 'Plan of this session';

const entries = (n) => `${n} open ${n === 1 ? 'entry' : 'entries'}`;

// codescout's Session::from_env gives no session when both variables are set, so the child gets one.
// Under agy the hook child names the agy conversation, the variable that codescout reads in the shell of
// an agy agent (with ANTIGRAVITY_AGENT=1): a box seeded under any other id is one that the agent's bare
// `codescout box scratch` never opens. The agy bridge marks its hook children with CS_COMPANION_HARNESS=agy.
export function scratchChildEnv(baseEnv, sessionId, codex) {
  const env = { ...baseEnv };
  delete env.CLAUDE_CODE_SESSION_ID;
  delete env.CODEX_SESSION_ID;
  if (env.CS_COMPANION_HARNESS === 'agy') {
    delete env.ANTIGRAVITY_SOURCE_METADATA;
    env.ANTIGRAVITY_AGENT = '1';
    env.ANTIGRAVITY_CONVERSATION_ID = sessionId;
    return env;
  }
  env[codex ? 'CODEX_SESSION_ID' : 'CLAUDE_CODE_SESSION_ID'] = sessionId;
  return env;
}

// What the session's own scratch box holds, `{exists, open}`, or null when the gate is shut: no root,
// binary or session id, a binary without the verb, a refusal, a timeout, or an answer of another shape.
// `exists` is true when the box holds any entry, open or closed. `open` leaves out entries of kind `plan`
// (the sweep of the binary ignores them too), so the plan the hook seeds adds no line for a subagent and
// none after a resume.
export function scratchState({ root, binary, sessionId, codex, timeoutMs = 3000, env = process.env }) {
  if (!root || !binary || !sessionId) return null;
  const answer = codescoutJson(binary, ['box', '--project', root, 'scratch', 'list', '--all', '--json'], timeoutMs, scratchChildEnv(env, sessionId, codex));
  if (answer?.shown !== true || !Array.isArray(answer.entries)) return null;
  return { exists: answer.entries.length > 0, open: answer.entries.filter((e) => e?.status === 'open' && e.kind !== 'plan').length };
}

// True when the start hook files the plan: the session has no box, whatever the source of its start.
// `state` is `scratchState`: null (gate shut) is no.
export function scratchSeedDue(state) {
  return state?.exists === false;
}

// Files the plan and lists the box: `scratch add --kind plan --title <SCRATCH_SEED_TITLE>`, then `scratch list`, each with
// the session id in the environment. `key` is the first line `add` prints, `row` the first line `list` prints
// (the note about the new box and the footer are dropped). Null when either call fails or prints nothing: an old
// binary refuses `--kind plan`, and the caller then shows the prose text and tries nothing else.
export function scratchSeed({ root, binary, sessionId, codex, timeoutMs = 3000, env = process.env }) {
  if (!root || !binary || !sessionId) return null;
  const childEnv = scratchChildEnv(env, sessionId, codex);
  const first = (text) => text?.split('\n').map((l) => l.trim()).find((l) => l) ?? null;
  const key = first(codescoutText(binary, ['box', '--project', root, 'scratch', 'add', '--kind', 'plan', '--title', SCRATCH_SEED_TITLE], timeoutMs, childEnv));
  if (!key) return null;
  const row = first(codescoutText(binary, ['box', '--project', root, 'scratch', 'list'], timeoutMs, childEnv));
  return row ? { key, row } : null;
}

// The demo: the commands the hook ran with their real output, then the rules. It replaces the prose text.
export function scratchDemoText({ key, row }) {
  return `codescout created a scratch box for you, for your plans, todos, notes, frictions and residuals:
$ codescout box scratch add --kind plan --title "${SCRATCH_SEED_TITLE}"
${key}
$ codescout box scratch list
${row}
Before your final answer, run \`codescout box scratch add --kind residual --title T\` once for each step of your task that you leave undone; the next session reads it. Then run \`codescout box scratch close ${key} done\`. Kinds: note|todo|question|ruling|plan|friction|residual. File a \`friction\` when a call cost you a turn.
The box is kept 14 days after the session stops. Finish each open entry, or hand it to a box with better context: \`codescout box scratch promote <entry> --to <box>/<collection>\`. Open \`friction\` and \`residual\` entries are promoted by the next \`codescout box\` in the main checkout. A lesson or friction that must outlive this box belongs in its proper place: \`codescout box\` lists the boxes and what each takes.`;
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
  return `Earlier sessions left ${entries(count).replace(' open', ' open scratch')} in this repository. Before you tell the operator what is still open, run \`codescout box\`: it lists them, and \`codescout box scratch --session <id> list\` shows one.`;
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
