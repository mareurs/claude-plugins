// Antigravity CLI (agy) hook bridge for codescout-companion.
//
// Translates agy's camelCase hook payloads (SessionStart, PreInvocation, PreToolUse) into
// the shapes codescout-companion's shared cores and hooks already understand, and translates
// their answers back into agy's JSON contract. Fail-open on every error.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { homedir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { nodeIo } from '../../../../codescout-companion/hooks/io-node.mjs';
import { detectFacts } from '../../../../codescout-companion/hooks/core/lib-core.mjs';
import { norm } from '../../../../codescout-companion/hooks/core/guard-rules.mjs';
import { editGuards } from '../../../../codescout-companion/hooks/core/edit-guards.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const CC_HOOKS = join(HERE, '..', '..', '..', '..', 'codescout-companion', 'hooks');
const CODESCOUT_RE = /codescout/i;

export function resolveCwd(payload) {
  if (payload && typeof payload.cwd === 'string' && payload.cwd) return payload.cwd;
  if (Array.isArray(payload?.workspacePaths) && typeof payload.workspacePaths[0] === 'string' && payload.workspacePaths[0]) {
    return payload.workspacePaths[0];
  }
  return process.cwd();
}

/**
 * Translate an agy PreToolUse `toolCall` into `{ tool_name, tool_input, isMcpCall }`,
 * or `null` if the tool is outside codescout-companion's scope.
 */
export function translateToolCall(toolCall) {
  if (!toolCall || typeof toolCall !== 'object') return null;
  const name = typeof toolCall.name === 'string' ? toolCall.name : '';
  const args = toolCall.args && typeof toolCall.args === 'object' ? toolCall.args : {};

  switch (name) {
    case 'read_file': {
      const start = typeof args.StartLine === 'number' ? args.StartLine : undefined;
      const end = typeof args.EndLine === 'number' ? args.EndLine : undefined;
      const limit = start !== undefined && end !== undefined && end >= start ? end - start + 1 : undefined;
      return {
        tool_name: 'Read',
        tool_input: {
          file_path: args.Path || '',
          ...(start !== undefined ? { offset: start } : {}),
          ...(limit !== undefined ? { limit } : {}),
        },
        isMcpCall: false,
      };
    }
    case 'edit_file': {
      let oldStr = typeof args.Target === 'string' ? args.Target : '';
      let newStr = typeof args.Replacement === 'string' ? args.Replacement : '';
      if (Array.isArray(args.Edits) && args.Edits.length > 0) {
        oldStr = args.Edits.map((e) => (typeof e?.Target === 'string' ? e.Target : '')).join('\n');
        newStr = args.Edits.map((e) => (typeof e?.Replacement === 'string' ? e.Replacement : '')).join('\n');
      }
      return {
        tool_name: 'Edit',
        tool_input: {
          file_path: args.Path || '',
          old_string: oldStr,
          new_string: newStr,
        },
        isMcpCall: false,
      };
    }
    case 'write_file':
      return {
        tool_name: 'Write',
        tool_input: {
          file_path: args.Path || '',
          content: typeof args.Content === 'string' ? args.Content : '',
        },
        isMcpCall: false,
      };
    case 'run_command':
      return {
        tool_name: 'Bash',
        tool_input: {
          command: typeof args.CommandLine === 'string' ? args.CommandLine : '',
        },
        isMcpCall: false,
      };
    case 'call_mcp_tool': {
      const server = typeof args.ServerName === 'string' ? args.ServerName : '';
      const tool = typeof args.ToolName === 'string' ? args.ToolName : '';
      if (!CODESCOUT_RE.test(server) || !tool) return null;
      const mcpArgs = args.Arguments && typeof args.Arguments === 'object' ? args.Arguments : {};
      return {
        tool_name: `mcp__codescout__${tool}`,
        tool_input: mcpArgs,
        isMcpCall: true,
      };
    }
    default:
      return null;
  }
}

/**
 * Detect codescout in agy environments even when Claude Code configs are absent.
 */
export function hasAgyCodescout(env = process.env) {
  const home = env.HOME || homedir();
  const appData = env.ANTIGRAVITY_APP_DATA_DIR || join(home, '.gemini', 'antigravity-cli');
  const mcpDir = join(appData, 'mcp');
  try {
    if (existsSync(mcpDir)) {
      for (const entry of readdirSync(mcpDir)) {
        if (CODESCOUT_RE.test(entry)) return true;
      }
    }
  } catch {
    /* ignore */
  }
  const cfgPath = join(env.AGY_CONFIG_DIR || join(home, '.gemini', 'config'), 'mcp_config.json');
  try {
    if (existsSync(cfgPath)) {
      const cfg = JSON.parse(readFileSync(cfgPath, 'utf8'));
      const servers = cfg?.mcpServers;
      if (servers && typeof servers === 'object') {
        for (const [k, v] of Object.entries(servers)) {
          if (CODESCOUT_RE.test(k)) return true;
          if (typeof v?.command === 'string' && CODESCOUT_RE.test(v.command)) return true;
        }
      }
    }
  } catch {
    /* ignore */
  }
  return false;
}

// `native_tools` is a Claude Code mod key: the guard honours it when `TOOLS_LISTED` is 'true', and this
// bridge always sets that, so the bridge must never pass the key on.
export async function detectFactsForAgy(cwd, io, env = process.env) {
  const facts = await detectFacts(norm(cwd || '') || process.cwd(), io);
  const base = { ...facts, TOOLS_LISTED: 'true', NATIVE_TOOLS: 'false' };
  if (base.HAS_CODESCOUT !== 'true' && hasAgyCodescout(env)) {
    return {
      ...base,
      HAS_CODESCOUT: 'true',
      CS_SERVER_NAME: base.CS_SERVER_NAME || 'codescout',
      CS_PREFIX: base.CS_PREFIX || 'mcp__codescout__',
    };
  }
  return base;
}

export function emitInjectSteps(text) {
  if (!text) return {};
  return {
    injectSteps: [
      {
        systemMessage: {
          systemMessage: text,
        },
      },
    ],
  };
}

// The environment of a hook child that the bridge starts. CS_COMPANION_HARNESS=agy is how the shared hooks
// know the host: process ancestry cannot say it, because agy may run inside a Claude Code shell.
export function subHookEnv(env = process.env) {
  return { ...env, CS_COMPANION_HARNESS: 'agy' };
}

function runSubHook(scriptName, ccPayload, timeoutMs = 8000) {
  const scriptPath = join(CC_HOOKS, scriptName);
  if (!existsSync(scriptPath)) return '';
  const r = spawnSync(process.execPath, [scriptPath], {
    input: JSON.stringify(ccPayload),
    encoding: 'utf8',
    timeout: timeoutMs,
    env: subHookEnv(),
    stdio: ['pipe', 'pipe', 'ignore'],
  });
  if (r.status !== 0 || !r.stdout) return '';
  try {
    const parsed = JSON.parse(r.stdout.trim());
    const ctx = parsed?.hookSpecificOutput?.additionalContext;
    return typeof ctx === 'string' ? ctx : '';
  } catch {
    return '';
  }
}

export function handleSessionStart(payload) {
  const cwd = resolveCwd(payload);
  const ccPayload = {
    session_id: payload?.conversationId || '',
    cwd,
    source: 'startup',
    hook_event_name: 'SessionStart',
  };
  const ctx = runSubHook('session-start.mjs', ccPayload, 10000);
  return emitInjectSteps(ctx);
}

export function handlePreInvocation(payload) {
  const cwd = resolveCwd(payload);
  const ccPayload = {
    session_id: payload?.conversationId || '',
    cwd,
    hook_event_name: 'UserPromptSubmit',
  };
  const ctx = runSubHook('constitution-brief.mjs', ccPayload, 5000);
  return emitInjectSteps(ctx);
}

export async function handlePreToolUse(payload, opts = {}) {
  const translated = translateToolCall(payload?.toolCall);
  // Native agy tool calls are never blocked; only codescout MCP tool calls run write-time guards.
  if (!translated || !translated.isMcpCall) return { decision: 'allow' };

  const cwd = resolveCwd(payload);
  const ccInput = {
    session_id: payload?.conversationId || '',
    cwd,
    hook_event_name: 'PreToolUse',
    tool_name: translated.tool_name,
    tool_input: translated.tool_input,
  };

  const io = opts.io || nodeIo();
  const getFacts = opts.facts
    ? (typeof opts.facts === 'function' ? opts.facts : () => opts.facts)
    : () => detectFactsForAgy(cwd, io, opts.env || process.env);

  const denies = [];
  let updatedInput = null;

  try {
    const res = await editGuards(ccInput, io, getFacts);
    if (res?.deny) denies.push(res.deny);
    if (res?.updatedInput) updatedInput = res.updatedInput;
  } catch {
    /* fail open */
  }

  if (denies.length > 0) {
    const cleaned = denies
      .map((d) => d.replace(/\n\nIf a tool named above is not in your tool list[\s\S]*$/, ''))
      .join('\n\n');
    return { decision: 'deny', reason: cleaned };
  }
  if (updatedInput) {
    return { decision: 'allow', overwrite: { Arguments: updatedInput } };
  }
  return { decision: 'allow' };
}

async function main() {
  const event = process.argv[2] || '';
  let raw = '';
  try {
    raw = readFileSync(0, 'utf8');
  } catch {
    /* empty stdin */
  }
  let payload = {};
  if (raw.trim()) {
    try {
      payload = JSON.parse(raw);
    } catch {
      payload = {};
    }
  }

  let out;
  try {
    if (event === 'session-start') out = handleSessionStart(payload);
    else if (event === 'pre-invocation') out = handlePreInvocation(payload);
    else if (event === 'pre-tool-use') out = await handlePreToolUse(payload);
    else out = {};
  } catch {
    out = event === 'pre-tool-use' ? { decision: 'allow' } : {};
  }
  process.stdout.write(JSON.stringify(out) + '\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch(() => {
    const event = process.argv[2] || '';
    process.stdout.write(JSON.stringify(event === 'pre-tool-use' ? { decision: 'allow' } : {}) + '\n');
    process.exit(0);
  });
}
