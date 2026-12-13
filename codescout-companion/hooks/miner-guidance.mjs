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

export const MINER_LESSON_CAP = 2000;

const GUIDE_FALLBACK = 'Your guide did not load: call get_guide("context-miner") first.';

// `context-miner` and `<plugin>:context-miner`, nothing else: not `context-miner-v2`, not `a:b:context-miner`.
export function isMinerAgent(agentType) {
  return typeof agentType === 'string' && /^(?:[A-Za-z0-9_.-]+:)?context-miner$/.test(agentType);
}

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
    return `${head}\nNo miner box yet. Before your first entry, run: codescout box new${project} ${templateDir} --title "Context miner log", then run the commit lines it prints. If the command is refused, file nothing: write \`Filed: none (miner box not set up)\` and finish the brief.`;
  }
  const lines = out.split('\n');
  if (lines.at(-1) === '') lines.pop();
  let used = 0;
  let kept = 0;
  for (const line of lines) {
    const size = Buffer.byteLength(line, 'utf8') + 1;
    if (used + size > MINER_LESSON_CAP) break;
    used += size;
    kept += 1;
  }
  let part = head;
  if (kept > 0) part += `\n${lines.slice(0, kept).join('\n')}`;
  if (kept < lines.length) part += `\n${lines.length - kept} more: codescout box${project} miner lessons`;
  return part;
}
