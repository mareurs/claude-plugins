import { expect, test } from 'claude-code/testing'

import { limitsFromCache, MAX_AGE_SECONDS, needsFetch, REFETCH_SECONDS } from '../hooks/limits'

const NOW = Date.parse('2026-12-15T12:00:00Z')
const fresh = Math.floor(NOW / 1000) - 60

const LIMITS = [
  { kind: 'session', percent: 15, percent_precise: 14.1, resets_at: '2026-12-15T13:30:00Z' },
  { kind: 'weekly_all', percent: 36, percent_precise: 35.6, resets_at: '2026-12-19T08:00:00Z' },
  { kind: 'weekly_scoped', percent: 6, percent_precise: 5.2, resets_at: '2026-12-19T08:00:00Z', scope: { model: { display_name: 'Fable' } }, scope_key: 'fable' },
]

test('the 5-hour, 7-day and per-model weekly windows of a fresh cache', () => {
  expect(limitsFromCache({ fetched_at: fresh, limits: LIMITS }, NOW)).toEqual([
    { kind: 'five_hour', pct: 14.1, resetsAt: '2026-12-15T13:30:00Z' },
    { kind: 'seven_day', pct: 35.6, resetsAt: '2026-12-19T08:00:00Z' },
    { kind: 'seven_day_fable', pct: 5.2, resetsAt: '2026-12-19T08:00:00Z', label: '7dF' },
  ])
})

test('a cache older than the threshold shows nothing, whatever its stale flag says', () => {
  const old = Math.floor(NOW / 1000) - MAX_AGE_SECONDS - 1
  expect(limitsFromCache({ fetched_at: old, limits: LIMITS }, NOW)).toEqual([])
  expect(limitsFromCache({ fetched_at: Math.floor(NOW / 1000) - MAX_AGE_SECONDS, limits: LIMITS }, NOW)).toHaveLength(3)
})

test('a window whose reset time has passed is dropped', () => {
  const past = [{ kind: 'session', percent: 90, resets_at: '2026-12-15T11:00:00Z' }, { kind: 'weekly_all', percent: 36, resets_at: '2026-12-19T08:00:00Z' }]
  expect(limitsFromCache({ fetched_at: fresh, limits: past }, NOW).map(l => l.kind)).toEqual(['seven_day'])
})

test('the whole percent is used when the precise one is absent', () => {
  expect(limitsFromCache({ fetched_at: fresh, limits: [{ kind: 'weekly_all', percent: 9 }] }, NOW)).toEqual([
    { kind: 'seven_day', pct: 9, resetsAt: undefined },
  ])
})

test('a missing or malformed cache, an unknown kind and a scope with no name give nothing', () => {
  expect(limitsFromCache(undefined, NOW)).toEqual([])
  expect(limitsFromCache({}, NOW)).toEqual([])
  expect(limitsFromCache({ fetched_at: fresh, limits: 'x' as any }, NOW)).toEqual([])
  const odd = [{ kind: 'monthly', percent: 5 }, { kind: 'weekly_scoped', percent: 5 }, { kind: 'session' }]
  expect(limitsFromCache({ fetched_at: fresh, limits: odd }, NOW)).toEqual([])
})

const sec = Math.floor(NOW / 1000)

test('a missing, empty or unreadable cache is fetched', () => {
  expect(needsFetch(undefined, NOW)).toBe(true)
  expect(needsFetch({}, NOW)).toBe(true)
  expect(needsFetch({ fetched_at: 'x' as any }, NOW)).toBe(true)
})

test('a cache younger than the refetch age is left alone, an older one is fetched', () => {
  expect(needsFetch({ fetched_at: sec - REFETCH_SECONDS }, NOW)).toBe(false)
  expect(needsFetch({ fetched_at: sec - REFETCH_SECONDS - 1 }, NOW)).toBe(true)
  expect(REFETCH_SECONDS).toBeLessThan(MAX_AGE_SECONDS)
})

test('a backoff in the future stops the fetch, one in the past or zero does not', () => {
  const old = sec - 5000
  expect(needsFetch({ fetched_at: old, retry_after: sec + 60 }, NOW)).toBe(false)
  expect(needsFetch({ retry_after: sec + 60 }, NOW)).toBe(false)
  expect(needsFetch({ fetched_at: old, retry_after: sec - 1 }, NOW)).toBe(true)
  expect(needsFetch({ fetched_at: old, retry_after: 0 }, NOW)).toBe(true)
})
