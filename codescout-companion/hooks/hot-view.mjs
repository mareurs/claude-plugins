// Hot view block for the SessionStart hook: a map of the boxes, then the hot views. Asks
// `codescout box --json` which boxes there are, with what each takes, and which collections
// declare a hot_cap, asks `codescout hot-view <name>` for each, and composes one text block.
// It builds no tracker path and reads no readme; everything comes from the binary. Fails
// open: any error gives '' (or a per-collection "not shown" line), never an exception.
// Spec: docs/superpowers/specs/2026-11-15-session-start-hot-view-design.md
import { spawnSync } from 'node:child_process';
import { codescoutJson } from './lib.mjs';

export const MAX_COLLECTIONS = 8;
export const TIMEOUT_MS = 3000;
// The most bytes of view text one block may carry. Claude Code cuts a hook payload of about
// 10 KB or more to a 2 KB preview, and the head (bootstrap, rules) takes about 2 KB, so the
// views stay under 6 KB and the payload stays inline. The block is also paid for in every session
// start (6,390 bytes measured on 2026-12-03 for two views of 12 entries, 23 of them without a
// flag), so it holds 3 KB: about three views of MAX_ENTRIES entries.
export const MAX_BYTES = 3000;
// The most entry lines of one view. The binary ranks them (revisit due, then stale or suspect, then
// the newest open ones), so the first lines are the ones that want attention. The rest stays one
// call away: `codescout box <name>`.
export const MAX_ENTRIES = 3;

// The boxes whose collections the block asks first. `runtime` is the box a session reads to decide what to do
// next, and `quality` holds the defects and gaps it may be asked to fix. On 2026-12-17, 66 sessions that got the
// alphabetical pick touched 0% to 5% of the entries it showed, and worked most in `quality/*` and `runtime/*`,
// which it never showed. The collections of any other box follow, the one with most hot entries first.
export const FIRST_BOXES = ['runtime', 'quality'];
// Never asked, each a box key or a collection address. The box `codescout` is kept by codescout's own skills,
// hooks and schedulers (recon, hygiene, pika, miner, ...), without the agent. `knowledge/horizon` looks ahead and a
// session reads it on purpose. `quality/bugs` is long and mostly stale, and a session opens it when it files or fixes
// a bug: no session of 2026-12-02 to 2026-12-17 touched an entry that this block showed from it.
// `runtime/context-migration` is the log of a finished migration. `runtime/work-streams` holds status records that
// nobody keeps up (STALE for 18 to 27 days on 2026-12-17). The block is for what a session should act on at its
// start: `runtime/residuals` stays. A collection that no longer runs should be closed, not skipped here.
export const SKIPPED = ['codescout', 'knowledge/horizon', 'quality/bugs', 'runtime/context-migration', 'runtime/work-streams'];

const HEADER = 'HOT VIEW (codescout hot-view; this hook shows collections whose readme declares hot_cap, except codescout/* and the ledgers read on request):';
// The map: one line per box. A box's summary is cut at the length `codescout box` cuts it at.
export const MAX_MAP_BOXES = 16;
export const MAX_SUMMARY_CHARS = 100;
const MAP_HEADER = 'BOXES (what each takes; `codescout box <box>` lists its collections, `codescout box find <text>` searches all):';
const NOT_SHOWN_PREFIX = 'NOT SHOWN — ';
const UNAVAILABLE = 'hot-view unavailable';

// The names to pass to `codescout hot-view`, ranked (see `rank`): every item of `collections` in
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

const SCOPE_MARK = ' Scope: ';
const scopeOf = (text) => {
  const first = text.split('\n', 1)[0];
  const at = first.indexOf(SCOPE_MARK);
  return at < 0 ? '' : first.slice(at + SCOPE_MARK.length);
};
// The scope that at least two of the views state, the most common one; '' when none repeats. The binary writes
// it after the count on the first line of every view, and it is the same text for most collections.
function commonScope(texts) {
  const counts = new Map();
  for (const t of texts) {
    const s = scopeOf(t);
    if (s) counts.set(s, (counts.get(s) ?? 0) + 1);
  }
  let best = '';
  let n = 1;
  for (const [s, c] of counts) if (c > n) [best, n] = [s, c];
  return best;
}
const withoutScope = (text, scope) => {
  const lines = text.split('\n');
  if (scopeOf(text) === scope) lines[0] = lines[0].slice(0, lines[0].indexOf(SCOPE_MARK));
  return lines.join('\n');
};

// -> { kind: 'shown' | 'quiet', text } | { kind: 'not_shown', reason }
function ask(binary, key, root, timeoutMs) {
  if (!binary) return { kind: 'not_shown', reason: UNAVAILABLE };
  const r = spawnSync(binary, ['hot-view', key, '--project', root], {
    encoding: 'utf8',
    timeout: timeoutMs,
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  const out = typeof r.stdout === 'string' ? r.stdout : '';
  if (r.status === 0 && out.trim()) {
    const text = out.trimEnd();
    // Quiet only when the view is the header line alone. Extra lines (entries, a problems line,
    // an unclassified line) carry information and must reach the agent verbatim.
    const lines = text.split('\n');
    return { kind: lines.length === 1 && lines[0].includes(': 0 of ') ? 'quiet' : 'shown', text };
  }
  const first = out.split('\n')[0];
  if (r.status === 2 && first.startsWith(NOT_SHOWN_PREFIX)) {
    return { kind: 'not_shown', reason: first.slice(NOT_SHOWN_PREFIX.length).trim() || UNAVAILABLE };
  }
  return { kind: 'not_shown', reason: UNAVAILABLE };
}

// Keeps the first `maxEntries` entry lines of a view and says how many it cut. Lines that are not
// entries (the header, the hidden-by-hot_cap line, problems) pass untouched.
function clipEntries(text, key, maxEntries) {
  const out = [];
  let seen = 0;
  let cut = 0;
  let at = -1;
  for (const line of text.split('\n')) {
    if (line.startsWith('- [[')) {
      seen += 1;
      if (seen > maxEntries) {
        cut += 1;
        if (at < 0) at = out.length;
        continue;
      }
    }
    out.push(line);
  }
  if (cut > 0) out.splice(at, 0, `(${cut} more not listed; read them with \`codescout box ${key}\`)`);
  return out.join('\n');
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

// A view that would pass `maxBytes` is left out whole and named in one pointer line; the next
// view may still fit. Views come in rank order, so the budget goes to the first ones. A scope that two
// or more views state is written once, before them, and its line counts against the budget. The line says
// "left out of this block" because the budget belongs to the block: a view that fits alone is left
// out when the views before it used the room, and "over the limit" would call its box too big.
export function hotViewBlock({ root, binary, timeoutMs = TIMEOUT_MS, maxCollections = MAX_COLLECTIONS, maxBytes = MAX_BYTES, maxEntries = MAX_ENTRIES, answer = undefined }) {
  try {
    if (answer === undefined) answer = fetchRootView(root, binary, timeoutMs);
    const map = boxMap(answer);
    const keys = findHotCollections(root, binary, timeoutMs, answer);
    if (keys.length === 0) return map;
    const checked = keys.slice(0, maxCollections);
    const rest = keys.slice(maxCollections);
    const views = [];
    const quiet = [];
    const notShown = [];
    const over = [];
    const asked = checked.map((key) => [key, ask(binary, key, root, timeoutMs)]);
    const scope = commonScope(asked.filter(([, a]) => a.kind === 'shown').map(([, a]) => a.text));
    const scopeLine = scope ? `Scope of each view below, unless it states its own: ${scope}` : '';
    let used = scope ? Buffer.byteLength(scopeLine) : 0;
    for (const [key, a] of asked) {
      if (a.kind === 'shown') {
        const text = clipEntries(scope ? withoutScope(a.text, scope) : a.text, key, maxEntries);
        const size = Buffer.byteLength(text);
        if (used + size > maxBytes) {
          over.push(key);
        } else {
          used += size;
          views.push(text);
        }
      } else if (a.kind === 'quiet') quiet.push(key);
      else notShown.push(`${key} (${a.reason})`);
    }
    const lines = [HEADER, ...(scope && views.length ? [scopeLine] : []), ...views];
    if (over.length) lines.push(`left out of this block, which holds ${maxBytes} bytes (read one with \`codescout box <name>\`): ${over.join(', ')}`);
    if (quiet.length) lines.push(`quiet (0 hot): ${quiet.join(', ')}`);
    if (notShown.length) lines.push(`not shown: ${notShown.join('; ')}`);
    if (rest.length) lines.push(`not checked: ${rest.length} more collections (limit ${maxCollections} per session start)`);
    return map + lines.join('\n') + '\n\n';
  } catch {
    return '';
  }
}
