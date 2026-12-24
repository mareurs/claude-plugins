// The write-time checks of one tool call, over the io port (core/io.mjs).
//
// One core for the Node command hook (pre-edit-guards.mjs and the per-check entries) and for the
// Claude Code mod. No `node:` import here: a mod cannot load one.
//
//   - principal-stamp:       every call to a tool of the codescout server (rewrites the input)
//   - SDD cleanup:            run_command (deny if archived plan records do not match HEAD)
//   - worktree-write-guard:  codescout edit tools (deny)
//   - constitution-guard:    native and codescout edits (deny, once per rule and session)
//   - pre-edit-dirty-check:  native and codescout edits (advice, once per file and session)
//   - pre-edit-hint:         mcp__codescout__edit_code (advice, once per session)
//
// FAIL-OPEN CONTRACT: a check that throws is skipped, so one failure never hides the others.
import { join, isAbsolute, relative } from './io.mjs';
import { sddCleanupGuard } from './pre-tool.mjs';
import {
  gitLayout,
  inputPath,
  isCodescoutTool,
  isWriteOperation,
  resolveCodescoutBinary,
  resolveProjectRoot,
  skillHintText,
} from './lib-core.mjs';
import { readAgentPin, readAgentRoot, recordAgentPin } from './agent-records.mjs';
import { READ_ONLY_AGENTS } from './agent-hooks.mjs';

// ---------------------------------------------------------------------------------------------
// read-only-agent-guard — an Explore or Plan subagent does not write through the codescout file
// tools. The harness strips the native Edit and Write from those types, not these. `agent_type` is
// on a command-hook payload; the mod fills it from `$.agent.list()` (register.ts, toHookInput).
// run_command is not covered: the same tool also reads, and nothing in its input says which.

/** The deny text for a read-only agent type calling a codescout file writer, else null. */
export function readOnlyAgentDenyReason(input) {
  const type = String(input?.agent_type || '');
  if (!READ_ONLY_AGENTS.has(type)) return null;
  if (!isCodescoutTool(input, ['edit_code', 'edit_file', 'create_file'])) return null;
  return `READ-ONLY AGENT: a ${type} subagent does not write files. Describe the change in your answer and let the agent that dispatched you make it.`;
}

// ---------------------------------------------------------------------------------------------
// worktree-write-guard — block codescout write tools in a worktree without workspace() called.
// State: .cs-worktree-pending in the worktree root (created by worktree-activate, deleted by
// cs-activate-project).

// True when both paths resolve to the same directory (symlinks and a trailing slash do not
// matter). A path that cannot be resolved matches nothing.
async function sameDir(a, b, io) {
  try {
    if (!(await io.exists(a)) || !(await io.exists(b))) return false;
    return (await io.realpath(a)) === (await io.realpath(b));
  } catch {
    return false;
  }
}

/** The deny reason of a codescout write in a pending worktree, or null to allow. */
export async function worktreeWriteDenyReason(input, io) {
  if (!input) return null;

  // Only act on codescout write tools, regardless of the host's MCP naming.
  if (!isCodescoutTool(input, ['edit_code', 'edit_file', 'create_file'])) return null;

  const cwd = input.cwd || '';
  if (!cwd) return null;

  // A subagent that activated its own project, and pins no other, writes there and not where
  // the session's cwd says.
  if (input.tool_input?.workspace === undefined && (await readAgentRoot(input, io))) return null;

  // Inside a git work tree, in a linked worktree (git-common-dir != git-dir): read from `.git`
  // in place, no process.
  // git resolves a symlinked cwd to its real directory first, and so does this: the deny text
  // names the real top level, as `git rev-parse --show-toplevel` does.
  const layout = await gitLayout(await io.realpath(cwd), io);
  if (layout === null || !layout.isLinkedWorktree) return null;

  const wtRoot = layout.topLevel;
  if (!wtRoot) return null;

  if (!(await io.exists(join(wtRoot, '.cs-worktree-pending')))) return null;

  // A call pinned to THIS worktree names its own target, so it cannot land in the
  // wrong repo — the only thing this guard protects. Let it through without
  // `workspace(action="activate")`: activation is shared by every session of the
  // codescout server, so concurrent worktree subagents that each activate their own
  // tree race each other. Only an exact match passes; a pin to any other path, a
  // relative path or an empty string still falls through to the deny below.
  const pin = input.tool_input && input.tool_input.workspace;
  if (typeof pin === 'string' && pin && isAbsolute(pin) && (await sameDir(pin, wtRoot, io))) return null;

  return `⛔ WORKTREE WRITE BLOCKED: workspace must be called first.

You are in a worktree at: ${wtRoot}
codescout is still pointing at the main repo — a write now would silently modify the wrong file.

Fix: call workspace(action="activate", path="${wtRoot}") then retry this tool.
If codescout is no longer configured, delete ${wtRoot}/.cs-worktree-pending manually to unblock.

To clean up a finished worktree: use git worktree prune (not git worktree remove —
that requires the directory to still exist). Run prune from the main repo, then
start a new session from the main repo directory.`;
}

// ---------------------------------------------------------------------------------------------
// relative-write-guard — codescout resolves a relative path against its ACTIVE project, and the
// shell cwd does not move it. A session whose cwd is a linked worktree but whose active project is
// another checkout writes there (friction 2026-12-14, codescout box quality/frictions: edit_file
// from a worktree changed the shared main checkout). The active project is the one the session
// declared (the codescout-active record, written by workspace(activate) and EnterWorktree), else
// the one it was launched in (CLAUDE_PROJECT_DIR). It acts only when that project is another checkout
// of the same repository; when it is unknown or belongs to another repository the guard allows.
//
// A subagent sent to a linked worktree mostly keeps the cwd of the main checkout and pins each call, so
// its cwd says nothing: its last pin does (pinnedElsewhere). Measured 2026-12-24 on 320 subagents that
// pinned a worktree: 22 relative writes lacked the pin, all were meant for the worktree, 10 changed the
// wrong checkout.

/** The project the session declared, else the one it was launched in, else ''. */
async function sessionProject(input, io) {
  const profile = io.env('CLAUDE_CONFIG_DIR') || join(io.home, '.claude');
  const declared = input.session_id ? await io.read(join(profile, 'codescout-active', input.session_id)) : null;
  return (declared || '').trim() || io.env('CLAUDE_PROJECT_DIR') || '';
}

/**
 * The deny reason of a subagent's unpinned relative write into the main checkout, when its last pin is a
 * linked worktree of that repository; or null. A subagent that activated a linked worktree works there,
 * whatever it pins to read.
 */
async function pinnedElsewhere(input, path, io) {
  const pin = await readAgentPin(input, io);
  if (!pin) return null;
  const pinned = await gitLayout(await io.realpath(pin).catch(() => ''), io);
  if (pinned === null || !pinned.isLinkedWorktree) return null;
  const known = (await readAgentRoot(input, io)) || (await sessionProject(input, io));
  const active = known || input.cwd;
  const layout = await gitLayout(await io.realpath(active).catch(() => ''), io);
  if (layout === null || layout.isLinkedWorktree || !(await sameDir(layout.commonDir, pinned.commonDir, io))) return null;
  const root = known || layout.topLevel;
  // `.worktrees/<name>/…` from the main checkout already leads into the worktree.
  const inside = relative(pinned.topLevel, join(await io.realpath(root), path));
  if (!/^\.\.([/\\]|$)/.test(inside) && !isAbsolute(inside)) return null;
  return `⛔ RELATIVE PATH WITHOUT workspace: \`${path}\` resolves in ${root}, the main checkout. Your last pinned call was in the worktree ${pin}.
Fix: repeat this call with workspace="${pin}". If you mean the main checkout, pass workspace="${root}".
To stop pinning each call: workspace(action="activate", path="${pin}").`;
}

/** The deny reason of a relative-path codescout write that lands in another checkout than the one worked in, or null. */
export async function relativeWriteDenyReason(input, io) {
  if (!input) return null;
  if (!isCodescoutTool(input, ['edit_code', 'edit_file', 'create_file'])) return null;
  const cwd = input.cwd || '';
  if (!cwd) return null;

  const toolInput = input.tool_input || {};
  if (typeof toolInput.workspace === 'string' && toolInput.workspace) return null;
  const path = typeof toolInput.path === 'string' ? toolInput.path : '';
  // `@ack_…` is a handle codescout gave out: the target behind it is an absolute path.
  if (!path || isAbsolute(path) || /^(~|@ack_)/.test(path)) return null;

  const elsewhere = await pinnedElsewhere(input, path, io);
  if (elsewhere) return elsewhere;

  // A subagent that activated its own project writes there, and not where the session's cwd says.
  if (await readAgentRoot(input, io)) return null;

  const layout = await gitLayout(await io.realpath(cwd), io);
  if (layout === null || !layout.isLinkedWorktree || !layout.topLevel) return null;
  const wtRoot = layout.topLevel;

  // The `.cs-worktree-pending` guard above already refuses a worktree that was never activated.
  if (await io.exists(join(wtRoot, '.cs-worktree-pending'))) return null;

  const active = await sessionProject(input, io);
  if (!active) return null;
  if (await sameDir(active, wtRoot, io)) return null;
  // Only another checkout of THIS repository is the wrong place: a project of another repository
  // says nothing about where this worktree's files belong.
  const activeLayout = await gitLayout(await io.realpath(active).catch(() => ''), io);
  if (activeLayout === null || !(await sameDir(activeLayout.commonDir, layout.commonDir, io))) return null;

  return `⛔ RELATIVE PATH IN A WORKTREE: \`${path}\` resolves in ${active}, not in the worktree ${wtRoot} where this session works.
codescout resolves a relative path against its active project; the shell cwd does not move it.
Fix: pass workspace="${wtRoot}" with this call, or an absolute path: ${join(wtRoot, path)}`;
}

// ---------------------------------------------------------------------------------------------
// constitution-guard — enforce path-scoped constitution rules via a one-time-per-session deny.
// The first time a tool touches a path matching a constitution rule this session, the call is
// denied with the rule text (the channel that reliably reaches the model); later touches of
// already-surfaced rules are allowed. constitution-epoch-bump resets exposure after a compaction.

const DEFAULT_STATE = { epoch: 0, seen_path_rules: [], global_surfaced_epoch: -1 };

/**
 * Does the project hold a constitution? `codescout constitution-check` reads the collection named
 * `constitution` of the git root at or above `--project`: any folder `docs/boxes/<box>/constitution/`
 * that holds a `readme.md` (codescout src/librarian/tools/constitution_check.rs `COLLECTION`,
 * `load_collection_lenient` -> `resolve` -> `collection_addresses` in
 * src/librarian/lifecycle/{collection,box_folder}.rs; `has_readme` accepts any case). Checked with
 * strace: the binary lists docs/boxes/<box>/<collection> and opens nothing else for a rule source.
 * The readme-key fallback of `resolve` (`<box>-<collection>` equal to "constitution") cannot match:
 * a joined key always holds a '-'. No git root, no rules.
 * Needs codescout >= f5f960865 (2026-11-26, box-based constitutions): older binaries read catalog
 * trackers tagged `constitution`, and this pre-check skips those projects.
 */
async function hasConstitution(cwd, io) {
  if (!cwd) return false;
  // Mirror the binary: canonicalize `--project`, then the nearest ancestor holding any `.git`
  // (file or directory, whatever it says: lookup_git_root only tests existence). Not gitLayout.
  const hit = await io.ancestor('.git', await io.realpath(cwd));
  if (!hit) return false;
  const boxes = join(hit.dir, 'docs', 'boxes');
  for (const box of await io.list(boxes)) {
    const files = await io.list(join(boxes, box, 'constitution'));
    if (files.some((f) => f.toLowerCase() === 'readme.md')) return true;
  }
  return false;
}

/**
 * The deny reason for the constitution rules a write surfaces for the first time this session, or
 * null to allow. It records the rules it surfaced, so a rule is denied once a session.
 */
export async function constitutionDenyReason(input, io) {
  if (!input) return null;
  if (!isWriteOperation(input)) return null;

  const sessionId = input.session_id || '';
  if (!sessionId) return null;

  const targetPath = inputPath(input);
  if (!targetPath) return null;

  const cwd = input.cwd || '';

  // The binary has nothing to read in a project without a constitution: skip the process.
  if (!(await hasConstitution(cwd, io))) return null;

  // Resolve rules via the codescout binary (PATH, then fallbacks — hook PATH is
  // often narrower than the shell's). Absent/failed → no enforcement (fail-open).
  const csBin = await resolveCodescoutBinary(cwd, io);
  if (!csBin) return null;
  let raw;
  try {
    const res = await io.run([csBin, 'constitution-check', '--path', targetPath, '--project', cwd]);
    if (!res || res.exitCode !== 0) return null;
    raw = res.stdout;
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
  const stateFile = join(await resolveProjectRoot(cwd, io), '.codescout', 'constitution-seen', `${sessionId}.json`);
  let state = { ...DEFAULT_STATE };
  const text = await io.read(stateFile);
  if (text !== null) {
    try {
      const parsed = JSON.parse(text);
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
    await io.write(stateFile, JSON.stringify(newState));
  } catch {
    /* best-effort persistence */
  }

  return reason;
}

// ---------------------------------------------------------------------------------------------
// pre-edit-dirty-check — warn before editing a file that carries uncommitted changes that no edit
// through this hook accounts for.
//
// WHY, AND WHY AT EDIT TIME
// `git commit -- <paths>` commits the WORKING TREE at those paths, not the index. On a shared
// checkout your edit and whatever a concurrent session already wrote to the same file land
// together, under your message. Such captures are recorded in codescout's
// docs/issues/2026-08-31-peer-commit-captures-another-sessions-working-tree.md, and its remedy
// table shows explicit pathspecs do NOT defeat the co-edited-file layer (instance 5, e0525462):
// both diffs merge in the working tree before `add` ever runs.
//
// codescout's scripts/pre-commit-unreviewed-content.sh already covers COMMIT time. By then the
// diffs have entangled and the only move is to disentangle them. This fires at EDIT time, before
// entry into that state. The bug file's own words: "It narrows the window, it does not close it."
//
// WHAT IT DOES NOT COVER — say this plainly or it will be credited with coverage it does not have:
//   * Matchers see TOOL CALLS. `sed -i`, `tee` and heredoc redirects driven through native `Bash`
//     are invisible here, and that is a path agents actually use.
//   * Linked worktrees share no working tree, so a peer in one cannot appear in this check and is
//     not a hazard it addresses.
//   * It reports UNCOMMITTED state only. A peer who has already committed is silent here and
//     always was.
//
// It warns; it never denies.
//
// `git status` stays a process (`io.run`): the mod's `$.vcs.status` measured about 42 ms, slower
// than the process-free promise, and was not proven process-free.

/**
 * The advisory text for a file with uncommitted changes, or null for no advice. It records the
 * file as seen, so it speaks once per file.
 */
export async function dirtyCheckContext(input, io) {
  if (!input) return null;
  if (!isWriteOperation(input)) return null;

  const targetPath = inputPath(input);
  if (!targetPath) return null;

  const sessionId = input.session_id || '';
  if (!sessionId) return null;

  const cwd = input.cwd || '';
  const projectRoot = await resolveProjectRoot(cwd, io);

  // Resolved ONCE, immediately, so every downstream use agrees. `targetPath` is
  // frequently project-relative, and a relative path resolves against the process cwd -- the
  // session's cwd, not `projectRoot` -- so a session working from a subdirectory (e.g. this
  // plugin's own `.buddy`) printed a path with a spurious cwd-offset prefix and hashed a different
  // marker key per spelling of the same file (bare path vs. after a rename).
  // For a subagent that activated its own project, the server resolves a relative path there
  // (an explicit `workspace=` wins). The marker stays under the session's own project.
  let base = projectRoot;
  if (!isAbsolute(targetPath)) {
    const root = await readAgentRoot(input, io);
    const pin = input.tool_input?.workspace;
    if (root) base = typeof pin === 'string' && isAbsolute(pin) ? pin : root;
  }
  const absTargetPath = isAbsolute(targetPath) ? targetPath : join(base, targetPath);

  // One marker per (session, path). Read BEFORE writing, or the first edit of a
  // contested file would mark it and then find itself already marked.
  const marker = join(
    projectRoot,
    '.buddy',
    sessionId,
    `edited-${(await io.sha256(absTargetPath)).slice(0, 16)}`,
  );
  const alreadySeen = await io.exists(marker);

  // Written on EVERY edit, clean or dirty — that is what makes dirt this session
  // created distinguishable from dirt it inherited. Best-effort: a failed write
  // re-warns later, which is the safe direction.
  try {
    await io.write(marker, '');
  } catch {
    /* best-effort */
  }

  // Bounded noise: one warning per path per session. A guard that repeats itself
  // on every keystroke trains the reader to skip it.
  if (alreadySeen) return null;

  // A failed run is null — not a repo, git absent, path outside the tree. Null is UNKNOWN,
  // never CLEAN, and an unknown must not warn either: a warning we cannot substantiate is the
  // noise that kills the signal.
  let status = null;
  try {
    const res = await io.run(['git', 'status', '--porcelain', '--', targetPath], { cwd: base });
    if (res && res.exitCode === 0) status = res.stdout.trim();
  } catch {
    status = null;
  }
  if (status === null || status === '') return null;

  // A file in another project is named in full: a relative name would read as the session's own.
  const rel = base === projectRoot ? relative(projectRoot, absTargetPath) || targetPath : absTargetPath;

  // Claim only what the check can observe, and note that those are two different
  // scopes. `git status` proves the content is uncommitted. The MARKER set proves
  // something narrower and about ourselves: no write THROUGH THIS HOOK was
  // recorded. Authorship is neither, and is not observable from a PreToolUse
  // payload at all -- so the headline states the hook's own records and leaves the
  // world alone.
  //
  // The earlier headline read "...that this session did not write", which fires on
  // the session's OWN work whenever the write bypassed this hook: edit_code's LSP
  // rename touches files the call never names, and a librarian `doc(...)` write
  // happens server-side with no PreToolUse payload at all. On a docs-heavy session
  // the librarian route dominates by call volume.
  // codescout:docs/issues/2026-09-14-the-dirty-check-reports-any-write-it-did-not-mediate-as-another-sessions.md
  //
  // Why the wording is fixed here rather than the detection widened: marking the
  // librarian route is not available to this hook. `doc()` addresses artifacts by
  // ID, not by path -- `doc(action="update", id="dd98...")` carries no path to hash
  // a marker from -- so mediating it needs catalog access the hook does not have.
  // Softening the claim needs none of that and cannot be reopened by a write path
  // nobody has invented yet.
  return (
    `[cs-hint] \`${rel}\` has uncommitted changes that no edit through this hook accounts for.\n` +
      `\n` +
      `That is a statement about THIS HOOK'S RECORDS, not about who wrote the file. It sees\n` +
      `Edit, Write, edit_code, edit_file and create_file, and nothing else. Your own writes via\n` +
      `a librarian \`codescout call doc\` call, an edit_code rename touching files it did not name, or a\n` +
      `native \`sed\`/\`tee\`, all leave exactly this trace.\n` +
      `\n` +
      `Why it is worth a line anyway: on a shared checkout \`git commit -- <path>\` commits the\n` +
      `WORKING TREE there, so if the change IS a peer's, it lands under your message. Such\n` +
      `captures are recorded in codescout's\n` +
      `docs/issues/2026-08-31-peer-commit-captures-another-sessions-working-tree.md.\n` +
      `\n` +
      `To find out whose — worth doing only if you do not already recognise the change as yours:\n` +
      `\n` +
      `    ./scripts/file-provenance.py ${rel}    # codescout repo; ~20s, scans transcripts\n` +
      `\n` +
      `Then ask the holder if it is theirs and live. Editing is fine once you know — this is\n` +
      `a check, not a refusal. Scope: this working tree's uncommitted state only; a peer in a\n` +
      `linked worktree, or one who already committed, cannot appear here.`
  );
}

// ---------------------------------------------------------------------------------------------
// principal-stamp — stamp the calling principal onto codescout tool arguments.
//
// WHY THIS EXISTS
// A subagent and its parent share CLAUDE_CODE_SESSION_ID, the OS process, the MCP connection and
// clientInfo, so nothing on the wire tells the codescout server which of the two it is currently
// serving. It therefore keeps one guide ledger for both, and a subagent's calls mark the parent's
// topics as delivered. Measured 2026-09-14 (codescout:context-injection-session-log:W-3): a single
// subagent dispatch cost the parent 2 re-deliveries of guides it already held -- a full
// `tracker-conventions` body, then `librarian` section "Filter Syntax" -- on an otherwise
// byte-identical repeated call. With this stamp: 0, over two dispatches, while the subagent still
// received its own guides.
//
// This hook supplies the identity. The server strips the key before any tool sees it
// (codescout:src/tools/session_key.rs::principal_from_arguments), so no tool's argument schema
// ever meets it.
//
// NO permissionDecision -- DELIBERATE, AND THE POINT IS EASY TO MISS.
// `updatedInput` is honored on its own. Verified 2026-09-14 against the shipped Claude Code
// 2.1.270 binary rather than the docs, which do not state it: the PreToolUse schema declares
// permissionDecision / permissionDecisionReason / updatedInput / additionalContext as four
// INDEPENDENT optionals, and both composition paths attach updatedInput without consulting the
// decision -- `O = deny?{deny:..}:ask?{ask:..}:allow?{allow:!0}:{}; if(d) O.updatedInput=d;` --
// while the precedence map `{deny:3, ask:2, allow:1, none:0}` makes "no decision" a real state
// one rank BELOW allow.
//
// So emitting `permissionDecision:'allow'` here would not help the stamp land; it would silently
// auto-approve every codescout call this hook matches -- including run_command and edit_code --
// and outrank every hook that correctly stays silent. Staying silent does not approve; "allow"
// does. A sibling hook (explore-inject.mjs) does pair the two, but it matches only `Agent`, where
// the blast radius is one dispatch rather than every tool call a subagent makes.
//
// EXCEPT IN AUTO MODE, where this hook stamps nothing -- see the guard below the agent_id check.
// There, a rewritten input voids auto mode's review.
//
// Fail-open throughout: a hook that broke a tool call over its own stamping would cost more than
// the over-delivery it prevents.

// The argument key the server consumes and strips. Must stay byte-identical to
// codescout:src/tools/session_key.rs::PRINCIPAL_ARG_KEY.
const KEY = 'dev.codescout.mcp/agentId';

// Server-scoped, not tool-scoped, and the asymmetry is the reason.
// Missing a codescout server under a different name costs exactly the status quo
// (no stamp, over-delivery as before). Stamping a FOREIGN MCP server injects an
// unknown key into a tool input we do not own, which a strict schema may reject
// -- breaking a call that works today. Only one of those two errors is a
// regression, so the matcher refuses anything it cannot attribute to codescout.
// Override (CS_PRINCIPAL_STAMP_SERVER) for an install that names the server differently; that is
// the escape hatch, since no in-band way exists to ask a tool name who serves it.

/**
 * The tool input with the principal added, or null for no change.
 * @returns {Promise<object|null>}
 */
export async function principalStampInput(input, io) {
  if (!input) return null;
  const server = io.env('CS_PRINCIPAL_STAMP_SERVER') || 'codescout';

  // `mcp__<server>__<tool>`. A server name may itself contain single underscores,
  // so split on the double and read position 1 rather than matching a prefix.
  const parts = String(input.tool_name || '').split('__');
  if (parts.length < 3 || parts[0] !== 'mcp' || parts[1] !== server) return null;

  // No agent_id => this call is the session's own parent, and stamping NOTHING is
  // the correct signal rather than a gap: the server reads absence as "restore the
  // parent's own ledger" (principal_from_arguments' doc comment). A parent's
  // PreToolUse payload carries no agent_id at all -- measured, not assumed.
  const agentId = input.agent_id;
  const sessionId = input.session_id;
  if (!agentId || !sessionId) return null;

  // AUTO MODE: STAMP NOTHING. Claude Code 2.1.326 can review a call server-side,
  // exactly as the model wrote it; any updatedInput then voids that review
  // (`server_input_rewritten`). On accounts without the local-classifier fallback
  // the call is refused, and every retry is refused too, because this hook
  // re-stamps it. A subagent then had no shell at all: Bash is routed to
  // run_command, and run_command was refused. Reported 2026-11-17 on CC 2.1.326;
  // the branch and its message text were read from that binary.
  // Returning permissionDecision:'allow' is not a way out: depending on a server
  // flag, it either skips the auto-mode safety review for every subagent call, or
  // is funnelled back to the classifier and voided the same way.
  // Cost: in auto mode a subagent shares its parent's guide ledger again (about
  // 2 guide re-deliveries per dispatch, codescout:context-injection-session-log:W-3).
  // A subagent's PreToolUse payload carries permission_mode "auto" -- measured
  // 2026-11-17, not assumed.
  if (input.permission_mode === 'auto') return null;

  // Composed from BOTH ids because either alone is ambiguous: agent_id alone
  // conflates two different sessions' parents, since both present as "no agent id"
  // (codescout:context-injection-session-log:W-2). The server treats the result as
  // opaque and does not re-derive the composition.
  const updated = { ...(input.tool_input || {}) };
  updated[KEY] = `${sessionId}/${agentId}`;

  // updatedInput REPLACES tool_input rather than merging into it, which is why the
  // original is spread above and not just the one key emitted.
  return updated;
}

// ---------------------------------------------------------------------------------------------
// pre-edit-hint — recon-for-shape-changes pointer on the first shape-changing edit this session
// (dedup via .buddy/<sid>/hint-emitted-recon-edit). Port of pre-edit-hint.sh.

const HINT_TOPIC = 'recon-edit';
const HINT =
  "Before this shape-changing edit (edit_code): if the change touches struct fields, function signatures, or API contracts not yet scouted this session, call Skill('codescout-companion:reconnaissance') first to capture friction and wins.";

/**
 * The hint text on the first call of a session, null otherwise (no codescout, no session, already
 * shown).
 * @param {object} facts `{ HAS_CODESCOUT }` of detectFacts
 */
export async function preEditHintContext(input, facts, io) {
  if (!input) return null;
  const cwd = input.cwd || '';
  if (facts && facts.HAS_CODESCOUT === 'false') return null;
  return skillHintText(cwd, input.session_id || '', HINT_TOPIC, HINT, io);
}

// ---------------------------------------------------------------------------------------------
// The merge: the answer joins what the checks said, every deny reason, every advice text, and the
// stamped input.

async function guarded(fn) {
  try {
    return await fn();
  } catch {
    return null;
  }
}

/**
 * Run the write-time checks whose scope matches the call.
 * @param {{tool_name: string, tool_input?: object, session_id?: string, cwd?: string, agent_id?: string, hook_event_name?: string}} input
 * @param {object} io the Io port (core/io.mjs)
 * @param {{HAS_CODESCOUT: string, BLOCK_READS: string}|(() => Promise<{HAS_CODESCOUT: string, BLOCK_READS: string}>)} facts
 *   the detectFacts result, or a function that computes it (called only for edit_code)
 * @returns {Promise<{deny?: string, context?: string, updatedInput?: object}>}
 */
export async function editGuards(input, io, facts) {
  const out = {};
  if (!input) return out;
  const toolName = String(input.tool_name || '');
  const reasons = [];
  const advice = [];
  let updatedInput = null;

  const readOnly = readOnlyAgentDenyReason(input);
  if (readOnly) reasons.push(readOnly);
  if (isCodescoutTool(input, ['run_command'])) {
    const cleanup = await guarded(() => sddCleanupGuard(input, io));
    if (cleanup?.deny) reasons.push(cleanup.deny);
  }
  if (isCodescoutTool(input, ['edit_code', 'edit_file', 'create_file'])) {
    const reason = await guarded(() => worktreeWriteDenyReason(input, io));
    if (reason) reasons.push(reason);
    const relative = await guarded(() => relativeWriteDenyReason(input, io));
    if (relative) reasons.push(relative);
  }
  if (isWriteOperation(input)) {
    const reason = await guarded(() => constitutionDenyReason(input, io));
    if (reason) reasons.push(reason);
    const text = await guarded(() => dirtyCheckContext(input, io));
    if (text) advice.push(text);
  }
  if (isCodescoutTool(input, ['edit_code'])) {
    // `facts` may be a function: detection reads the big config files, so only edit_code asks.
    const text = await guarded(async () => preEditHintContext(input, typeof facts === 'function' ? await facts() : facts, io));
    if (text) advice.push(text);
  }
  if (/codescout/.test(toolName)) await guarded(() => recordAgentPin(input, io));
  if (toolName.startsWith('mcp__')) {
    updatedInput = await guarded(() => principalStampInput(input, io));
  }

  if (reasons.length) out.deny = reasons.join('\n\n');
  if (advice.length) out.context = advice.join('\n\n');
  if (updatedInput) out.updatedInput = updatedInput;
  return out;
}
