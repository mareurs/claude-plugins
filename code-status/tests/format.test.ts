import { expect, test } from 'claude-code/testing'

import { effectiveWindow, fmtDuration, fmtTokens } from '../hooks/format'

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

test('auto is 400k on a 1M model and the model window on any other', () => {
  expect(effectiveWindow('', 1_000_000)).toBe(400_000)
  expect(effectiveWindow('auto', 1_000_000)).toBe(400_000)
  expect(effectiveWindow(undefined, 1_000_000)).toBe(400_000)
  expect(effectiveWindow('', 200_000)).toBe(200_000)
})

test('a set window reads as tokens, with k and M, and never passes the model window', () => {
  expect(effectiveWindow('470000', 1_000_000)).toBe(470_000)
  expect(effectiveWindow('300k', 1_000_000)).toBe(300_000)
  expect(effectiveWindow('1M', 1_000_000)).toBe(1_000_000)
  expect(effectiveWindow('1m', 1_000_000)).toBe(1_000_000)
  expect(effectiveWindow('1000000', 200_000)).toBe(200_000)
})

test('a value that is not a token count of 100000 or more reads as auto', () => {
  expect(effectiveWindow('200', 1_000_000)).toBe(400_000)
  expect(effectiveWindow('banana', 1_000_000)).toBe(400_000)
  expect(effectiveWindow('{"buddies":"yeti"}', 1_000_000)).toBe(400_000)
})

test('no reported window gives no window', () => {
  expect(effectiveWindow('400k', undefined)).toBeUndefined()
  expect(effectiveWindow('', 0)).toBeUndefined()
})
