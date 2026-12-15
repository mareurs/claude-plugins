// How a count of tokens and a span of time read on the status line.

// 68000 is `68k`, 200000 is `200k`, 1000000 is `1M`, 1500000 is `1.5M`; under a thousand it is the number.
export function fmtTokens(n: number): string {
  if (n >= 1_000_000) return `${Number((n / 1_000_000).toFixed(1))}M`
  if (n >= 1000) return `${Math.round(n / 1000)}k`
  return String(Math.max(0, Math.round(n)))
}

// 8040000 ms is `2h14`, 125000 ms is `2m`; a span below zero is `0m`.
export function fmtDuration(ms: number): string {
  const mins = Math.max(0, Math.floor(ms / 60000))
  if (mins >= 60) return `${Math.floor(mins / 60)}h${String(mins % 60).padStart(2, '0')}`
  return `${mins}m`
}

// The window that auto-compaction counts against. `setting` is the value of CLAUDE_CODE_AUTO_COMPACT_WINDOW
// or of `autoCompactWindow` (`400000`, `400k`, `1M`, `auto`, or empty), `reported` the model's window that the
// engine reports. `auto` is 400k on a 1M model and the model's window otherwise; a number is capped at
// the model's window; a value that is not a token count of 100000 or more reads as `auto`.
export function effectiveWindow(setting: string | undefined, reported: number | undefined): number | undefined {
  if (!reported) return undefined
  const auto = reported >= 1_000_000 ? 400_000 : reported
  const m = /^(\d+(?:\.\d+)?)\s*([km])?$/i.exec((setting ?? '').trim())
  if (!m) return auto
  const unit = (m[2] ?? '').toLowerCase()
  const n = Math.round(Number(m[1]) * (unit === 'm' ? 1_000_000 : unit === 'k' ? 1000 : 1))
  return n >= 100_000 ? Math.min(n, reported) : auto
}
