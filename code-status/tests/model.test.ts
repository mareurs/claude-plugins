import { expect, test } from 'claude-code/testing'

import { effortInReply, prettyModel } from '../hooks/model'

test('a model id reads as the family and the version', () => {
  expect(prettyModel('claude-sonnet-5-5')).toBe('Sonnet 5.5')
  expect(prettyModel('claude-opus-5-5')).toBe('Opus 5.5')
  expect(prettyModel('claude-fable-5-2')).toBe('Fable 5.2')
  expect(prettyModel('claude-haiku-5-5')).toBe('Haiku 5.5')
})

test('a date suffix is dropped, with or without a minor version', () => {
  expect(prettyModel('claude-sonnet-4-5-20250929')).toBe('Sonnet 4.5')
  expect(prettyModel('claude-opus-4-1-20250805')).toBe('Opus 4.1')
  // the date is not read as a minor version
  expect(prettyModel('claude-sonnet-4-20250514')).toBe('Sonnet 4')
})

test('the old order, version before family, reads the same', () => {
  expect(prettyModel('claude-3-5-sonnet-20241022')).toBe('Sonnet 3.5')
  expect(prettyModel('claude-3-opus-20240229')).toBe('Opus 3')
})

test('a context suffix is kept, in capitals', () => {
  expect(prettyModel('claude-sonnet-5-5[1m]')).toBe('Sonnet 5.5 (1M)')
  expect(prettyModel('sonnet[1m]')).toBe('Sonnet (1M)')
})

test('an alias is capitalized, any other name goes back as it came', () => {
  expect(prettyModel('sonnet')).toBe('Sonnet')
  expect(prettyModel(' opus ')).toBe('Opus')
  expect(prettyModel('us.anthropic.claude-sonnet-5-5-v1:0')).toBe('us.anthropic.claude-sonnet-5-5-v1:0')
  expect(prettyModel('gpt-5')).toBe('gpt-5')
})

test('an effort reply reports the confirmed level', () => {
  expect(effortInReply('Current effort level: low (Quick implementation)')).toBe('low')
  expect(effortInReply('Set effort level to max (this session only): Maximum capability')).toBe('max')
  expect(effortInReply('CLAUDE_CODE_EFFORT_LEVEL=high overrides this session — clear it and low takes over')).toBe('high')
  expect(effortInReply('Effort level: auto')).toBeNull()
})

test('unknown or deferred effort replies preserve the previous level', () => {
  expect(effortInReply('Unknown option: invalid. Options: low, medium, high')).toBeUndefined()
  expect(effortInReply('Set effort level to low starting next turn')).toBeUndefined()
  expect(effortInReply()).toBeUndefined()
})
