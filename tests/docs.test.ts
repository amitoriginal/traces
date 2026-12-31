import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'
import { countEntries } from '../src/data/entries'
import { parseFile } from '../src/data/parse'
import { RUNS } from '../src/ui/shortcuts'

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

it('says in the Data tab when every shortcut runs, just as the notes and the guides do', () => {
  const overview = RUNS.flatMap(r => r.shortcuts)
  const names = overview.map(s => s.name).sort()
  // The table in the notes: | Shortcut | Saves | Runs | State |
  const table = read('docs/shortcuts.md').split('## What each one does')[1].split('\n## ')[0]
  const rows = [...table.matchAll(/^\| (\w[^|]*?) \| [^|]+ \| ([^|]+?) \|/gm)].slice(1).map(([, name, runs]) => ({ name, runs }))
  expect(rows.map(r => r.name).sort()).toEqual(names)
  for (const { name, when } of overview) expect(rows.find(r => r.name === name)!.runs, name).toContain(when)
  // Every guide makes one of them, and each of them is made in some guide.
  const guides = read('src/screens/Shortcuts.tsx')
  for (const [, title] of guides.matchAll(/title: '\d+\. ([^']+)'/g)) expect(names).toContain(title)
  for (const name of names) expect(guides, name).toContain(name)
  // A time of day or a weekday in the list stands in the guide for that shortcut too.
  let compared = 0
  for (const { name, when } of overview) {
    const run = guides.split(`. ${name}'`)[1]?.match(/\n {4}run: (.*)\r?\n/)?.[1]
    for (const [word] of when.matchAll(/\d+:\d\d|\w+day\b/g)) {
      if (word === 'day') continue
      expect(run, name).toContain(word)
      compared++
    }
  }
  expect(compared).toBeGreaterThan(2)
})

it('has a description for Siri of every shortcut in use, which the notes link to', () => {
  const notes = read('docs/shortcuts.md')
  const named = readdirSync(join(root, 'src/siri')).map(file => {
    const text = read(`src/siri/${file}`)
    const name = text.match(/^Create a shortcut named "([^"]+)"/)?.[1] ?? file
    // The app finds the file by the name of the shortcut.
    expect(file).toBe(`${name.toLowerCase().replaceAll(' ', '-')}.txt`)
    expect(notes, name).toContain(`(../src/siri/${file})`)
    return name
  })
  // Nobody has made Save calendar with Siri yet.
  expect([...named, 'Save calendar'].sort()).toEqual(RUNS.flatMap(r => r.shortcuts.map(s => s.name)).sort())
})

it('links only to project files that exist', () => {
  const pages = ['README.md', 'CLAUDE.md', ...['docs', '.claude/rules'].flatMap(f => readdirSync(join(root, f)).filter(n => n.endsWith('.md')).map(n => `${f}/${n}`))]
  for (const page of pages) {
    for (const [, target] of read(page).matchAll(/\]\((?!https?:|#)([^)#\s]+)/g)) {
      expect(existsSync(join(root, dirname(page), target)), `${page} links to ${target}`).toBe(true)
    }
  }
})
