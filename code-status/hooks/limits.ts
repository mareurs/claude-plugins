// The rate limits that the shell status line keeps in `<profile>/statusline-usage-cache.json`, for the
// profiles where the engine reports none (`$.session.usage().rateLimits` is empty).
import type { Limit } from '../types'

// The shell bar refreshes the cache every 5 minutes while it runs. A cache older than three times that
// is not shown: where the shell bar no longer runs, an old figure would be a wrong one.
export const MAX_AGE_SECONDS = 900

// The mod fetches the usage itself when the cache is older than this: a shell bar that still runs
// refreshes the cache every 5 minutes, so an older one means that no bar writes it.
export const REFETCH_SECONDS = 600

type CacheLimit = {
  kind?: string
  percent?: number
  percent_precise?: number
  resets_at?: string
  scope?: { model?: { display_name?: string } | null } | null
  scope_key?: string
}

export type UsageCache = { fetched_at?: number; retry_after?: number; limits?: CacheLimit[] }

// `session` is the 5-hour window, `weekly_all` the 7-day window, `weekly_scoped` the weekly window of one
// model (`7dF` for Fable). A window whose reset time has passed is dropped, as the engine does.
export function limitsFromCache(cache: UsageCache | undefined, nowMs: number): Limit[] {
  if (!cache || typeof cache.fetched_at !== 'number' || !Array.isArray(cache.limits)) return []
  if (nowMs / 1000 - cache.fetched_at > MAX_AGE_SECONDS) return []
  const out: Limit[] = []
  for (const l of cache.limits) {
    const pct = l.percent_precise ?? l.percent
    if (typeof pct !== 'number') continue
    if (l.resets_at && Date.parse(l.resets_at) <= nowMs) continue
    const resetsAt = l.resets_at
    if (l.kind === 'session') out.push({ kind: 'five_hour', pct, resetsAt })
    else if (l.kind === 'weekly_all') out.push({ kind: 'seven_day', pct, resetsAt })
    else if (l.kind === 'weekly_scoped') {
      const name = l.scope?.model?.display_name ?? ''
      if (!name) continue
      out.push({ kind: `seven_day_${l.scope_key ?? name.toLowerCase()}`, pct, resetsAt, label: `7d${name.charAt(0).toUpperCase()}` })
    }
  }
  return out
}

// Whether the mod must fetch the usage: the cache is missing or older than REFETCH_SECONDS, and no backoff
// (`retry_after`, in epoch seconds) holds. A failed or refused fetch sets the backoff, so a slow or
// refusing endpoint costs one try in a while, not one per turn.
export function needsFetch(cache: UsageCache | undefined, nowMs: number): boolean {
  const now = nowMs / 1000
  if (cache && typeof cache.retry_after === 'number' && cache.retry_after > now) return false
  if (!cache || typeof cache.fetched_at !== 'number') return true
  return now - cache.fetched_at > REFETCH_SECONDS
}
