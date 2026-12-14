// The miner branch of the SubagentStart hook: what the context miner (agents/context-miner.md) gets
// instead of the generic tool routing. Its guide comes from the one source, `codescout guide
// context-miner`, and the open lessons of its own `miner` box come from `codescout box miner lessons`.
//
// Every binary call is bounded by a timeout and fails open: a missing binary, an older binary that has
// no `guide` (exit 2, empty stdout), a refusal or a timeout gives a fixed fallback text, never a throw.
// A hook that throws here would leave a subagent of all five Claude profiles without its bootstrap.
//
// The whole miner payload stays under 10,000 characters: Claude Code replaces a payload of about 10 KB
// with a preview. The guide is at most 4,000 bytes (codescout pins it) and the lessons part is cut at
// MINER_LESSON_CAP, so the size does not depend on what the miner box holds.
import { spawnSync } from 'node:child_process';
import { isMinerAgent } from './core/lib-core.mjs';

// The agent-type test lives in core/lib-core.mjs (no `node:` import, so the explore-inject core can ask it too).
export { isMinerAgent };

export const MINER_LESSON_CAP = 2000;

const GUIDE_FALLBACK = 'Your guide did not load: call get_guide("context-miner") first.';

// stdout of the binary on exit 0, or null on any failure: no binary, a timeout, a non-zero exit, a spawn
// error. The call is the hook's own, so codescout leaves it out of a count of an agent's calls.
function stdoutOf(binary, args, timeoutMs, cwd) {
  if (!binary) return null;
  try {
    const opts = {
      encoding: 'utf8',
      timeout: timeoutMs,
      maxBuffer: 4 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
      env: { ...process.env, CODESCOUT_CALLER: 'hook' },
    };
    if (cwd) opts.cwd = cwd;
    const r = spawnSync(binary, args, opts);
    if (r.error || r.status !== 0 || typeof r.stdout !== 'string') return null;
    return r.stdout;
  } catch {
    return null;
  }
}

// The guide text, or the fallback line when the binary cannot print it. An older binary has no `guide`
// subcommand and exits 2 with empty stdout; a refusal exits 2 too.
export function minerGuide(binary, timeoutMs = 3000) {
  const out = stdoutOf(binary, ['guide', 'context-miner'], timeoutMs);
  return out !== null && out.trim() !== '' ? out : GUIDE_FALLBACK;
}

// The Lessons part. `main` is the main checkout; `linked` is true in a linked worktree, where every box
// command takes `--project <main>` (without it a box call addresses the worktree, where `main` cannot see it).
export function minerLessons(main, binary, templateDir, linked, timeoutMs = 3000) {
  const project = linked ? ` --project ${main}` : '';
  const head = `## Lessons\nBox command: codescout box${project} miner`;
  const args = linked ? ['box', '--project', main, 'miner', 'lessons'] : ['box', 'miner', 'lessons'];
  const out = stdoutOf(binary, args, timeoutMs, main);
  if (out === null) {
    // The miner does not make the box (the ignore line and the commit lines are the parent's to run): it files nothing and
    // hands the exact command to the parent in its Filed line.
    return `${head}\nThere is no miner box in this project. File nothing. Write this as your Filed line: \`Filed: none (no miner box; the parent can make it with: codescout box${project} new ${templateDir} --title "Context miner log")\``;
  }
  // lessons.py prints ascending key order, so the newest lesson is the last line: keep the longest tail of whole
  // lines that fits, and count the older lines it dropped.
  const lines = out.split('\n');
  if (lines.at(-1) === '') lines.pop();
  let used = 0;
  let start = lines.length;
  while (start > 0) {
    const size = Buffer.byteLength(lines[start - 1], 'utf8') + 1;
    if (used + size > MINER_LESSON_CAP) break;
    used += size;
    start -= 1;
  }
  let part = head;
  if (start < lines.length) part += `\n${lines.slice(start).join('\n')}`;
  if (start > 0) part += `\n${start} more: codescout box${project} miner lessons`;
  return part;
}
