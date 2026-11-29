**Question:** which event a user-tier mod can read a session-bridge notice on, in a team organization (cc-plugin-sec-default seated outermost).

**Measured 2026-11-30, Claude Code 2.1.332, profile codemode:** a probe mod hooked prompt.submit, tool.call, turn.start, session.receive, prompt.attachment and classic.UserPromptSubmit. A notice from claude-plugins-b9 (post_notice, titles "toast probe" and "toast probe 2") reached the model at the next prompt as UserPromptSubmit additionalContext. prompt.submit saw the prompt with an empty result (no context key, no marker); turn.start carried only text and turnId; session.receive did not run; tool.call logged nothing with the marker. classic.UserPromptSubmit and prompt.attachment were skipped by cc-plugin-sec-default (the engine said so at each load).

**Result:** no open event carries a command hook's context, so session-toast cannot read a notice in a team profile. The toast route for a peer message (session.receive, native) was not tested here: no native peer message was sent.

**Open:** session-bridge's own hook output sets a top-level systemMessage ("Message from <name>: <title>", deliver.rs user_text_direct), which Claude Code shows on screen without any mod. Whether it showed in this run was not confirmed by the user at write time.
