
// PreToolUse hook — refuse a `codescout call` / `codescout box` / `codescout doc create|update`
// Bash command whose text the shell would expand before codescout reads it. The native-Bash
// twin of the gate in codescout's run_command (`door_shell_hazard`, src/util/path_security.rs;
// step 2.6b in src/tools/run_command/inner.rs): same detection, same error and hint text.
//
// The door verbs take a markdown body, and markdown carries backticks and `$`. In an
// unquoted heredoc (`<<EOF`), a double-quoted JSON argument or a double-quoted `--body` the
// shell runs the backticks and expands the `$` before codescout reads a byte, with no report.
//
// Checked, only when the command (heredoc bodies stripped) runs `codescout call`,
// `codescout box`, `codescout doc create` or `codescout doc update` at an unquoted position,
// with or without a path prefix:
//   - an unquoted `<<` / `<<-` whose delimiter is bare;
//   - for call and box only: a double-quoted word that starts with `{` and holds an unescaped
//     backtick or `$`;
//   - for doc create|update only: a double-quoted word that directly follows `--body`
//     (`--body "…"` or `--body="…"`, the flag a whole word) and holds an unescaped backtick
//     or `$`.
// Not checked: any other argument (`--project "$PWD"`, `--title "$X"` may expand on purpose),
// `codescout doc get|find|…`, and anything inside single quotes. `<<'EOF'`, `<<"EOF"` and
// `<<\EOF` are safe; `<<<` takes no body; `--body -` and `--body '…'` are safe.
//
// The detection is a port, line for line, of the Rust: the two repositories cannot share a
// file, so the table of the Rust unit test is repeated in door-shell-guard.test.sh.
//
// The decision is `doorDenyReason` in core/pre-tool.mjs (shared with pre-tool-guard.mjs and a Claude Code
// mod). This entry is the standalone run (the Codex manifest and the per-guard tests): stdin in,
// deny JSON out.
import { readInput, denyPreToolUse } from './lib.mjs';
import { nodeIo } from './io-node.mjs';
import { doorDenyReason } from './core/pre-tool.mjs';

// Fail open: a hook that throws must exit 0 with no output (a non-zero exit is a deny on Copilot CLI).
try {
  const reason = await doorDenyReason(readInput(), nodeIo());
  if (reason) denyPreToolUse(reason);
} catch {
  /* fail open */
}
process.exit(0);
