import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { countEntries } from '../src/data/entries'
import { parseFile } from '../src/data/parse'

const root = fileURLToPath(new URL('..', import.meta.url))
const read = (path: string) => readFileSync(join(root, path), 'utf8')

function expectReadable(name: string, text: string) {
  const { problems, days, points, screen, events, backup } = parseFile(name, text)
  expect(problems, name).toEqual([])
  expect(days.length + points.length + screen.length + events.length + (backup ? countEntries(backup) : 0), name).toBeGreaterThan(0)
}

it('reads every example in docs/files.md', () => {
  const examples = [...read('docs/files.md').matchAll(/```\w+ (\S+)\r?\n([\s\S]*?)```/g)]
  expect(examples).toHaveLength(9)
  examples.forEach(([, name, text]) => expectReadable(name, text))
})

it('reads every made-up file in test-data', () => {
  const folder = 'test-data/Traces'
  const names = readdirSync(join(root, folder))
  expect(names.length).toBeGreaterThan(0)
  names.forEach(name => expectReadable(name, read(`${folder}/${name}`)))
})

it('links only to project files that exist', () => {
  const pages = ['README.md', 'CLAUDE.md', ...['docs', '.claude/rules'].flatMap(f => readdirSync(join(root, f)).filter(n => n.endsWith('.md')).map(n => `${f}/${n}`))]
  for (const page of pages) {
    for (const [, target] of read(page).matchAll(/\]\((?!https?:|#)([^)#\s]+)/g)) {
      expect(existsSync(join(root, dirname(page), target)), `${page} links to ${target}`).toBe(true)
    }
  }
})
