import { expect, test } from 'claude-code/testing'
import { decide, filterInvokedSkills } from './filter'

const HEADER =
  'The following skills were invoked EARLIER in this session (before the conversation was compacted), not on the current turn.\n\n'
const block = (name: string, path: string) =>
  `### Skill: ${name}\nPath: ${path}\n\nbody of ${name}\n\n---\n\n`
const RECON = block('codescout-companion:reconnaissance', 'plugin:codescout-companion:reconnaissance')
const BRAIN = block('superpowers:brainstorming', 'plugin:superpowers:brainstorming')
const SUMMON = block('buddy:summon', 'plugin:buddy:summon')
const PIKA = block('buddy:codescout-pika', 'plugin:buddy:codescout-pika')

// A shortened list loses its allowed skills after a restart (see filter.ts), so it must not be touched.
test('a text with one allowlisted block comes back whole, wherever the block is', async () => {
  for (const text of [HEADER + RECON + BRAIN + SUMMON, HEADER + BRAIN + SUMMON + PIKA]) {
    expect(filterInvokedSkills(text)).toBe(text)
    expect(decide({ type: 'invoked_skills', text })).toBeUndefined()
  }
})

test('a text whose blocks are all allowlisted comes back equal', async () => {
  const text = HEADER + RECON + PIKA
  expect(filterInvokedSkills(text)).toBe(text)
})

test('a text with no allowlisted block gives null', async () => {
  expect(filterInvokedSkills(HEADER + BRAIN + SUMMON)).toBeNull()
})

test('a text with no skill block comes back unchanged', async () => {
  expect(filterInvokedSkills('something else entirely')).toBe('something else entirely')
})

test('decide drops a list with no allowlisted skill', async () => {
  expect(decide({ type: 'invoked_skills', text: HEADER + BRAIN })).toEqual({ text: null })
})

test('decide passes an unrelated type', async () => {
  const e = { type: 'hook_additional_context', text: 'You have superpowers.' }
  expect(decide(e)).toBeUndefined()
})
