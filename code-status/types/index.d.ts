export type Limit = { kind: string; pct: number; resetsAt?: string }

// What the buddy plugin knows of the session; every part is absent when it has nothing.
export type Buddy = { buddies?: string; cs?: string; skills?: string; recon?: string }

export type Snap = {
  branch?: string
  // The folder name of the linked worktree the session stands in; absent in the main checkout.
  worktree?: string
  ahead: number
  behind: number
  dirty: number
  ctx?: number
  limits: Limit[]
  usd?: number
  isEstimate: boolean
  model?: string
  profile?: string
  buddy: Buddy
}

declare module 'claude-code' {
  interface PluginState {
    'code-status': { snap: Snap | null }
  }
}
