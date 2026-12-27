# How Claude Code renders an MCP call to a mod (measured 2026-11-24, 2.1.331, terminal)

For work on `codescout-display`. Design: `docs/superpowers/specs/2026-11-24-codescout-display-mod-design.md`.

- `ToolResult` is never raised for an MCP row (0 records). Draw from `ToolUse`; `e.props.tool` is `mcp__codescout__<tool>`.
- `ToolUse` renders several times for one call: input `{}`, the full input, `isRunning: true`, then the render with `output`. A probe that logs only the first state hides the rest.
- MCP `output` is `[{ type: "text", text }]`. Block 0 is codescout's reply; a hook note or a guide comes as a later block.
- **A recoverable codescout error is a normal result** with the body `{"ok": false, "error": …, "hint": …}`: `isErrored` is false.
- The shapes of a `read_file` reply are listed at the top of `codescout-companion/hooks/core/read-reply.mjs`. `N lines` in the header is the length of the file, or of the range asked for: not always the number of lines shown. A `json_path` read has the same header, but its lines are not lines 1 to N of the file.
- `edit_file` returns no diff: build it from `input.old_string` and `input.new_string`.
- A decoded JSON string can hold ESC and CR after the raw text was cleaned. Strip whole ANSI sequences after `JSON.parse`, or the engine refuses the tree.
- `claude plugin validate` refuses a hooks module that passes `$` to a function that is not a top-level declaration of the file.
