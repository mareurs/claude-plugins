// Hot view block for the SessionStart hook: a map of the boxes, then the open entries counted by
// collection and one instruction. All of it comes from one call, `codescout box --project <root>
// --json`; it builds no tracker path and reads no readme. Fails open: any error gives '', never an
// exception.
// Why an instruction and no entry lines (tests/acceptance/scratch-pointer/hotview.py, 54 runs): with a
// ruling's whole title shown in a list, 3 of 6 sessions still changed the code against it; with the
// instruction 6 of 6 and 5 of 6 followed the ruling, and 12 of 12 read a box.
// Spec: docs/superpowers/specs/2026-11-15-session-start-hot-view-design.md
import { codescoutJson } from './lib.mjs';

// The most collections the counts line names, so that the size of the payload does not depend on the
// repository. Claude Code cuts a hook payload of about 10 KB or more to a 2 KB preview.
export const MAX_COLLECTIONS = 8;
export const TIMEOUT_MS = 3000;

// The boxes whose collections the block names first. `runtime` is the box a session reads to decide what to do
// next, and `quality` holds the defects and gaps it may be asked to fix. On 2026-12-17, 66 sessions that got the
// alphabetical pick touched 0% to 5% of the entries it showed, and worked most in `quality/*` and `runtime/*`,
// which it never showed. The collections of any other box follow, the one with most hot entries first.
export const FIRST_BOXES = ['runtime', 'quality'];
// Never named, each a box key or a collection address. The box `codescout` is kept by codescout's own skills,
// hooks and schedulers (recon, hygiene, pika, miner, ...), without the agent. `knowledge/horizon` looks ahead and a
// session reads it on purpose. `quality/bugs` is long and mostly stale, and a session opens it when it files or fixes
// a bug: no session of 2026-12-02 to 2026-12-17 touched an entry that this block showed from it.
// `runtime/context-migration` is the log of a finished migration. `runtime/work-streams` holds status records that
// nobody keeps up (STALE for 18 to 27 days on 2026-12-17). The block is for what a session should act on at its
// start: `runtime/residuals` stays. A collection that no longer runs should be closed, not skipped here.
export const SKIPPED = ['codescout', 'knowledge/horizon', 'quality/bugs', 'runtime/context-migration', 'runtime/work-streams'];

// Both strings are the measured ones (COUNTS and INSTRUCTION of hotview.py): a change of a word needs a new run.
// `--meaning` since 2026-12-28: with it 8 of 8 runs searched by meaning, on requests whose record uses other words
// (prompt-engineering/scenarios/unsaid-target, round 4).
const COUNTS = 'OPEN ENTRIES (`codescout box <name>` lists one collection):';
const INSTRUCTION = 'Before your first change, run `codescout box find --meaning "<the thing you change>"`: what is filed about it (a decision, a ruling, a fix that was tried) decides the change. Before you report or pick open work, read the collections above. An entry about something else is not your task.';
// The map: one line per box. A box's summary is cut at the length `codescout box` cuts it at.
export const MAX_MAP_BOXES = 16;
export const MAX_SUMMARY_CHARS = 100;
const MAP_HEADER = 'BOXES (what each takes; `codescout box <box>` lists its collections, `codescout box find <text>` searches all):';

// The names of the collections the block may count, ranked (see `rank`): every item of `collections` in
// `codescout box --project <root> --json` whose `hot_cap` is a number and that has no
// `problem`. `address` is the name once codescout groups collections into boxes, else `key`.
// Any other answer selects nothing: no binary, a timeout, a failed call, an old binary whose
// items have no `hot_cap`, and the old-layout refusal `{"done":false,...}` a repository
// gets before `codescout box migrate`.
// The root view: one call, `codescout box --project <root> --json`. SessionStart asks it once and hands the
// answer to every reader (this hot view, the scratch box pointer): `answer` below is that answer, `null` for a
// call that failed, `undefined` for "ask here".
export function fetchRootView(root, binary, timeoutMs = TIMEOUT_MS, env = undefined) {
  return codescoutJson(binary, ['box', '--project', root, '--json'], timeoutMs, env);
}

export function findHotCollections(root, binary, timeoutMs = TIMEOUT_MS, answer = undefined) {
  if (answer === undefined) answer = fetchRootView(root, binary, timeoutMs);
  const items = Array.isArray(answer?.collections) ? answer.collections : [];
  const ranked = new Map();
  for (const item of items) {
    if (!item || typeof item.hot_cap !== 'number' || item.problem) continue;
    const name = item.address ?? item.key;
    if (typeof name !== 'string' || !name || ranked.has(name)) continue;
    const box = typeof item.box === 'string' ? item.box : name.split('/')[0];
    if (SKIPPED.includes(box) || SKIPPED.includes(name)) continue;
    const first = FIRST_BOXES.indexOf(box);
    ranked.set(name, { name, first: first < 0 ? FIRST_BOXES.length : first, hot: typeof item.hot === 'number' ? item.hot : 0 });
  }
  // The box of FIRST_BOXES order, then the most hot entries, then the name, so the answer is the same on every call.
  const rank = (a, b) => a.first - b.first || b.hot - a.hot || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
  return [...ranked.values()].sort(rank).map((r) => r.name);
}

// `key: what it takes` for each item of `boxes` in the root view, so that a session knows where a
// record belongs before its first box call. An answer without `boxes` (an old binary, a failed
// call) gives no map.
function boxMap(answer) {
  const boxes = (Array.isArray(answer?.boxes) ? answer.boxes : []).filter((b) => typeof b?.key === 'string' && b.key);
  if (boxes.length === 0) return '';
  const lines = boxes.slice(0, MAX_MAP_BOXES).map((b) => {
    const summary = Array.from(typeof b.summary === 'string' ? b.summary.replace(/\s+/g, ' ').trim() : '');
    if (summary.length === 0) return `  ${b.key}`;
    const cut = summary.length > MAX_SUMMARY_CHARS;
    return `  ${b.key}: ${cut ? summary.slice(0, MAX_SUMMARY_CHARS - 1).join('') + '…' : summary.join('')}`;
  });
  if (boxes.length > MAX_MAP_BOXES) lines.push(`  and ${boxes.length - MAX_MAP_BOXES} more: \`codescout box\``);
  return [MAP_HEADER, ...lines].join('\n') + '\n\n';
}

export function hotViewBlock({ root, binary, timeoutMs = TIMEOUT_MS, answer = undefined }) {
  try {
    if (answer === undefined) answer = fetchRootView(root, binary, timeoutMs);
    const map = boxMap(answer);
    const hotOf = (name) => answer.collections.find((c) => (c?.address ?? c?.key) === name)?.hot;
    const open = findHotCollections(root, binary, timeoutMs, answer)
      .map((name) => ({ name, hot: hotOf(name) }))
      .filter(({ hot }) => typeof hot === 'number' && hot > 0);
    if (open.length === 0) return map;
    const named = open.slice(0, MAX_COLLECTIONS).map(({ name, hot }) => `${name} ${hot}`).join(', ');
    const more = open.length > MAX_COLLECTIONS ? `, and ${open.length - MAX_COLLECTIONS} more (\`codescout box\`)` : '';
    return `${map}${COUNTS} ${named}${more}.\n${INSTRUCTION}\n\n`;
  } catch {
    return '';
  }
}
