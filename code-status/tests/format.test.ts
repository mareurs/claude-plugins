import { expect, test } from 'claude-code/testing'

import { fmtDuration, fmtTokens } from '../hooks/format'

test('tokens read in thousands and millions', () => {
  expect(fmtTokens(68_000)).toBe('68k')
  expect(fmtTokens(200_000)).toBe('200k')
  expect(fmtTokens(67_600)).toBe('68k')
  expect(fmtTokens(1_000_000)).toBe('1M')
  expect(fmtTokens(1_500_000)).toBe('1.5M')
  expect(fmtTokens(950)).toBe('950')
  expect(fmtTokens(0)).toBe('0')
})

test('a span of time reads in hours and minutes', () => {
  expect(fmtDuration(8_040_000)).toBe('2h14')
  expect(fmtDuration(3_600_000)).toBe('1h00')
  expect(fmtDuration(125_000)).toBe('2m')
  expect(fmtDuration(59_000)).toBe('0m')
  expect(fmtDuration(-5000)).toBe('0m')
})
