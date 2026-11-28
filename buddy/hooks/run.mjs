// buddy hook launcher — cross-platform.
//
// Claude Code always runs on a system Node (it requires Node >= 20), so
// `node run.mjs <event>` is a portable hook entry point on every OS. Its only
// job is to resolve a Python interpreter (python3 -> python -> `py -3`) and run
// the Python dispatcher, since Python's interpreter name is not uniform across
// platforms (`python3` is absent on Windows; bare `python` is often absent on
// macOS). This is a thin shim, not a rewrite — buddy's logic stays in Python.
//
// stdin/stdout/stderr are inherited so the event JSON and any injected context
// pass straight through. Fail-open: any launcher error exits 0 (buddy is
// non-blocking); only an intentional pre-tool-use judge block (exit 2) is
// forwarded to Claude Code. Claude Code's PID is passed as BUDDY_HOOK_PPID so
// the Python side keys the by-ppid index on Claude Code, not on this launcher.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const dispatch = join(HERE, 'hook_dispatch.py');
const event = process.argv[2] || '';

// pre-tool-use is a no-op unless a judge is on: hook_entry.run_pre_tool_use returns 0 at once when
// neither BUDDY_JUDGE_ENABLED nor BUDDY_CS_JUDGE_ENABLED is "true". It runs on EVERY tool call, so
// starting Python just to learn that cost a second process start per call (a shell, node and
// Python on Windows). The launcher applies the same rule and starts nothing in the common case.
//
// The rule is hook_dispatch.py's, kept in step with it: judge.env fills a variable only when the
// environment has not set it (load_judge_env, override=False); a value may be quoted; the one
// `${VAR:-default}` form is resolved; only the exact string "true" turns a judge on; a missing or
// unreadable judge.env sets nothing. Anything this reader cannot decide falls through to Python.
const JUDGE_FLAGS = ['BUDDY_JUDGE_ENABLED', 'BUDDY_CS_JUDGE_ENABLED'];
const UNDECIDED = Symbol('undecided');

// The value judge.env gives `key`, or undefined when it does not set it. The FIRST assignment wins:
// once the loader has set a variable, a later line for it sees it in the environment and skips it.
// The `${VAR:-default}` form reads the environment at that point of the loop, which an earlier
// judge.env line may have changed; when VAR is unset here the answer is UNDECIDED.
function judgeEnvValue(text, key) {
  for (const raw of text.split(/\r?\n/)) {
    let line = raw.trim();
    if (!line || line.startsWith('#') || !line.includes('=')) continue;
    if (line.startsWith('export ')) line = line.slice('export '.length);
    const i = line.indexOf('=');
    if (line.slice(0, i).trim() !== key) continue;
    let val = line.slice(i + 1).trim();
    if (val.length >= 2 && val[0] === val[val.length - 1] && (val[0] === "'" || val[0] === '"')) val = val.slice(1, -1);
    const m = /^\$\{(\w+):-(.*)\}$/.exec(val);
    if (m) {
      if (process.env[m[1]] === undefined) return UNDECIDED;
      val = process.env[m[1]];
    }
    return val;
  }
  return undefined;
}

function noJudgeOn() {
  let text = null;
  for (const flag of JUDGE_FLAGS) {
    let val = process.env[flag];
    if (val === undefined) {
      if (text === null) {
        try {
          text = readFileSync(join(HERE, 'judge.env'), 'utf8');
        } catch {
          text = ''; // no readable file: nothing is set, so no judge is on
        }
      }
      val = judgeEnvValue(text, flag);
    }
    if (val === 'true' || val === UNDECIDED) return false;
  }
  return true;
}

// Interpreter candidates, in preference order.
const candidates = [
  ['python3', []],
  ['python', []],
  ['py', ['-3']],
];

function run() {
  if (!event || !existsSync(dispatch)) return 0;
  if (event === 'pre-tool-use' && noJudgeOn()) return 0;
  // Run the dispatcher DIRECTLY with each candidate in turn; there is no separate
  // probe spawn. A probe costs one full interpreter start per hook call, and where
  // `python3` is a version-manager shim (pyenv) that start is ~55 ms of pure shim
  // overhead — measured 78 ms for `python3 -c ''` against 23 ms for the real binary,
  // paid on every PreToolUse/PostToolUse.
  //
  // The probe's one job — rejecting an interpreter that is not really Python, such as
  // the Windows Store app-execution-alias stub — is kept by reading the exit status.
  // hook_dispatch.py returns 0, or 2 for the intentional pre-tool-use block, on every
  // path (it catches its own exceptions), so any other status means the interpreter
  // itself failed to run it: fall through to the next candidate. The stub exits
  // without reading stdin, so the next candidate still receives the event JSON.
  for (const [cmd, pre] of candidates) {
    const res = spawnSync(cmd, [...pre, dispatch, event], {
      stdio: 'inherit',
      env: { ...process.env, BUDDY_HOOK_PPID: String(process.ppid) },
    });
    if (res.error) continue; // not found / not executable — next candidate
    if (res.status === 2) return 2; // the intentional block — forward it
    if (res.status === 0) return 0;
    // Any other status (nonzero stub, interpreter crash, killed): next candidate.
  }
  return 0; // no working interpreter — fail open
}

process.exit(run());
