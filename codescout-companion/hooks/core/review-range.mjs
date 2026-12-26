// After `review-package <plan> <base> <head>` (superpowers:subagent-driven-development): say when the
// package holds commits of other sessions. On a checkout that several sessions commit to, a base
// recorded before the dispatch takes in what they committed since, and the range is still valid, so
// nothing else tells. The package holds the full message of each commit, so its text answers: no process.
// A commit is of the session its `Session-Id` trailer names. A commit with no trailer is of an unknown
// session and never counts, so a repository whose hooks write no trailer gets no advisory.
//
// No `node:` import here: the cores run in a Node command hook and in a Claude Code mod.
import { isAbsolute, join } from './io.mjs';

const TOOL = /^(?:Bash|mcp__.*__run_command)$/;
const WROTE = /^wrote (.+): \d+ commit\(s\), \d+ bytes$/gm;
const SHOWN = 5;

/** What the command printed: the record of Bash, or the JSON text block of run_command. */
function stdoutOf(response) {
  if (!Array.isArray(response)) return String(response?.stdout ?? '');
  for (const block of response) {
    try {
      const out = JSON.parse(block.text).stdout;
      if (typeof out === 'string') return out;
    } catch {
      // not the result block
    }
  }
  return '';
}

/** The commits of a package, newest first: `git log --format=medium`, the message indented by 4. */
function commitsOf(text) {
  const start = text.indexOf('\n## Commits\n');
  const end = text.indexOf('\n## Files changed\n', start);
  if (start < 0 || end < 0) return [];
  return text
    .slice(start, end)
    .split(/^commit (?=[0-9a-f]{7,64}\b)/m)
    .slice(1)
    .map((block) => {
      const message = block.split('\n').filter((l) => l.startsWith('    ')).map((l) => l.slice(4).trimEnd());
      const trailers = message.join('\n').trim().split(/\n{2,}/).pop();
      // `<uuid>`, or `<host>:<uuid>` from a host other than Claude Code.
      const session = /^Session-Id: (?:.*:)?([^\s:]+)$/m.exec(trailers)?.[1] ?? null;
      return {
        sha: /^[0-9a-f]+/.exec(block)[0].slice(0, 9),
        subject: message[0] ?? '',
        session,
        merge: /^Merge: /m.test(block),
      };
    });
}

/**
 * @param {object} input the PostToolUse payload (`tool_name`, `tool_input.command`, `tool_response`,
 *   `session_id`, `cwd`)
 * @param {object} io the Io port (core/io.mjs)
 * @returns {Promise<string|null>} the advisory, or null
 */
export async function reviewRangeContext(input, io) {
  if (!TOOL.test(input.tool_name || '')) return null;
  if (!String(input.tool_input?.command ?? '').includes('review-package')) return null;
  const said = [];
  for (const [, path] of stdoutOf(input.tool_response).matchAll(WROTE)) {
    const commits = commitsOf((await io.read(isAbsolute(path) ? path : join(input.cwd || '.', path))) || '');
    // A merge of this session is left out: `<sha>^ <sha>` of it is the whole merged branch.
    const mine = commits.filter((c) => c.session === input.session_id && !c.merge);
    const others = commits.filter((c) => c.session && c.session !== input.session_id);
    if (!mine.length || !others.length) continue;
    const cut = (list, sep) => (list.length > SHOWN ? `${sep}and ${list.length - SHOWN} more` : '');
    const list = others.reverse().slice(0, SHOWN).map((c) => `  ${c.sha} ${c.subject} (session ${c.session.slice(0, 8)})`);
    said.push(
      `[cs-hint] This review package holds commits of other sessions, ${others.length} of ${commits.length}:\n` +
        `${list.join('\n')}${cut(others, '\n  ')}\n` +
        `Yours, oldest first: ${mine.reverse().slice(0, SHOWN).map((c) => c.sha).join(' ')}${cut(mine, ' ')}. To review only the commits of this session, package ` +
        '`<first>^ <last>` for commits in a row and `<sha>^ <sha>` for a single one. Keep this package if the review is of all of them.',
    );
  }
  return said.length ? said.join('\n\n') : null;
}
