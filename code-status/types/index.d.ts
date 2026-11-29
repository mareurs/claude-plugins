export type Limit = { kind: string; pct: number; resetsAt?: string }

export type Snap = {
  branch?: string
  ahead: number
  behind: number
  dirty: number
  ctx?: number
  limits: Limit[]
  usd?: number
  isEstimate: boolean
  pet: string
  model?: string
  profile?: string
}

declare module 'claude-code' {
  interface PluginState {
    'code-status': { snap: Snap | null }
  }
}
