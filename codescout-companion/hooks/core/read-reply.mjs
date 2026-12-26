// The file in a reply of codescout's read_file, for a native Read that codescout answers. The forms, each held
// by a recording (tests/fixtures/claude-code-payloads/mod-host.json, `mcp.call`), read-reply.test.mjs:
//   N lines, an empty line, the text              the whole file (N is its length) or a range (N is the range's)
//   N lines, notes indented by two, …             the head of a file, or its outline ("showing 0 of N")
//   …, `[K of N lines shown]` and `Next:` last    a range that was cut (N is the file's length)
//   0 lines                                       an empty file
//   {"ok": false, "error": …} in JSON             a refusal, not marked as an error
// Markdown has no "N lines" line: what looks like one is the file's own text.
//
// No `node:` import here: this runs in a Claude Code mod.

const HEAD = /^(\d+) lines?\n((?: {2}\S.*\n)*)\n/;
const CUT = /\n(?:\n {2}Buffer: \S+\n)? {2}\[\d+ of (\d+) lines shown\]\n {2}Next: read_file\([^\n]*\)$/;

function isRefusal(raw) {
  if (!raw.startsWith('{\n  "ok": false,\n  "error": ')) return false;
  try {
    JSON.parse(raw);
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {string} raw the first block of the reply
 * @param {string} path the file that was asked
 * @param {number} start the first line that was asked
 * @returns {null | {content: string, numLines: number, totalLines: number, notes: string[]}} null for a refusal;
 *   `notes` is what codescout says about the reply, for the agent and not part of the file
 */
export function fileOfReply(raw, path, start) {
  if (isRefusal(raw)) return null;
  const markdown = /\.(?:md|markdown)$/i.test(path);
  if (raw === '0 lines' && !markdown) raw = '0 lines\n\n';
  const head = markdown ? null : raw.match(HEAD);
  const cut = raw.match(CUT);
  const outline = head !== null && /^ {2}… showing 0 of /.test(head[2]);
  // An outline is not the file: its notes stay in front of it and say so.
  const from = head === null ? 0 : outline ? raw.indexOf('\n') + 1 : head[0].length;
  const content = raw.slice(from, cut ? cut.index : undefined);
  // As the native Read counts: the end of a last line starts one more. The length of the file is the largest that is
  // known: a range that was not cut does not tell it, so there it is the last line of the range.
  const numLines = content.split('\n').length;
  const totalLines = Math.max(start + numLines - 1, Number(head?.[1] ?? 0), Number(cut?.[1] ?? 0));
  const notes = [outline ? '' : (head?.[2] ?? ''), cut?.[0] ?? ''].map((n) => n.replace(/^\s+|\s+$/g, '')).filter((n) => n !== '');
  return { content, numLines, totalLines, notes };
}
