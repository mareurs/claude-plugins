// PreToolUse hook — enforce path-scoped constitution rules via a one-time-
// per-session deny. Port of constitution-guard.sh. The first time a tool
// touches a path matching a constitution rule this session, the call is denied
// with the rule text (the channel that reliably reaches the model); subsequent
// touches of already-surfaced rules are allowed. constitution-epoch-bump resets
// exposure after a compaction.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { readInput, denyPreToolUse, inputPath, isWriteOperation, resolveProjectRoot, resolveCodescoutBinary, isMain } from './lib.mjs';

const DEFAULT_STATE = { epoch: 0, seen_path_rules: [], global_surfaced_epoch: -1 };

// The decision as a function, so pre-edit-guards.mjs can run it in its own process. Returns the
// deny reason, or null to allow. It records the rules it surfaced, so a rule is denied once a session.
export function constitutionDenyReason(input) {
  if (!input) return null;
  if (!isWriteOperation(input)) return null;

  const sessionId = input.session_id || '';
  if (!sessionId) return null;

  const targetPath = inputPath(input);
  if (!targetPath) return null;

  const cwd = input.cwd || process.cwd();

  // Resolve rules via the codescout binary (PATH, then fallbacks — hook PATH is
  // often narrower than the shell's). Absent/failed → no enforcement (fail-open).
  const csBin = resolveCodescoutBinary(cwd);
  if (!csBin) return null;
  let raw;
  try {
    raw = execFileSync(csBin, ['constitution-check', '--path', targetPath, '--project', cwd], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return null;
  }

  let matches;
  try {
    matches = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!Array.isArray(matches) || matches.length === 0) return null;

  // Resolve cwd to the project root: a session started in a subdirectory used to
  // plant a stray .codescout/constitution-seen/ there, invisible to the root one.
  // docs/issues/archive/2026-08-31-buddy-session-dir-treats-cwd-as-project-root.md
  const stateFile = join(resolveProjectRoot(cwd), '.codescout', 'constitution-seen', `${sessionId}.json`);
  let state = { ...DEFAULT_STATE };
  if (existsSync(stateFile)) {
    try {
      const parsed = JSON.parse(readFileSync(stateFile, 'utf8'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        state = { ...DEFAULT_STATE, ...parsed };
        if (!Array.isArray(state.seen_path_rules)) state.seen_path_rules = [];
      }
    } catch {
      state = { ...DEFAULT_STATE };
    }
  }

  const key = (m) => `${m.tracker_id}/${m.id}`;
  const seen = new Set(state.seen_path_rules);
  const unseen = matches.filter((m) => !seen.has(key(m)));
  if (unseen.length === 0) return null;

  const reason = unseen.map((m) => `[${m.id}] ${m.title}\n${m.rule}`).join('\n\n');

  const newState = { ...state, seen_path_rules: [...state.seen_path_rules, ...unseen.map(key)] };
  try {
    mkdirSync(dirname(stateFile), { recursive: true });
    writeFileSync(stateFile, JSON.stringify(newState));
  } catch {
    /* best-effort persistence */
  }

  return reason;
}

// Standalone run (the hook entry in the Codex manifest and the tests): stdin in, deny JSON out.
if (isMain(import.meta.url)) {
  const reason = constitutionDenyReason(readInput());
  if (reason) denyPreToolUse(reason);
  process.exit(0);
}
