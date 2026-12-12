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

test('only the allowlisted blocks survive', async () => {
  const out = filterInvokedSkills(HEADER + RECON + BRAIN + SUMMON)
  expect(out).toBe(HEADER + RECON)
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

test('decide rewrites invoked_skills through the filter', async () => {
  const e = { type: 'invoked_skills', text: HEADER + RECON + BRAIN }
  expect(decide(e)).toEqual({ text: HEADER + RECON })
})

test('decide passes an unrelated type', async () => {
  const e = { type: 'hook_additional_context', text: 'You have superpowers.' }
  expect(decide(e)).toBeUndefined()
})
