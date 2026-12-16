export type Limit = { kind: string; pct: number; resetsAt?: string; label?: string }

// What the buddy plugin knows of the session; every part is absent when it has nothing.
export type Buddy = { buddies?: string; cs?: string; skills?: string; recon?: string }

export type Snap = {
  branch?: string
  ahead: number
  behind: number
  dirty: number
  ctx?: number
  // Set when `tokens` is the size a compaction recorded, not a response's input: shown with a `~`.
  ctxEstimate?: boolean
  // Input tokens of the last response, the model's context window, and when the session began
  // (`$.clock.now()` milliseconds).
  tokens?: number
  window?: number
  startedAt?: number
  limits: Limit[]
  usd?: number
  isEstimate: boolean
  model?: string
  // The last confirmed concrete effort level for this model.
  effort?: string
  profile?: string
  // True when CLAUDE_CODE_EXPERIMENTAL_CODE_MODE is 1: the session runs in code mode.
  codeMode?: boolean
  buddy: Buddy
}

declare module 'claude-code' {
  interface PluginState {
    'code-status': { snap: Snap | null; effort: { model: string; level: string } | null }
  }
}
