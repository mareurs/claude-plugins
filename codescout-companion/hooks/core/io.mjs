// The io port of the hook cores, and pure path helpers.
// No `node:` import here: the cores run in a Node command hook (io-node.mjs)
// and in a Claude Code mod (io-mod.mjs), and a mod cannot load a Node module.

/**
 * @typedef {{
 *   read(p: string): Promise<string|null>,
 *   write(p: string, t: string): Promise<void>,
 *   exists(p: string): Promise<boolean>,
 *   stat(p: string): Promise<{kind: 'file'|'dir'|'other', mtimeMs: number, size: number}|null>,
 *   realpath(p: string): Promise<string>,
 *   list(p: string): Promise<string[]>,
 *   remove(p: string): Promise<void>,
 *   symlink(target: string, path: string): Promise<void>,
 *   rename?(from: string, to: string): Promise<void>,
 *   create?(p: string, t: string): Promise<boolean>,
 *   ancestor(name: string, of: string): Promise<{dir: string, content: string|null}|null>,
 *   run(argv: string[], opts?: {cwd?: string, timeoutMs?: number}): Promise<{exitCode: number, stdout: string, stderr: string}|null>,
 *   pid: number|undefined,
 *   claudePid?: number,
 *   env(name: string): string|undefined,
 *   home: string,
 *   tmp: string,
 *   platform: 'linux'|'darwin'|'win32',
 *   sha256(t: string): Promise<string>
 * }} Io
 * `pid` is the hook process's pid. A Claude mod instead supplies the host's `claudePid`.
 * `rename` applies to disk paths; a caller without it writes in place.
 * `create` is an exclusive create: true when this call made
 * the file, false when the path already existed; any other failure rejects. A caller without it
 * checks `exists` and writes.
 */

const DRIVE = /^[A-Za-z]:/;

/** The separator a path spells: backslash only when it has no slash. */
function sepOf(p) {
  return p.includes('\\') && !p.includes('/') ? '\\' : '/';
}

/** Split into {prefix, abs, segs}; prefix is a drive ('C:') or ''. */
function parse(p) {
  const m = DRIVE.exec(p);
  const prefix = m ? m[0] : '';
  const rest = p.slice(prefix.length);
  const abs = /^[\\/]/.test(rest);
  const segs = rest.split(/[\\/]+/).filter((s) => s !== '');
  return { prefix, abs, segs };
}

function build(prefix, abs, segs, sep) {
  const body = segs.join(sep);
  if (abs) return prefix + sep + body;
  const out = prefix + body;
  return out === '' ? '.' : out;
}

function fold(abs, segs) {
  const out = [];
  for (const s of segs) {
    if (s === '.') continue;
    if (s === '..') {
      if (out.length && out[out.length - 1] !== '..') out.pop();
      else if (!abs) out.push('..');
      continue;
    }
    out.push(s);
  }
  return out;
}

function normalizeWith(p, sep) {
  const { prefix, abs, segs } = parse(p);
  return build(prefix, abs, fold(abs, segs), sep);
}

/** Collapse '.', '..' and repeated separators; output keeps the input's separator. */
export function normalize(p) {
  return normalizeWith(p, sepOf(p));
}

/** Join parts and normalize; the separator is the first one any part spells. */
export function join(...parts) {
  const live = parts.filter((s) => s !== '');
  if (live.length === 0) return '.';
  const first = live.find((s) => /[\\/]/.test(s));
  const sep = first === undefined ? '/' : sepOf(first);
  // A later part never resets the path (unlike resolve): drop its leading separator.
  const glued = live.map((s, i) => (i === 0 ? s : s.replace(/^[\\/]+/, ''))).join(sep);
  return normalizeWith(glued, sep);
}

/**
 * A Glob pattern as `tree` takes it: `glob` is matched below `path`, so the fixed start of an absolute or a ./ or ../
 * pattern becomes the path. `path` is where a relative pattern is searched. A pattern that ends in / means the files there.
 */
export function splitGlob(pattern, path) {
  const slashes = DRIVE.test(pattern) ? pattern.replace(/\\/g, '/') : pattern;
  const glob = slashes.endsWith('/') ? `${slashes}*` : slashes;
  if (!isAbsolute(glob) && !/^\.\.?\//.test(glob)) return { path, glob };
  const start = glob.match(/^(?:[^*?[{]*\/)?/)[0];
  return { path: isAbsolute(start) ? join(start) : join(path || '.', start), glob: glob.slice(start.length) };
}

export function dirname(p) {
  const sep = sepOf(p);
  const { prefix, abs, segs } = parse(p);
  segs.pop();
  if (segs.length === 0) return abs ? prefix + sep : prefix || '.';
  return build(prefix, abs, segs, sep);
}

export function basename(p) {
  const { segs } = parse(p);
  return segs.length ? segs[segs.length - 1] : '';
}

export function isAbsolute(p) {
  return /^([A-Za-z]:)?[\\/]/.test(p);
}

/** Path from `from` to `to`; two drives give `to` normalized. */
export function relative(from, to) {
  const sep = sepOf(from);
  const a = parse(normalize(from));
  const b = parse(normalize(to));
  if (a.prefix.toLowerCase() !== b.prefix.toLowerCase()) return normalizeWith(to, sep);
  let i = 0;
  while (i < a.segs.length && i < b.segs.length && a.segs[i] === b.segs[i]) i++;
  const up = a.segs.slice(i).map(() => '..');
  return up.concat(b.segs.slice(i)).join(sep);
}
