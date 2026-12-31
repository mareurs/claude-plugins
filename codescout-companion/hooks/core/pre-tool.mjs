// The PreToolUse routing guard and the two Bash guards merged into it, over the io port.
// Port of pre-tool-guard.mjs, git-worktree-guard.mjs and door-shell-guard.mjs (their entry files
// stay thin). Blocks native Bash/Grep/Glob/Read/Edit/Write in favour of codescout tools through a
// deny reason. Exemptions: binary images/PDF, skill payloads, harness tool-results, the session
// scratchpad, and CC config dirs (read-side only). No `node:` import here: the core runs in a Node command hook and in a
// Claude Code mod.
import { isAbsolute, join, splitGlob } from './io.mjs';
import { breakerFile, normalizedToolName, inputPath, callPaths, isCodexHost, gitLayout } from './lib-core.mjs';
import { SOURCE_EXT_PATTERN } from './source-ext.mjs';
import { norm, exemptReason, isSandboxEscalation } from './guard-rules.mjs';

const SOURCE_RE = new RegExp(SOURCE_EXT_PATTERN, 'i');
// From the version of a cargo registry folder on: `wasi-0.11.0+wasi-snapshot-preview1` is crate `wasi`.
const CRATE_VERSION_RE = /-\d+\.\d+\.\d+.*$/;

// ---------------------------------------------------------------------------------------------
// Bash guard 1: worktree-ambiguous git mutations
// ---------------------------------------------------------------------------------------------
// PreToolUse hook — deny worktree-ambiguous git mutations from Bash.
// Port of git-worktree-guard.sh. Each Bash call spawns a fresh shell from CC's
// frozen PWD; a bare destructive git verb lands on whatever branch PWD points
// at, not the worktree the agent thinks they're in. Fires only when the repo
// has ≥2 worktrees (single-worktree carve-out).
//
// Detection is per-COMMAND, not per-string. The four original regexes ran over
// the whole command as one flat blob, which failed in both directions from one
// root: a heredoc body containing `git commit` was blocked (its content is data,
// not syntax), and — worse — any substring matching the `git -C <path> <verb>`
// escape exited the hook 0 for the ENTIRE call, so a bare `git commit` alongside
// it ran unguarded. A mere mention inside an `echo` string was enough to disarm
// the guard. See docs/issues/archive/2026-09-01-worktree-guard-scans-the-whole-command-
// so-a-heredoc-blocks-and-a-mention-disarms.md

// `git -C <cwd> <args...>` through the port: trimmed stdout, or null on error / non-zero exit.
async function git(io, cwd, args) {
  try {
    const r = await io.run(['git', '-C', cwd, ...args]);
    return r && r.exitCode === 0 ? r.stdout.trim() : null;
  } catch {
    return null;
  }
}
// Heredoc bodies are data by definition — drop them before any command test.
// `<<-` permits a tab-indented terminator, so the terminator match is trimmed.
// `<<<` (herestring) is deliberately not matched: `[A-Za-z_]` cannot match `<`.
function stripHeredocs(s) {
  const out = [];
  let term = null;
  for (const line of s.split('\n')) {
    if (term !== null) {
      if (line.trim() === term) term = null; // terminator line, also dropped
      continue;
    }
    out.push(line);
    const m = line.match(/<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1/);
    if (m) term = m[2];
  }
  return out.join('\n');
}

// Quoted spans are DATA, not syntax — the same claim stripHeredocs makes about
// heredoc bodies, and the half it left uncovered. Each COMPLETE '...' or "..."
// span collapses to one inert token, so a `|` inside a regex alternation cannot
// split the command and a verb inside a pattern cannot be read as one.
//
// A TOKEN rather than a deletion, and that is load-bearing: `git -C "<path>"
// commit` and `cd "<path>"` both need the path to survive as a single `\S+`
// word, or EXPLICIT_C and CD_TO_PATH stop matching and the escapes break.
//
// An UNTERMINATED quote is left as ordinary text rather than blanking to
// end-of-string. Blanking would hide a real mutation sitting after a stray
// delimiter, and that is the one direction this guard must never fail in.
function stripQuoted(s) {
  let out = '';
  for (let i = 0; i < s.length; ) {
    const q = s[i];
    if (q === "'" || q === '"') {
      let j = i + 1;
      while (j < s.length && s[j] !== q) j += (q === '"' && s[j] === '\\') ? 2 : 1;
      if (j < s.length) { out += 'Q'; i = j + 1; continue; }
    }
    out += s[i];
    i += 1;
  }
  return out;
}

// Split on shell command separators, keeping the separator that PRECEDED each
// segment. Splitting is naive about every construct EXCEPT quotes and heredocs,
// which are stripped first. The original rationale for being naive about quotes
// too — "a mis-split only ever produces SMALLER segments … it fails toward
// blocking, never toward allowing" — was true as written and still wrong: it
// prices a false refusal at zero, and the mis-split does not merely narrow a
// segment, it MANUFACTURES the end-of-segment boundary TRIGGER requires. See
// docs/issues/2026-09-16-worktree-guard-reads-a-quoted-regex-alternation-as-a-bare-git-verb.md
function segments(s) {
  const parts = [];
  const re = /(\|\||&&|;|\||\n)/;
  let rest = s;
  let sep = '';
  for (;;) {
    const m = rest.match(re);
    if (!m) { parts.push({ sep, text: rest }); return parts; }
    parts.push({ sep, text: rest.slice(0, m.index) });
    sep = m[1];
    rest = rest.slice(m.index + m[1].length);
  }
}

// Destructive git verbs (bare `git checkout <ref>` is read-mostly, skipped).
// Boundary is whitespace-or-end, not \b: a hyphen is a non-word character, so
// \b let `merge-base`/`commit-tree`-style read-only plumbing match a bare verb
// stem and be refused as a destructive mutation.
const TRIGGER = /git\s+(commit|push|reset\s+--hard|rebase|merge|checkout\s+-b)(\s|$)/;
// Allow: explicit `git -C <path> <verb>` — in THIS segment only.
const EXPLICIT_C = /git\s+-C\s+\S+\s+(commit|push|reset|rebase|merge|checkout)\b/;
// Allow: a segment that is exactly `cd <path>`. Quote-naive like the original
// (`cd "/path with space"` is not recognised) — parity, not an improvement.
const CD_TO_PATH = /^\s*cd\s+\S+\s*$/;

// The refusal text. Kept at column 0 so the template adds no indentation to the message.
function worktreeRefusal({ cmd, violating, cwd, wtCount, wtList }) {
  return `⛔ Worktree-ambiguous git mutation. BLOCKED.

Command : ${cmd}
Offender: ${violating}
CC PWD  : ${cwd}
Worktrees (${wtCount}):
${wtList}

A 'cd' from an earlier Bash call may not hold in this one. Bare 'git commit/push/reset/rebase/merge/checkout -b' lands on
whatever branch CC's PWD points at, not the worktree you think you're in.

Fix one of:
  • Use explicit path:      git -C /full/worktree/path commit ...
  • Chain cd in same call:  cd /full/worktree/path && git commit ...
    (not into CC PWD: Claude Code drops that cd before this guard reads the command)

Only the offending command is judged — a heredoc body or a quoted mention of
the escape neither blocks nor disarms this guard.

The carve-out skips single-worktree repos — this only fires when ambiguity
actually exists.`;
}

// A `cd` persists for the remainder of the shell invocation, so it exempts every
// LATER segment — that keeps the documented `cd /p && git commit && git push`
// workaround working, which a strict adjacency rule would have broken. It does
// NOT exempt earlier ones: `git commit && cd /p` really did run the commit in the
// ambiguous cwd.
// The decision as a function, so the pre-tool core can run it. Returns the deny reason, or null to allow.
export async function worktreeDenyReason(input, io) {
  if (!input || (input.tool_name || '') !== 'Bash') return null;
  const cmd = (input.tool_input && input.tool_input.command) || '';
  const cwd = input.cwd || '';
  if (!cmd || !cwd) return null;

  let violating = null;
  let cdApplied = false;
  for (const seg of segments(stripQuoted(stripHeredocs(cmd)))) {
    if (CD_TO_PATH.test(seg.text)) { cdApplied = true; continue; }
    if (!TRIGGER.test(seg.text)) continue;
    if (EXPLICIT_C.test(seg.text)) continue;
    if (cdApplied) continue;
    violating = seg.text.trim();
    break;
  }
  if (!violating) return null;

  // Skip if cwd is not inside a git repo.
  // (`gitLayout` reads .git in place of `git rev-parse --is-inside-work-tree`.)
  if ((await gitLayout(await io.realpath(cwd), io)) === null) return null;

  // Single-worktree carve-out: count `worktree <path>` porcelain lines.
  const porcelain = (await git(io, cwd, ['worktree', 'list', '--porcelain'])) || '';
  const wtCount = (porcelain.match(/^worktree /gm) || []).length;
  if (wtCount < 2) return null;

  const wtList = (await git(io, cwd, ['worktree', 'list'])) || '';
  return worktreeRefusal({ cmd, violating, cwd, wtCount, wtList });
}



// ---------------------------------------------------------------------------------------------
// Bash guard 2: the door-shell hazard
// ---------------------------------------------------------------------------------------------

// PreToolUse hook — refuse a `codescout call` / `codescout box` / `codescout doc create|update`
// Bash command whose text the shell would expand before codescout reads it. The native-Bash
// twin of the gate in codescout's run_command (`door_shell_hazard`, src/util/path_security.rs;
// step 2.6b in src/tools/run_command/inner.rs): same detection, same error and hint text.
//
// The door verbs take a markdown body, and markdown carries backticks and `$`. In an
// unquoted heredoc (`<<EOF`), a double-quoted JSON argument or a double-quoted `--body` the
// shell runs the backticks and expands the `$` before codescout reads a byte, with no report.
//
// Checked, only when the command, without its comments and heredoc bodies, runs `codescout call`,
// `codescout box`, `codescout doc create` or `codescout doc update` at an unquoted position,
// with or without a path prefix:
//   - an unquoted `<<` / `<<-` whose delimiter word, any word, holds no quote and no backslash;
//   - for call and box only: a double-quoted word that starts with `{` and holds an unescaped
//     backtick or `$`;
//   - for doc create|update only: a double-quoted word that directly follows `--body`
//     (`--body "…"` or `--body="…"`, the flag a whole word) and holds an unescaped backtick
//     or `$`.
// Not checked: any other argument (`--project "$PWD"`, `--title "$X"` may expand on purpose),
// `codescout doc get|find|…`, and anything inside single quotes. `<<'EOF'`, `<<"EOF"` and
// `<<\EOF` are safe; `<<<` takes no body; `--body -` and `--body '…'` are safe.
//
// The detection has the rules of the Rust: the two repositories cannot share a file,
// so the table of the Rust unit test is repeated in ../door-shell-guard.test.sh.

// The `<<` or `<<-` operator. A backslash-newline in it is no character at all.
const HEREDOC_OPERATOR = /<(?:\\\n)*<(?:\\\n)*(-?)/y;

// The heredoc that the operator from `at` to `end` opens. The delimiter word runs, as in bash, to an unquoted
// blank, newline or one of `; & | < > ( )`. A quote or a backslash anywhere in it makes the body
// literal. Null: no word follows, as after the `<<` of `<<<`.
function heredocOpener(s, at, end, stripTabs) {
  let i = end;
  while (s[i] === ' ' || s[i] === '\t' || s.startsWith('\\\n', i)) i += s[i] === '\\' ? 2 : 1;
  const from = i;
  let delimiter = '';
  let bare = true;
  while (i < s.length && !/[ \t\n;&|<>()]/.test(s[i])) {
    if (s.startsWith('\\\n', i)) {
      i += 2;
      continue;
    }
    if (s[i] === '$' && /['"]/.test(s.charAt(i + 1))) i += 1;
    const c = s[i];
    if (c === "'" || c === '"') {
      const close = s.indexOf(c, i + 1);
      const last = close === -1 ? s.length : close;
      delimiter += s.slice(i + 1, last);
      bare = false;
      i = last + 1;
    } else if (c === '\\') {
      delimiter += s.charAt(i + 1);
      bare = false;
      i += 2;
    } else {
      delimiter += c;
      i += 1;
    }
  }
  return i === from ? null : { at, end: i, delimiter, bare, stripTabs };
}

// The index after the heredoc body that starts at `i`, terminator line included. The terminator is
// the exact delimiter (`<<-` strips leading tabs). In a bare body a backslash-newline joins two lines
// first. In `$(…)` the `)` may stand on the terminator's line: then the body ends in front of that text.
function heredocEnd(s, i, { delimiter, bare, stripTabs }, inSubstitution) {
  while (i < s.length) {
    let line = '';
    let end;
    for (let from = i; ; from = end + 1) {
      const newline = s.indexOf('\n', from);
      end = newline === -1 ? s.length : newline;
      let text = end;
      while (text > from && s[text - 1] === '\\') text -= 1;
      const joins = bare && newline !== -1 && (end - text) % 2 === 1;
      line += s.slice(from, joins ? end - 1 : end);
      if (!joins) break;
    }
    if (stripTabs) line = line.replace(/^\t+/, '');
    if (line === delimiter) return Math.min(end + 1, s.length);
    if (inSubstitution && line.startsWith(delimiter) && line.includes(')', delimiter.length)) {
      return end - (line.length - delimiter.length);
    }
    i = end + 1;
  }
  return s.length;
}

// For each `(` and each `[` of `s`, the index of the `)` or `]` that balances it, quotes not read. One
// pass, so that a text with many open ones does not make the scan quadratic.
function balancingClosers(s) {
  const closers = new Int32Array(s.length).fill(-1);
  const parens = [];
  const brackets = [];
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (c === '(') parens.push(i);
    else if (c === '[') brackets.push(i);
    else if (c === ')' && parens.length) closers[parens.pop()] = i;
    else if (c === ']' && brackets.length) closers[brackets.pop()] = i;
  }
  return closers;
}

// The index after the arithmetic whose `((` or `[` is at `i`, in a text that ends at `limit`, or null.
// `((` is arithmetic only when the `)` of its inner parenthesis is followed at once by the second one.
function arithmeticEnd(closers, s, i, limit) {
  if (s[i] === '[') return closers[i] >= 0 && closers[i] < limit ? closers[i] + 1 : null;
  if (!s.startsWith('((', i)) return null;
  const outer = closers[i + 1] + 1;
  return outer > 0 && outer < limit && s[outer] === ')' ? outer + 1 : null;
}

// Whether the `[` at `at` opens the subscript of an assignment, `a[1<<2]=x`, in a text that ends at
// `limit`: its `<<` is a shift. Quotes are not read for the `]`, so an odd count of one says it ends later.
// A subscript longer than 200 characters is not looked for, so that the scan stays linear.
function opensSubscript(s, at, limit) {
  let depth = 0;
  for (let close = at; close < limit && close - at <= 200; close += 1) {
    if (s[close] === '[') depth += 1;
    else if (s[close] === ']' && (depth -= 1) === 0) {
      const inner = s.slice(at, close);
      const odd = (quote) => (inner.split(quote).length - 1) % 2 === 1;
      return /^\+?=/.test(s.slice(close + 1, Math.min(close + 3, limit))) && !(odd('"') || odd("'") || inner.includes('\n'));
    }
  }
  return false;
}

// The match of a sticky pattern at `i`, or null.
function matchAt(pattern, s, i) {
  pattern.lastIndex = i;
  return pattern.exec(s);
}

// The name in a `${…}`, its subscript, and an operator that takes a pattern.
const PATTERN_OPERATOR = /[\w@*!]*(?:\[(?:[^[\]]|\[[^\]]*\])*\])?[#%/^,]/y;

// The keywords after which a command, or the keyword that ends one, can stand.
const BEFORE_A_COMMAND = new Set(['if', 'then', 'elif', 'else', 'while', 'until', 'do', '!', '{', 'time', 'coproc', 'fi', '}', 'done', 'esac']);
// What ends a word, quotes not read, and the blank space in front of the next one.
const WORD_END = /[ \t\n;&|()<>]/;
const BLANKS = /[ \t\n\f\r]*/y;

// Reads `s` by the quote rules of bash. Returns
//   text   — `s`, same length, each character of a comment or a heredoc body a space (newlines stay);
//   quoted — per index, whether the character is inside quotes;
//   events — in order, what the shell expands: `{ at, delimiter, bare }` for a heredoc opener,
//            `{ at, open }` for a backtick or a `$` in the double quotes that open at `open`.
// `$(…)`, `<(…)`, `${…}` and backticks start fresh quote rules, also inside double quotes, so an opener in
// `"$(cat <<'EOF'` counts. Arithmetic is skipped: the `<<` of `$((1<<2))` opens nothing.
// The state is that of `scan_shell` in codescout (src/util/path_security.rs): change both together.
// Not read: a delimiter word that holds a `$(…)`, or an escape in quotes; the pattern `b|esac)`; a
// subscript with an escaped bracket or quote, or a nested quote; a shift in a subscript that holds a
// newline or is longer than 200 characters; a `case` after `function f {`, `coproc N {` or `]]`, with a
// `<(…)` as its word, or with a backslash-newline at a keyword.
function readShell(s) {
  const quoted = new Uint8Array(s.length);
  const closers = balancingClosers(s);
  const events = [];
  const blanks = [];
  // A backtick region ends at its closing backtick, even inside an open quote.
  let limit = s.length;
  // The heredocs whose body has not started.
  let pending = [];

  function singleQuotes(i, ansi) {
    const from = i;
    while (i < limit && s[i] !== "'") i += ansi && s[i] === '\\' ? 2 : 1;
    quoted.fill(1, from, i);
    return i + 1;
  }

  function doubleQuotes(open) {
    let i = open + 1;
    while (i < limit && s[i] !== '"') {
      quoted[i] = 1;
      if (s[i] === '\\') {
        quoted[i + 1] = 1;
        i += 2;
      } else if (s[i] === '$' || s[i] === '`') {
        events.push({ at: i, open });
        i = expansion(i, true);
      } else {
        i += 1;
      }
    }
    return i + 1;
  }

  // `i` is at a `$` or a backtick.
  function expansion(i, inDouble) {
    if (s[i] === '`') {
      const outer = limit;
      let close = i + 1;
      while (close < outer && s[close] !== '`') close += s[close] === '\\' ? 2 : 1;
      limit = Math.min(close, outer);
      commands(i + 1, false);
      limit = outer;
      return close + 1;
    }
    // `$$` is the process id: the `{` of `$${` opens nothing.
    if (s[i + 1] === '$') return i + 2;
    const arithmetic = arithmeticEnd(closers, s, i + 1, limit);
    if (arithmetic !== null) return arithmetic;
    if (s[i + 1] === '(') return commands(i + 2, true);
    if (s[i + 1] === '{') return parameter(i + 2, inDouble);
    return i + 1;
  }

  // `${…}`, or with `closer` `]` the subscript of an assignment: here a `#` starts no comment and a `<<`
  // opens nothing. In double quotes a `'` quotes only in a pattern (`"${x%'"'}"`): in the word of
  // `"${x:-it's}"` it is text, as zsh and `bash --posix` read it.
  function parameter(i, inDouble, closer = '}') {
    const quotes = !inDouble || matchAt(PATTERN_OPERATOR, s, i) !== null;
    while (i < limit && s[i] !== closer) {
      if (s[i] === '\\') i += 2;
      else if (s[i] === '[' && closer === ']') i = parameter(i + 1, false, ']');
      else if (s[i] === "'" && quotes) i = singleQuotes(i + 1, false);
      else if (s[i] === '$' && s[i + 1] === "'" && quotes) i = singleQuotes(i + 2, true);
      else if (s[i] === '"') i = doubleQuotes(i);
      else if (s[i] === '$' || s[i] === '`') i = expansion(i, inDouble);
      else if (!inDouble && /[<>]/.test(s[i]) && s[i + 1] === '(') i = commands(i + 2, true);
      else i += 1;
    }
    return i + 1;
  }

  // Commands up to the end or, in `$(…)` and `<(…)`, up to its `)`. A heredoc whose body has not started there is
  // read at the next newline outside it, before those that wait outside.
  function commands(i, inSubstitution) {
    const waitOutside = pending;
    pending = [];
    let depth = 0;
    // The open `case` statements, each with the `depth` it stands at: until its `esac`, a `)` there ends
    // a pattern.
    const cases = [];
    // The `depth` in an open `a=(…)`: its words are elements, not commands.
    let array = null;
    // The next character starts a word, so a `#` there starts a comment.
    let wordStart = true;
    // The next word stands where a command can start, so it can be a keyword.
    let commandStart = true;
    // The words to come up to the `in` of a `case` head: 2 after `case`, 1 after its subject.
    let caseHead = 0;
    // The last `>` that is plain text: `>&` and `>|` are redirections, `\>|` is not.
    let redirect = -2;
    while (i < limit) {
      const c = s[i];
      let operator;
      const first = wordStart;
      wordStart = /[ \t\n;&|()<>]/.test(c);
      if (/[\n;&|()]/.test(c)) {
        commandStart = array === null && !((c === '&' || c === '|') && redirect === i - 1);
      } else if (c === '<' || c === '>') {
        // No keyword follows a redirection.
        commandStart = false;
      } else if (first && !/[ \t#]/.test(c) && !s.startsWith('\\\n', i)) {
        let to = i;
        while (to < limit && !WORD_END.test(s[to])) to += 1;
        const word = s.slice(i, to);
        const keyword = commandStart;
        commandStart = false;
        if (caseHead === 1 && word === 'in') {
          cases.push(depth);
          commandStart = true;
        } else if (caseHead === 0 && keyword && word === 'case') {
          // `case)` and `case|` are patterns.
          const after = i + word.length + matchAt(BLANKS, s, i + word.length)[0].length;
          if (after >= limit || !')|'.includes(s[after])) caseHead = 3;
        } else if (caseHead === 0 && keyword) {
          if (word === 'esac') cases.pop();
          commandStart = BEFORE_A_COMMAND.has(word);
        }
        caseHead = Math.max(caseHead - 1, 0);
      }
      if (c === '\\') {
        // A backslash-newline is no character at all.
        wordStart = first && s[i + 1] === '\n';
        i += 2;
      } else if (c === "'") {
        i = singleQuotes(i + 1, false);
      } else if (c === '"') {
        i = doubleQuotes(i);
      } else if (c === '$' && s[i + 1] === "'") {
        i = singleQuotes(i + 2, true);
      } else if (c === '$' || c === '`') {
        i = expansion(i, false);
      } else if (c === '#' && first) {
        const newline = s.indexOf('\n', i);
        const end = newline === -1 ? limit : Math.min(newline, limit);
        blanks.push([i, end]);
        i = end;
      } else if (c === '<' && (operator = matchAt(HEREDOC_OPERATOR, s, i))) {
        const end = i + operator[0].length;
        const opener = heredocOpener(s.slice(0, limit), i, end, operator[1] === '-');
        if (opener) {
          pending.push(opener);
          events.push(opener);
        }
        wordStart = !opener;
        i = opener ? opener.end : end;
      } else if (c === '[' && (!first || array !== null) && opensSubscript(s, i, limit)) {
        i = parameter(i + 1, false, ']');
      } else if ((c === '<' || c === '>') && s[i + 1] === '(') {
        wordStart = false;
        i = commands(i + 2, true);
      } else if (c === '\n') {
        i += 1;
        for (const opener of pending) {
          const end = heredocEnd(s.slice(0, limit), i, opener, inSubstitution);
          blanks.push([i, end]);
          i = end;
        }
        pending = [];
      } else if (c === '(') {
        const arithmetic = arithmeticEnd(closers, s, i, limit);
        if (arithmetic === null) {
          depth += 1;
          if (s[i - 1] === '=') {
            array = depth;
            commandStart = false;
          }
        }
        i = arithmetic ?? i + 1;
      } else if (c === ')') {
        i += 1;
        if (cases.at(-1) === depth) {
          // The end of a pattern.
        } else if (depth > 0) {
          if (array === depth) array = null;
          depth -= 1;
        } else if (inSubstitution) {
          break;
        }
      } else {
        if (c === '>') redirect = i;
        i += 1;
      }
    }
    pending.push(...waitOutside);
    return i;
  }

  commands(0, false);
  let text = '';
  let at = 0;
  for (const [from, to] of blanks) {
    text += s.slice(at, from) + s.slice(from, to).replace(/[^\n]/g, ' ');
    at = to;
  }
  return { text: text + s.slice(at), quoted, events };
}

// A `codescout` word with its door verb, anchored on the word so that a long unbroken text stays linear.
// Group 1 is set for `doc create|update`, unset for call and box.
const DOOR_VERB = /codescout["']?\s+(?:call|box|(doc\s+(?:create|update)))\b(?![-/.])/g;
// What may stand in front of the command word.
const BEFORE_DOOR = /[\s;&|(]/;

// Where the command word that holds the `codescout` at `at` starts, or null when it is no command. The word
// may stand in quotes as a whole (`"$HOME/bin/codescout" box`). A path starts at the first place from `from`
// on where a command word can: no blank stands in it.
function doorWordStart(s, at, from) {
  if (s[at - 1] !== '/') {
    const start = s[at - 1] === '"' || s[at - 1] === "'" ? at - 1 : at;
    return start >= from && (start === 0 || BEFORE_DOOR.test(s[start - 1])) ? start : null;
  }
  let run = at;
  while (run > from && !/\s/.test(s[run - 1])) run -= 1;
  for (let start = run; start < at; start += 1) {
    if (start === 0 || BEFORE_DOOR.test(s[start - 1])) return start;
  }
  return null;
}

// Each door invocation of `s`, in order: where the command word starts and ends, and whether it is
// `doc create|update`.
function* doorInvocations(s) {
  // Where the last one ended: the next starts after it.
  let from = 0;
  for (const m of s.matchAll(DOOR_VERB)) {
    const start = doorWordStart(s, m.index, from);
    if (start === null) continue;
    from = m.index + m[0].length;
    let end = m.index + 'codescout'.length;
    if (s[end] === '"' || s[end] === "'") end += 1;
    yield { start, end, docVerb: m[1] !== undefined };
  }
}

// The door invocations in a command that `readShell` read, outside quoted text:
// `{ callOrBox, docVerb }` (`call` / `box`, and `doc create|update`). An invocation counts only where the
// text before and after the command word is unquoted.
function doorInvocationsIn({ text, quoted }) {
  const found = { callOrBox: false, docVerb: false };
  for (const { start, end, docVerb } of doorInvocations(text)) {
    if (quoted[start] || quoted[end]) continue;
    if (docVerb) found.docVerb = true;
    else found.callOrBox = true;
  }
  return found;
}

// Whether the double quote at `quote` opens the body word: `--body "` or `--body="`, the flag a whole
// word. A backslash-newline in front of the quote is no character at all, as in the shell.
function quoteFollowsBodyFlag(s, quote) {
  let end = quote;
  let blank = false;
  for (;;) {
    if (end >= 2 && s.startsWith('\\\n', end - 2)) {
      end -= 2;
    } else if (/\s/.test(s.charAt(end - 1))) {
      end -= 1;
      blank = true;
    } else {
      break;
    }
  }
  if (!blank) {
    if (s[end - 1] !== '=') return false;
    end -= 1;
  }
  const flag = end - '--body'.length;
  return flag >= 0 && s.startsWith('--body', flag) && (flag === 0 || /\s/.test(s[flag - 1]));
}

const firstChars = (s, n) => Array.from(s).slice(0, n).join('');

// `{ kind: 'heredoc', delimiter, invoked }`, `{ kind: 'json', excerpt, invoked }`,
// `{ kind: 'body', excerpt, invoked }`, or null. `invoked` is what the command runs, so the
// refusal can name the example that fits.
function doorShellHazard(command) {
  const shell = readShell(command);
  const invoked = doorInvocationsIn(shell);
  if (!invoked.callOrBox && !invoked.docVerb) return null;
  let judged;
  for (const { open, bare, delimiter } of shell.events) {
    if (open === undefined) {
      if (bare) return { kind: 'heredoc', delimiter, invoked };
      continue;
    }
    // One look at each word: a later `$` in it has the same answer.
    if (open === judged) continue;
    judged = open;
    // The body word is the more specific diagnosis: it wins over the JSON wording.
    const word = command.slice(open + 1);
    if (invoked.docVerb && quoteFollowsBodyFlag(shell.text, open)) {
      return { kind: 'body', excerpt: firstChars(word.split('"')[0], 40), invoked };
    }
    if (invoked.callOrBox && word.startsWith('{')) {
      return { kind: 'json', excerpt: firstChars(word, 40), invoked };
    }
  }
  return null;
}

// Error and hint text: the run_command step 2.6b text, except the last sentence, which names
// run_command's acknowledge_risk (a hard deny here cannot be approved by the user).
function doorRefusal(hazard) {
  let error;
  if (hazard.kind === 'heredoc') {
    error =
      `the heredoc \`<<${hazard.delimiter}\` is unquoted, so the shell runs backticks and ` +
      'expands `$` in its body before codescout reads it';
  } else if (hazard.kind === 'body') {
    error =
      'the --body text is in double quotes, so the shell runs backticks and expands `$` ' +
      `in it before codescout reads it: ${hazard.excerpt}`;
  } else {
    error =
      'the JSON argument is in double quotes, so the shell runs backticks and expands `$` ' +
      `in it before codescout reads it: ${hazard.excerpt}`;
  }
  const callHint =
    'Put the body after the command with a quoted delimiter, and keep the JSON in single quotes:\n' +
    '  codescout call doc \'{"action":"create","kind":"…","title":"…","rel_path":"docs/…"}\' --text body - <<\'EOF\'\n' +
    '  <markdown>\n' +
    '  EOF\n' +
    'An update that overwrites a whole body:\n' +
    '  codescout call doc \'{"action":"update","id":"…","patch":{}}\' --text /patch/body - <<\'EOF\'\n';
  const docHint =
    'Pass the body on stdin with --body - and a quoted delimiter (or put a literal body in single quotes):\n' +
    "  codescout doc update <id> --body - <<'EOF'\n" +
    '  <markdown>\n' +
    '  EOF\n' +
    "  codescout doc create --kind … --title … --rel-path docs/… --body - <<'EOF'\n";
  const { callOrBox, docVerb } = hazard.invoked;
  const examples = !docVerb ? callHint : !callOrBox ? docHint : callHint + docHint;
  const hint = `${examples}To run it as written anyway, use run_command with acknowledge_risk=true.`;
  return `${error}\n\n${hint}`;
}

// ---- The exemption: a refused command whose text the shell only fills with its own names ----------
// It reads the raw command and needs no heredoc body boundary: the tail, from a place that can be
// judged to the end, is scanned. The rule: the header of ../door-shell-guard.mjs.

// Where a tail can start, quoted or not. An opener: a `<<` not visibly quoted, or one split by
// backslash-newline. The last two `<` of `<<<` count: in `\<<<X` they open.
const TAIL_OPENER = /<<(?!<)(?!-?[ \t]*(?:['"]|\\[^\n]))|<\\\n/;
// A word: a `"{` or a `--body "`, the quote also after a backslash-newline.
const TAIL_WORD = /"\{|--body(?:[=\s]|\\\n)(?:\s|\\\n)*"/;
// A name set at command position. `read` comes first, so that `IFS= read x` names x.
const NAME_SET =
  /(?:^|[;&|({\n]|\b(?:do|then|else|export|local)[ \t])[ \t]*(?:(?:while[ \t]+)?(?:IFS=\S*[ \t]+)?read[ \t]+((?:-\w+[ \t]+)*[A-Za-z_][\w \t]*)|for[ \t]+([A-Za-z_]\w*)[ \t]+in\b|([A-Za-z_]\w*)\+?=)/g;
// `$NAME`, or exactly `${NAME}`.
const NAMED_AT = /\$(?:\{([A-Za-z_]\w*)\}|([A-Za-z_]\w*))/y;

function namesSet(text) {
  const names = new Set();
  for (const [, read, loop, assigned] of text.matchAll(NAME_SET)) {
    for (const word of (read ?? loop ?? assigned).split(/[ \t]+/)) {
      if (word && !word.startsWith('-')) names.add(word);
    }
  }
  return names;
}

// The first tail start: an opener anywhere, or a word at `wordsFrom` or after it. Null: none.
function tailStart(command, wordsFrom) {
  const opener = command.search(TAIL_OPENER);
  const word = command.slice(wordsFrom).search(TAIL_WORD);
  const starts = [opener, word === -1 ? -1 : wordsFrom + word].filter((at) => at !== -1);
  return starts.length ? Math.min(...starts) : null;
}

// The live text that keeps a refused command from the exemption, or null: the command is exempt.
function refusedLiveText(command, hazard) {
  const judged = tailStart(command, 0) ?? 0;
  const first = liveExpansion(command, judged);
  if (first === null) return null;
  if (hazard.kind === 'heredoc') {
    // The gate stops at its first hazard, so it has passed every word before this opener: one in
    // front of the first door call does not start the tail.
    // From the blank or operator in front of the first door call, quoted or not.
    const first = doorInvocations(command).next().value;
    const start = tailStart(command, Math.max((first?.start ?? 0) - 1, 0));
    return start === null ? first : liveExpansion(command, start);
  }
  // A JSON or --body word in front of the door call can still reach it (a variable, a pipe), so the
  // refusal stands. The text is the first live one from that word on.
  const word = command.indexOf(hazard.excerpt.replace(/\n+$/, ''), judged);
  return (word === -1 ? null : liveExpansion(command, word)) ?? first;
}

// The text from the first live expansion at `start` or after it (one line, 40 characters), or null.
function liveExpansion(command, start) {
  const names = namesSet(command.slice(0, start));
  const tail = command.slice(start);
  const live = (at) => firstChars(tail.slice(at).split('\n')[0], 40);
  let i = 0;
  while (i < tail.length) {
    if (tail[i] === '\\') {
      i += 2;
      continue;
    }
    if (tail[i] === '`') return live(i);
    if (tail[i] === '$') {
      NAMED_AT.lastIndex = i;
      const m = NAMED_AT.exec(tail);
      if (m) {
        // A backslash-newline after the name joins it to what follows: another name.
        if (!names.has(m[1] ?? m[2]) || tail.startsWith('\\\n', i + m[0].length)) return live(i);
        i += m[0].length;
        continue;
      }
      if (/[({[0-9@*#?$!\-\\]/.test(tail.charAt(i + 1))) return live(i);
    }
    i += 1;
  }
  return null;
}

// The decision as a function, so the pre-tool core can run it. Returns the refusal text, or null
// to allow. `_io` is unused: the check is pure text logic, and `io` stays last like the other guards.
export async function doorDenyReason(input, _io) {
  if (!input) return null;
  // The raw name, not normalizedToolName: that maps run_command/terminal/shell to Bash too, and
  // codescout's own run_command already runs this gate (a hard deny there is wrong).
  if (input.tool_name !== 'Bash') return null;
  const cmd = (input.tool_input && input.tool_input.command) || '';
  if (!cmd) return null;

  // Fail open: a hook must exit 0 even on error (lib.mjs FAIL-OPEN CONTRACT).
  let hazard = null;
  let live = null;
  try {
    hazard = doorShellHazard(cmd);
    if (hazard) live = refusedLiveText(cmd, hazard);
  } catch {
    return null;
  }
  if (live === null) return null;
  return (
    `${doorRefusal(hazard)} To expand on purpose, set every value at the start of the command ` +
    '(`V=$(…)`), before the first heredoc, JSON or --body, and use only `$V` after it; ' +
    `move other commands to their own call. Found: ${live}`
  );
}


// ---------------------------------------------------------------------------------------------
// The routing guard
// ---------------------------------------------------------------------------------------------

// After this many consecutive denies with no REACHABLE redirect target answering in
// between, the redirect is demonstrably going nowhere and the guard stands down.
// See breakerFile() in lib.mjs for the state, and cs-liveness.mjs for what clears it.
const BREAKER_THRESHOLD = 3;

// One sentence, on every deny: the redirect above is only good advice while the
// codescout tools it names actually exist, and the caller is the one who can see
// whether they do. Deliberately does NOT point at .claude/codescout-companion.json —
// measured 2026-08-26, this guard denies Write and Edit on that file too, so the
// documented block_reads escape is unreachable by whoever is being blocked.
//
// It must NOT assert a single cause. Two states look identical from here and need
// different remedies: the server is gone (every codescout tool missing; /mcp
// helps), or it is up and this session exposes only a SUBSET of its tools —
// observed 2026-09-07 in three sessions, where read_file/edit_file/create_file/
// edit_code were absent while run_command, grep and symbols answered. Naming only
// disconnection sent readers to repair a healthy connection. `run_command` with
// acknowledge_risk reaches the file in the second state; the user's "! <command>"
// covers the first.
// docs/issues/2026-09-07-the-source-redirect-names-tools-a-partial-tool-set-does-not-have.md (codescout)
// The opening words of this footer are a CONTRACT: harnesses/opencode/plugins/codescout-companion.js
// (CC_FOOTER_MARK) cuts the reason at '\n\nIf a tool named above is not in your tool list' and swaps
// the rest for OpenCode advice. Everything Claude-only (ToolSearch, /mcp) must sit AFTER that marker,
// or it leaks to OpenCode users. Reworded 2026-11-23 without this, it failed
// harnesses/opencode/tests/test-codescout-companion.mjs ("the reason must be re-hosted").
const ESCAPE_FOOTER_COMMON =
  '\n\nIf a tool named above is not in your tool list, it may be DEFERRED, not missing: ' +
  'load it with ONE ToolSearch call (query "select:mcp__codescout__<tool>", several names ' +
  'comma-separated) before anything else. ' +
  'If it is still absent, do not assume the MCP ' +
  'server is down: this session may expose only a subset of codescout\'s tools. ' +
  'Call one that IS present to find out — if `run_command` answers, it reaches ' +
  'the same file with `acknowledge_risk: true`, but only for a tool that is missing. ' +
  'If the tool named above IS in your tool list, call it: do not reach the file ' +
  'through `run_command` with `acknowledge_risk` instead. ';
// The last sentence depends on who is reading. The main agent can ask the user. A subagent cannot: its way
// out is the breaker, so it is told on every strike (not only at strike 3) that a retry releases the guard.
// Where the host lists codescout's tools the guard never stands down (see `listed` in enforce), so there
// the subagent is told to report. docs/boxes/quality/bugs/2026-11-24-the-bash-guard-tells-a-subagent-with-no-codescout-tool-to.md
const ESCAPE_FOOTER_MAIN =
  ESCAPE_FOOTER_COMMON +
  'If no codescout tool is present ' +
  'at all, the server has disconnected: ask the user to run /mcp, or to run the ' +
  'command for you by typing "! <command>" at the prompt.';
const ESCAPE_FOOTER_SUBAGENT =
  ESCAPE_FOOTER_COMMON +
  'If no codescout tool is present at all, you cannot reach the user from here: retry the call. ' +
  `This guard stands down after ${BREAKER_THRESHOLD} unanswered redirects, so retrying releases it.`;
const ESCAPE_FOOTER_SUBAGENT_LISTED =
  ESCAPE_FOOTER_COMMON +
  'If no codescout tool is present at all, a retry gets the same answer: ' +
  'report the call you could not make to the agent that started you, and go on with what does not need it.';
// Codex has neither ToolSearch nor /mcp nor a "! <command>" prompt (measured 2026-11-26, Codex
// 0.171.0). The opening words stay the same contract as above.
const ESCAPE_FOOTER_CODEX_COMMON =
  '\n\nIf a tool named above is not in your tool list, it is not loaded in this session. ' +
  'Call a codescout tool that IS present to find out: ' +
  'if `run_command` answers, it reaches the same file with `acknowledge_risk: true`, ' +
  'but only for a tool that is missing. ' +
  'If the tool named above IS in your tool list, call it: do not reach the file ' +
  'through `run_command` with `acknowledge_risk` instead. ';

// The codescout tool that replaces a native call whose enforce() passes no probes.
const REDIRECT_TOOL = { Bash: ['run_command'], Grep: ['grep'], Glob: ['tree'] };

// Count one strike. Returns 0 when the breaker is disabled (no session id) or
// when its state is unreadable — both fail SAFE, i.e. toward the guard staying
// armed and behaving exactly as it did before this was added.
//
// The file holds `<strikes>` or `<strikes>\t<probe,probe>`. `probes` names the
// tools whose answer would prove THIS redirect reachable; cs-liveness.mjs clears
// the counter only when one of them answers. A deny whose redirect names no tool
// a partial exposure drops passes `[]` and keeps the original contract: any
// codescout answer clears it. `parseInt` reads the leading digits, so an old
// bare-number file still parses.
async function bumpBreaker(sessionId, probes, io) {
  const f = await breakerFile(sessionId, io);
  if (!f) return 0;
  try {
    const n = (parseInt((await io.read(f)) ?? '', 10) || 0) + 1; // absent marker = no strikes yet
    await io.write(f, probes.length > 0 ? `${n}\t${probes.join(',')}` : String(n));
    return n;
  } catch {
    return 0;
  }
}

// --- Hard block with reason. A 3 s window is tracked by a temp-file mtime (cross-platform; no
// backgrounded cleanup), and TWO questions use it, so TWO markers:
//
//   * Who gets the FULL reason? One marker per CALLER: (tool, cwd, session, agent). A caller's repeat or
//     parallel call inside the window gets a short pointer to the message it already holds. A DIFFERENT
//     caller gets its own full reason: measured 2026-11-02 over 6,038 transcripts, 855 of 2,225 subagent
//     blocks (38%) were only the pointer "BLOCKED (see previous message)", because the marker was keyed by
//     (tool, cwd) and a subagent's first block fell inside another caller's window, pointing it at a message
//     that sits in a different context.
//   * Who counts a STRIKE for the circuit breaker? One marker per (tool, cwd), as before: a burst of parallel
//     calls, whatever their callers, is ONE turn and scores a single strike. Keyed per caller, five parallel
//     subagents would reach the stand-down threshold while codescout is reachable.
//
// The window claim. The first caller to create the marker wins (an exclusive create: in a burst
// of parallel hook calls exactly one wins, which fixes the check-then-write race that let every
// parallel call print the full block). Without `io.create` it checks and writes.
async function claimWindow(file, io) {
  let created = false;
  try {
    if (io.create) {
      created = await io.create(file, '');
    } else if (!(await io.exists(file))) {
      await io.write(file, '');
      created = true;
    }
  } catch {
    created = false;
  }
  if (created) return true;
  // Marker exists (or the write failed). If the 3 s window has elapsed, refresh it and treat this as a
  // fresh first block, so a later unrelated block re-explains rather than staying terse forever.
  try {
    const st = await io.stat(file);
    if (st && Date.now() - st.mtimeMs >= 3000) {
      await io.write(file, '');
      return true;
    }
  } catch {
    /* best-effort: treat as not-first */
  }
  return false;
}

// The strikes already counted, WITHOUT counting another: for a caller that gets its own full reason inside a
// burst whose strike was counted by an earlier caller. 0 when the breaker is disabled or unreadable.
async function readBreaker(sessionId, io) {
  const f = await breakerFile(sessionId, io);
  if (!f) return 0;
  try {
    return parseInt((await io.read(f)) ?? '', 10) || 0;
  } catch {
    return 0;
  }
}

// SDD's finish step issues a literal rm. Recognize its shell words without
// treating quoted strings, comments or heredoc data as commands.
export function sddCleanupCandidate(command) {
  return typeof command === 'string' && /\brm\b/.test(command);
}

function shellLiteral(word) {
  if (/^'[^']*'$/.test(word) || /^"[^"\\$\x60]*"$/.test(word)) return word.slice(1, -1);
  if (!/[\s'"\\$\x60*?[\]{}<>]/.test(word)) return word;
  return null;
}

function* sddRemovalPaths(command, cwd) {
  const tokens = /#[^\n]*|&&|\|\||[;&|\n()]|(?:'[^']*'|"(?:\\[\s\S]|[^"\\])*"|\\[\s\S]|[^\s"'\\;&|()])+/g;
  const separators = /^(?:&&|\|\||[;&|\n()])$/;
  let base = cwd;
  let words = [];
  for (const [token] of (readShell(command).text + '\n').matchAll(tokens)) {
    if (token.startsWith('#')) continue;
    if (!separators.test(token)) {
      words.push(token);
      continue;
    }
    const [verb, ...args] = words;
    words = [];
    if (verb === 'cd' && token === '&&' && args.length === 1) {
      const path = shellLiteral(args[0]);
      base = path ? (isAbsolute(path) ? path : join(base, path)) : '';
      continue;
    }
    if (!verb || !/(^|\/)rm$/.test(verb)) continue;
    let options = true;
    let recursive = false;
    for (const arg of args) {
      if (options && arg === '--') {
        options = false;
      } else if (options && arg.startsWith('-')) {
        recursive ||= arg === '--recursive' || /^-[^-]*[rR]/.test(arg);
      } else {
        const path = shellLiteral(arg) ?? (arg.endsWith('/.superpowers/sdd/*') || arg === '.superpowers/sdd/*'
          ? shellLiteral(arg.slice(0, -2))
          : null);
        if (path && (isAbsolute(path) || base)) {
          yield { path: norm(join(isAbsolute(path) ? path : join(base, path))), recursive };
        }
      }
    }
  }
}

const SDD_RECORD = /^(?:progress\.md|task-.+-(?:brief|report)\.md)$/;

// An archived record counts when a blob of the same bytes sits in docs/sdd/<plan>/ under the record's
// own name or under `<prefix>-<name>`. The prefix lets a repository that keys its documents by file
// stem keep two plans apart; the hash, not the name, is the proof that the copy is the record.
async function sddArchiveMatches(io, root, plan, files) {
  const workspace = join(root, '.superpowers', 'sdd', plan);
  const dir = 'docs/sdd/' + plan + '/';
  const actual = await git(io, root, ['hash-object', '--no-filters', '--', ...files.map(name => join(workspace, name))]);
  if (!actual) return false;
  const hashes = actual.split(/\r?\n/);
  if (hashes.length !== files.length) return false;
  const tree = await git(io, root, ['ls-tree', '-z', 'HEAD', '--', dir]);
  if (!tree) return false;
  const committed = [];
  for (const entry of tree.split('\0')) {
    const m = entry.match(/^100(?:644|755) blob ([a-f0-9]+)\t([\s\S]+)$/);
    if (m && m[2].startsWith(dir)) committed.push({ name: m[2].slice(dir.length), hash: m[1] });
  }
  return files.every((name, i) => committed.some(c =>
    c.hash === hashes[i] && (c.name === name || c.name.endsWith('-' + name))));
}

export async function sddCleanupGuard(input, io) {
  const { command, workspace, cwd, workdir } = input.tool_input ?? {};
  if (!sddCleanupCandidate(command)) return {};
  const rootCwd = typeof workspace === 'string' && isAbsolute(workspace) ? workspace : input.cwd || '';
  const callCwd = input.tool_name === 'Bash' ? workdir : cwd;
  const base = typeof callCwd === 'string' && callCwd
    ? (isAbsolute(callCwd) ? callCwd : join(rootCwd, callCwd))
    : rootCwd;
  const checked = new Set();
  for (const { path, recursive } of sddRemovalPaths(command, base)) {
    const target = path.match(/^(.*)\/\.superpowers(?:\/sdd(?:\/([^/]+)(?:\/([^/]+))?)?)?$/);
    if (!target) continue;
    const [, root, plan, file] = target;
    if (!root || (!recursive && !file) || !await io.exists(join(root, '.git'))) continue;
    if (file && !SDD_RECORD.test(file)) continue;
    const plans = plan ? [plan] : await io.list(join(root, '.superpowers', 'sdd'));
    for (const name of plans) {
      const workspaceDir = join(root, '.superpowers', 'sdd', name);
      if (checked.has(workspaceDir)) continue;
      const files = [];
      for (const member of await io.list(workspaceDir)) {
        if (SDD_RECORD.test(member) && (await io.stat(join(workspaceDir, member)))?.kind === 'file') files.push(member);
      }
      if (!files.length || (file && !files.includes(file))) continue;
      checked.add(workspaceDir);
      if (!await sddArchiveMatches(io, root, name, files)) {
        const destination = join(root, 'docs', 'sdd', name);
        return { deny: 'Archive the SDD plan before cleanup. Copy progress.md, task-*-brief.md and task-*-report.md ' +
          'that exist in ' + workspaceDir + ' to ' + destination + ' (a name may carry a "<prefix>-" before it). ' +
          'Commit those copies in ' + root +
          ', then retry cleanup.' };
      }
    }
  }
  return {};
}

/**
 * The PreToolUse routing guard: deny a native Bash, Grep, Glob, Read, Edit or Write call that a codescout
 * tool answers better, or say why the guard stands down. Pure over `io`: no process, file or clock of
 * its own. `facts` is `{ HAS_CODESCOUT, BLOCK_READS, NATIVE_TOOLS?, TOOLS_LISTED? }` of detectFacts (the mod adds `TOOLS_LISTED: 'true'`;
 * `NATIVE_TOOLS: 'true'` lets Read, Edit and Write through only with `TOOLS_LISTED: 'true'`), or a function returning it
 * (detection reads config files; it runs only when no Bash guard has already refused).
 * @param {object} input the hook payload
 * @param {object} io the Io port (core/io.mjs)
 * @param {{HAS_CODESCOUT: string, BLOCK_READS: string, NATIVE_TOOLS?: string, TOOLS_LISTED?: string}|(() => Promise<{HAS_CODESCOUT: string, BLOCK_READS: string, NATIVE_TOOLS?: string, TOOLS_LISTED?: string}>)} facts
 * @returns {Promise<{deny?: string, context?: string}>}
 */
export async function preToolGuard(input, io, facts) {
  if (!input) return {};
  const deny = (reason) => ({ deny: reason });
  const context = (text) => ({ context: text });

  // The two Bash-only guards run before the codescout detection below because both apply with or
  // without codescout. Their refusal names the real hazard, so it goes out instead of this guard's
  // generic redirect. Fail open: a guard that throws is skipped, and one never hides the other.
  if (input.tool_name === 'Bash') {
    const reasons = [];
    for (const check of [worktreeDenyReason, doorDenyReason]) {
      try {
        const r = await check(input, io);
        if (r) reasons.push(r);
      } catch {
        // skipped
      }
    }
    if (reasons.length) return deny(reasons.join('\n\n'));
  }

  // `norm` (guard-rules.mjs) turns Windows backslash paths into forward slashes so the exemption
  // checks and cwd-relative logic below (all written with `/`) match on Windows too.
  const toolName = normalizedToolName(input);
  const cwd = norm(input.cwd || '');

  const d = typeof facts === 'function' ? await facts() : facts;
  if (d.HAS_CODESCOUT === 'false') return {};
  // `block_reads: false` opts the MAIN agent out of this guard, not a subagent. A subagent call carries
  // `agent_id` in the PreToolUse payload (measured 2026-11-02 with a real `claude -p` run: Read and Grep
  // from a subagent have it, the main thread's calls do not). Measured over 6,038 transcripts: in the one
  // checkout that sets block_reads=false, 97% of the native source reads that succeeded (2,098 of 2,159
  // since 2026-09-23) were a subagent's, each a call this guard refuses in every other directory.
  // Every other exemption below (images, skill payloads, tool-results, the scratchpad, config dirs) still applies to both.
  if (d.BLOCK_READS === 'false' && !input.agent_id) return {};

  // --- Exemptions ---
  // Which calls the guard lets through is decided by exemptReason() in guard-rules.mjs, a pure module
  // that takes the environment as an argument. The rules read nothing from the process.
  const env = {
    home: norm(io.env('HOME') || io.env('USERPROFILE') || io.home),
    configDir: io.env('CLAUDE_CONFIG_DIR') || '',
    cwd,
    // The project's `native_tools` key counts only where the host lists codescout's tools (the Claude Code mod).
    nativeTools: d.NATIVE_TOOLS === 'true' && d.TOOLS_LISTED === 'true',
  };

  // Relative path when under CWD; absolute (cross-repo) otherwise.
  const rel = (p) => (cwd && p.startsWith(`${cwd}/`) ? p.slice(cwd.length + 1) : p);
  // `, path="…"` of a search that names a folder other than the project, else nothing.
  const pathArg = (p) => {
    const dir = (p || '').replace(/(.)\/+$/, '$1');
    return dir && dir !== '.' && dir !== cwd ? `, path="${rel(dir)}"` : '';
  };
  // `symbols(name=…)` searches the project only: a file outside it needs its path.
  const outsidePath = (p) => (isAbsolute(p) || p.startsWith('../') ? `, path="${p}"` : '');
  // A name that `symbols` can find: not a regex or a wildcard.
  const symbolName = (s) => (/^\w+$/.test(s) ? s : 'NAME');

  const sessionId = input.session_id || '';
  const CODEX = await isCodexHost(io);
  const ESCAPE_FOOTER_CODEX = input.agent_id
    ? ESCAPE_FOOTER_CODEX_COMMON +
      'If no codescout tool is present at all, you cannot reach the user from here: retry the call. ' +
      `This guard stands down after ${BREAKER_THRESHOLD} unanswered redirects, so retrying releases it.`
    : ESCAPE_FOOTER_CODEX_COMMON +
      'If no codescout tool is present at all, the MCP server is not connected: tell the user and stop.';
  // The host lists codescout's tools (the Claude Code mod reads its tool list): the server is up, so
  // no count of unanswered redirects can mean a dead server, and the guard never stands down.
  const listed = d.TOOLS_LISTED === 'true';
  const ESCAPE_FOOTER = CODEX
    ? ESCAPE_FOOTER_CODEX
    : !input.agent_id
      ? ESCAPE_FOOTER_MAIN
      : listed
        ? ESCAPE_FOOTER_SUBAGENT_LISTED
        : ESCAPE_FOOTER_SUBAGENT;

  async function enforce(reason, probes = []) {
    // `probes`: the tools whose answer proves this redirect reachable — see bumpBreaker.
    const marker = async (s) => join(io.tmp, `cs-block-${(await io.sha256(s)).slice(0, 8)}`);
    const firstForCaller = await claimWindow(await marker(`${toolName}\t${cwd}\t${sessionId}\t${input.agent_id || ''}`), io);
    if (!firstForCaller) {
      // A repeat inside the 3 s window. Say WHICH call passes, not only that the first message
      // exists: a subagent retries within 1-2 s, and "see previous message" alone told it nothing
      // (2026-11-23: three of its six denies were this bare pointer). The Claude-only ToolSearch
      // sentence opens with the footer marker, so the OpenCode adapter cuts it (see
      // ESCAPE_FOOTER_COMMON); the tool names stay before it, where every host can read them.
      const named = probes.length > 0 ? probes : REDIRECT_TOOL[toolName] || [];
      const pass =
        named.length > 0
          ? ` Use codescout ${named.join(' or ')}.` +
            (CODEX
              ? ''
              : `\n\nIf a tool named above is not in your tool list, load it: ` +
                `ToolSearch select:${named.map((t) => `mcp__codescout__${t}`).join(',')}`)
          : '';
      return deny(`BLOCKED (see previous message).${pass}`);
    }

    // Only the first call of a burst counts a strike, so a burst of parallel calls issued in ONE turn scores
    // a single strike rather than tripping the breaker on its own.
    const firstForStrike = await claimWindow(await marker(`${toolName}\t${cwd}`), io);
    const strikes = firstForStrike ? await bumpBreaker(sessionId, probes, io) : await readBreaker(sessionId, io);

    if (!listed && strikes > BREAKER_THRESHOLD) {
      // Stand down: let the call through normal permissions (this is advisory
      // context, NOT an auto-approval — the user's own Bash/Edit prompt still
      // applies) and say why, so neither the model nor the user has to guess.
      return context(
        `codescout-companion stood its guard down for this call.\n\n` +
          `${strikes} consecutive redirects went unanswered — none of the tools they ` +
          `name has responded in between. Either the MCP server has disconnected (which ` +
          `strips every codescout tool while leaving this hook armed), or this session ` +
          `exposes only a subset of codescout's tools and the redirect names ones you ` +
          `cannot call.\n\n` +
          `If a codescout tool such as run_command is present, the server is up: use it ` +
          `(with acknowledge_risk: true for a source file). If none is, ${CODEX ? 'tell the user' : 'run /mcp'}. The ` +
          `guard re-arms by itself the moment a tool its redirect names answers again — ` +
          `nothing needs resetting by hand.`
      );
    }

    let full = reason + ESCAPE_FOOTER;
    if (!listed && strikes === BREAKER_THRESHOLD) {
      full +=
        `\n\n[!] ${strikes} redirects in a row and none of the tools they name has ` +
        `answered. If they are unavailable, this guard stands down on the next call ` +
        `rather than leaving you with no way to run anything.`;
    }
    return deny(full);
  }

  if (toolName === 'Bash') {
    // Codescout cannot express the host's native sandbox approval request. Leave
    // that decision to the host without granting approval or rewriting the input.
    if (isSandboxEscalation(input.tool_input)) {
      return context(
        'Native sandbox escalation requested. Continue through the host approval flow; ' +
          'codescout run_command cannot carry this permission request.'
      );
    }

    // A command-only Codex payload can also represent a native approval request.
    // Leave it to the host without guessing which MCP tools this session exposes.
    if (CODEX && !Object.hasOwn(input.tool_input ?? {}, 'sandbox_permissions')) return {};

    const cmd = (input.tool_input && input.tool_input.command) || '';
    // The agent has the command: a long one is named by its start, once.
    const long = cmd.length > 300;
    let hint;
    if (/^(grep|rg) /.test(cmd)) {
      hint = `  grep(pattern="PATTERN")              — regex, structured results
  symbols(name="NAME")                  — locate symbol by name
  search_by_description(query="CONCEPT")       — find code by meaning, not just text`;
    } else if (/^cat .*\.(rs|ts|tsx|js|jsx|py|go|kt|kts|java|cs|rb|swift|cpp|c|h|hpp|sh|bash)/.test(cmd)) {
      const m = cmd.match(/[^ ]+\.(rs|ts|tsx|js|jsx|py|go|kt|kts|java|cs|rb|swift|cpp|c|h|hpp|sh|bash)/);
      const relSrc = rel((m ? m[0] : '').replace(/^~(?=\/)/, env.home)); // the shell expands ~, codescout does not
      hint = `  symbols(path="${relSrc}")             — ALL symbols + line numbers in ~50 tokens (DO THIS FIRST)
  symbols(name=NAME${outsidePath(relSrc)}, include_body=true)  — read one specific symbol body`;
    } else if (/^find /.test(cmd)) {
      hint = `  tree(glob="*.pattern")                 — file discovery
  symbols(name="NAME")                  — locate a symbol by name across all files`;
    } else {
      hint = `  run_command(command="${long ? 'the same command' : cmd}")          — same command with smart summaries + @ref buffers`;
    }
    return await enforce(`This call is blocked because codescout offers a leaner path for shell work.

Command: ${long ? `${cmd.slice(0, 200)}… (${cmd.length} chars)` : cmd}

Suggested codescout tools:
${hint}

For any other shell command: run_command(command="COMMAND") — same execution, with:
- Large output stored in @cmd_* buffers (saves context tokens)
- Buffers queryable: grep PATTERN @cmd_id, tail -20 @cmd_id
- Smart summaries returned inline

Cross-repo: run_command sandboxes cwd to the project. For a sibling repo's git,
use run_command(command="git -C /abs/path <subcommand>") from here — no cd needed.`);
  }

  if (toolName === 'Grep') {
    const pathVal = norm((input.tool_input && input.tool_input.path) || '');
    const pattern = (input.tool_input && input.tool_input.pattern) || '';
    if (exemptReason('Grep', pathVal, env)) return {};
    const inPath = pathArg(pathVal);

    let cargoHint = '';
    if (/\.cargo\/registry/.test(pathVal)) {
      const crateDir = (pathVal.match(/.*\.cargo\/registry\/src\/[^/]+\/[^/]+/) || [''])[0];
      let crateName = crateDir ? crateDir.split('/').pop().replace(CRATE_VERSION_RE, '') : '';
      if (!crateName) crateName = pathVal.split('/').pop();
      cargoHint = `
NOTE: This path is inside ~/.cargo/registry — for crate '${crateName}'.
codescout searches it by its absolute path:

  grep(pattern="${pattern}", path="${crateDir || pathVal}")
`;
    }
    return await enforce(`This call is blocked because codescout has a leaner search for source files.
${cargoHint}
Native Grep scans files line-by-line and dumps raw matches into context.
codescout returns structured, token-efficient results:

  grep(pattern="${pattern}"${inPath})              — regex search, returns matching lines with optional context_lines
  symbols(name="${symbolName(pattern)}"${inPath})             — locate symbol by name (faster than text search)
  search_by_description(query="${pattern}")     — concept-level search when the name is unknown`);
  }

  if (toolName === 'Glob') {
    const pattern = norm((input.tool_input && input.tool_input.pattern) || '');
    if (exemptReason('Glob', pattern, env)) return {};
    const { path, glob } = splitGlob(input.tool_input?.pattern || '', norm(input.tool_input?.path));
    const inPath = pathArg(path);
    const stem = glob.split('/').pop().replace(/\.[^.]*$/, '');
    return await enforce(`This call is blocked because codescout has a leaner file lister:

  tree(glob="${glob}"${inPath})         — glob-style file discovery
  symbols(name="${symbolName(stem)}"${inPath}) — find a symbol by name if you know what you are after`);
  }

  if (toolName === 'Read') {
    const filePath = norm(inputPath(input));
    if (exemptReason('Read', filePath, env)) return {};

    const relPath = rel(filePath);

    if (/\.md$/i.test(filePath)) {
      return await enforce(`This call is blocked because codescout has heading-aware markdown reading.

File: ${filePath}

Reading a full markdown file dumps everything into context. read_file is heading-aware and size-adaptive on markdown (full content for small files, heading map + slice recipe for large):

  read_file(path="${relPath}")                            — adaptive output (start here)
  read_file(path="${relPath}", heading="## Section")      — one section
  read_file(path="${relPath}", headings=["## A", "## B"]) — multiple sections
  read_file(path="${relPath}", force=true)                — raw, deliberate whole file
  grep(pattern="pattern", path="${relPath}")              — content search

For a librarian-managed artifact (docs/trackers, docs/issues) prefer run_command("codescout call doc '{\\"action\\":\\"get\\",\\"id\\":\\"…\\",\\"heading\\":\\"…\\"}'") — the raw file lacks the catalog metadata.

read_file works on absolute cross-repo paths too. Native Read of markdown is blocked regardless of which repo the file lives in.`, ['read_file']);
    }

    if (SOURCE_RE.test(filePath)) {
      let cargoHint = '';
      if (/\.cargo\/registry/.test(filePath)) {
        const crateDir = (filePath.match(/.*\.cargo\/registry\/src\/[^/]+\/[^/]+/) || [''])[0];
        const crateName = crateDir ? crateDir.split('/').pop().replace(CRATE_VERSION_RE, '') : '';
        if (crateName && crateDir) {
          cargoHint = `
NOTE: This file is from crate '${crateName}' in ~/.cargo/registry.
codescout searches the whole crate by its absolute path:

  grep(pattern="PATTERN", path="${crateDir}")
  symbol_at(path=PATH, line=LINE, identifier=NAME)           — jump to definition from usage site
`;
        }
      }
      return await enforce(`This call is blocked because codescout has a faster path for source files.

File: ${filePath}
${cargoHint}
Reading a full source file costs thousands of tokens. codescout returns just what you need:

  symbols(path="${relPath}")                       — overview + line numbers (~50 tokens)
  symbols(name=NAME${outsidePath(relPath)}, include_body=true)              — one symbol body, targeted
  read_file(path="${relPath}", start_line=N, end_line=M) — only when symbol tools cannot reach it

Suggested flow: symbols first → symbols(name=NAME${outsidePath(relPath)}, include_body=true) for specific code → read_file with an explicit range only as last resort.`, ['read_file']);
    }

    let structHint = '';
    if (/\.json$/i.test(filePath)) {
      structHint = `
  read_file(path="${relPath}", json_path="$.key")    — extract a JSON subtree`;
    } else if (/\.(toml|ya?ml)$/i.test(filePath)) {
      structHint = `
  read_file(path="${relPath}", toml_key="section")     — extract a TOML/YAML section`;
    }
    return await enforce(`This call is blocked because codescout reads files through its tracked, buffer-aware reader.

File: ${filePath}

  read_file(path="${relPath}")                  — full content; large output stored as an @file_* buffer${structHint}

read_file works on absolute cross-repo paths. Exempt from this block: binary images/PDF (codescout has no renderer), skill payloads (SKILL.md / lens addenda / references, plugin cache, .buddy trees — verbatim fidelity required), and CC harness persisted output (tool-results/ — over-cap hook/tool payloads read back).`, ['read_file']);
  }

  if (toolName === 'Edit') {
    const paths = callPaths(input).map(norm);
    const refused = (paths.length ? paths : ['']).filter((p) => !exemptReason('Edit', p, env));
    if (!refused.length) return {};
    return await enforce(`This call is blocked because codescout's edit_code is the safer path for structural source edits.

File: ${refused.join(', ')}

The native Edit tool bypasses codescout's LSP awareness and safety gates.
codescout offers structural, LSP-backed editing via edit_code:

  edit_code(symbol=NAME, path=PATH, action="replace", body=...)                       — replace a function/struct/class body
  edit_code(symbol=NAME, path=PATH, action="insert", position="before"|"after", body=...) — inject near a symbol
  edit_code(symbol=NAME, path=PATH, action="remove")                                  — delete a symbol
  edit_code(symbol=NAME, path=PATH, action="rename", new_name=...)                    — project-wide rename via LSP
  edit_file(path=PATH, old_string=OLD, new_string=NEW)                                 — imports, literals, comments, config (not structural code)

Suggested flow: symbols(name=NAME, path=PATH, include_body=true) to inspect the current body → edit_code to change it.`, ['edit_code', 'edit_file']);
  }

  if (toolName === 'Write') {
    const filePath = norm(inputPath(input));
    if (exemptReason('Write', filePath, env)) return {};
    return await enforce(`This call is blocked because codescout's create_file is the tracked path for new source files.

File: ${filePath}

The native Write tool bypasses codescout's safety gates and file tracking.
codescout alternatives:

  create_file(path=PATH, content=CONTENT)                                            — a new file; for an existing one add overwrite=true
  edit_code(symbol=NAME, path=PATH, action="replace", body=...)                       — replace an existing symbol body via LSP
  edit_code(symbol=NAME, path=PATH, action="insert", position=..., body=...)          — insert code near a symbol`, ['create_file', 'edit_code']);
  }


  return {};
}
