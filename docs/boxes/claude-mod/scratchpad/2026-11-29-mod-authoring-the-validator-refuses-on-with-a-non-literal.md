---
kind: entry
status: open
title: 'mod authoring: the validator refuses on() with a non-literal event name, and a StatusLine tree refuses a Text that holds an escape sequence'
created: 2026-11-29
entry_kind: friction
log:
- '2026-11-29 open created codescout:eac98f85-e112-4de3-a572-c77c448636b6'
status_since: 2026-11-29
---

Two refusals cost a rewrite each. `claude plugin validate` fails a loop `for (const event of [...]) on(event, ...)`: each `on("<event>", hook)` must be a literal call. A `ui.render` hook that returns `<Text>{ansi}</Text>` is skipped ("a text child holds a control character"): only `e.props.text` of `StatusLine` may hold SGR, so the answer is `next({ ...e, props: { ...e.props, text } })`, not a tree. Also `$.ui.status(text)` stays pinned until it is called with undefined, even after the module that set it is replaced.
