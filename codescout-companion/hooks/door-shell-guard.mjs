
// PreToolUse hook — refuse a `codescout call` / `codescout box` / `codescout doc create|update`
// Bash command whose text the shell would expand before codescout reads it. The native-Bash
// twin of the gate in codescout's run_command (`door_shell_hazard`, src/util/path_security.rs;
// step 2.6b in src/tools/run_command/inner.rs): same detection, same error and hint text.
//
// The door verbs take a markdown body, and markdown carries backticks and `$`. In an
// unquoted heredoc (`<<EOF`), a double-quoted JSON argument or a double-quoted `--body` the
// shell runs the backticks and expands the `$` before codescout reads a byte, with no report.
//
// The command is read by the quote rules of bash (`readShell` in core/pre-tool.mjs): quotes, `$'…'`,
// `#` comments, `$(…)`, `${…}`, backticks, arithmetic, and heredoc bodies, several to a line. So a
// heredoc or a door call inside `"$(…)"` counts like one outside.
//
// Checked, only when the command, without its comments and heredoc bodies, runs `codescout call`,
// `codescout box`, `codescout doc create` or `codescout doc update` at an unquoted position,
// with or without a path prefix, the command word itself also in quotes:
//   - an unquoted `<<` / `<<-` whose delimiter word, any word, holds no quote and no backslash;
//   - for call and box only: a double-quoted word that starts with `{` and holds an unescaped
//     backtick or `$`;
//   - for doc create|update only: a double-quoted word that directly follows `--body`
//     (`--body "…"` or `--body="…"`, the flag a whole word, also over a backslash-newline) and
//     holds an unescaped backtick or `$`.
// Not checked: any other argument (`--project "$PWD"`, `--title "$X"` may expand on purpose),
// `codescout doc get|find|…`, and anything inside single quotes. `<<'EOF'`, `<<"EOF"` and
// `<<\EOF` are safe; `<<<` takes no body; `--body -` and `--body '…'` are safe.
//
// One exemption: a command that the checks above refuse runs when, from the first place that can
// be judged to its END, the only expansion is `$NAME` or `${NAME}` of a name that the command sets
// before that place. The place is the first `<<` that is not visibly quoted (`<<'`, `<<"`, `<<\x`;
// the last two `<` of `<<<` count, as `\<<<X` opens a heredoc), `<` + backslash-newline (a split
// opener), `"{` or `--body "`, wherever it stands. When the refusal names a heredoc, a `"{` or
// `--body "` in front of the first door call is no such place: the checks have already passed it,
// so JSON text of an earlier command does not refuse a safe heredoc. A name is set at command
// position: `NAME=`, `NAME+=`, `for NAME in`, `read NAME…`. In the scanned text `\` skips the next
// character; a backtick, `$` before one of `( { [ 0-9 @ * # ? $ ! - \`, and a name followed by
// backslash-newline are live. So no heredoc body boundary is read, and a later `$(…)` keeps the
// refusal although it may be fine.
//
// Not protected by the exemption:
//   - an assignment that did not run or ran in a subshell (`false && K=1`, `(K=1)`), or that is
//     text in an earlier quoted string or quoted heredoc;
//   - text that only looks like an assignment (an argument on a continued line, `echo export K=1`),
//     or a prefix of an earlier command (`K=1 cmd; … $K`);
//   - a prefix assignment, `K=v cmd <<EOF`, expands `$K` to the old value;
//   - a name that is set but empty;
//   - `\\` and backslash-newline in a body are still changed by the shell.
//   - when the refusal names a heredoc: a live `"{` or `--body "` word in front of the first door call
//     that the checks do not judge for this verb (JSON beside a doc verb).
//
// Not seen by the checks:
//   - a quoted command word whose path holds a space;
//   - in `$(…)`, the pattern `b|esac)`, or a `case` after `function f {`, `coproc N {` or `]] then`, with a
//     `<(…)` as its word, or with a backslash-newline at a keyword;
//   - a `'"'` in the word of `"${x:-…}"`, which only bash outside its posix mode reads as quoted;
//   - JSON glued from single-quoted and double-quoted parts, the usual way to insert a value.
//
// The detection has the rules of the Rust: the two repositories cannot share a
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
