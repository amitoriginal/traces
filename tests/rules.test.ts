// Rules of this project that nothing watched over.
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { MOODS } from '../src/data/entries'
import { parseFile, READER } from '../src/data/parse'

const root = new URL('..', import.meta.url)
const read = (path: string) => readFileSync(new URL(path, root), 'utf8').replaceAll('\r\n', '\n')

it('raises READER when a file is read differently, or phones keep what the old reader made of it', () => {
  const examples = [...read('docs/files.md').matchAll(/```\w+ (\S+)\n([\s\S]*?)```/g)].map(([, name = '', text = '']) => [name, text] as const)
  const files = readdirSync(new URL('test-data/Traces', root)).sort().map(name => [name, read(`test-data/Traces/${name}`)] as const)
  const found = JSON.stringify([...examples, ...files].map(([name, text]) => parseFile(name, text)))
  // Another value here means that READER in src/data/parse.ts has to go up, and then both numbers change. After a change to an
  // example alone, only the second one does. To be sure of that, run this with the old example first.
  expect([READER, createHash('sha256').update(found).digest('hex').slice(0, 12)]).toEqual([9, 'ff540f1c7fe2'])
})

it('asks for light or dark only where a choice in the settings can answer', () => {
  // src/ui/look.ts finds such a rule by exactly these words, at the start of a line in styles.css.
  const lines = read('src/styles.css').split('\n').filter(line => line.includes('prefers-color-scheme'))
  expect(lines.length).toBeGreaterThan(0)
  expect([...new Set(lines)]).toEqual(['@media (prefers-color-scheme: dark) {'])
  const code = readdirSync(new URL('src', root), { recursive: true, encoding: 'utf8' }).filter(name => /\.tsx?$/.test(name)).map(name => name.replaceAll('\\', '/'))
  expect(code.filter(name => read(`src/${name}`).includes('prefers-color-scheme'))).toEqual(['ui/look.ts'])
})

it('gives everything that is drawn 3:1 contrast with the card behind it, and text 4.5:1, light and dark', () => {
  const css = read('src/styles.css')
  const cut = css.indexOf('@media (prefers-color-scheme: dark)')
  const colors = (text: string) => Object.fromEntries([...text.matchAll(/--([\w-]+): (#[0-9a-f]{6});/g)].map(([, name = '', color = '']) => [name, color]))
  const light = colors(css.slice(0, cut))
  const dark = { ...light, ...colors(css.slice(cut, css.indexOf('\n* {'))) }
  const brightness = (color: string) => [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i]!, 0)
  const contrast = (a: string, b: string) => { const [x = 0, y = 0] = [brightness(a), brightness(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
  const weak = Object.entries({ light, dark }).flatMap(([mode, c]) => [
    ...['steps', 'screen', 'places', 'events', 'photos', 'moments', 'home', 'city', 'third', 'way', 'away', 'heat-1', 'no-mood'].filter(name => contrast(c[name]!, c.surface!) < 2.99).map(name => `${mode}: ${name}`),
    ...['ink', 'ink-2', 'tint', 'good', 'critical'].filter(name => contrast(c[name]!, c.surface!) < 4.5).map(name => `${mode}: ${name}`),
    // In the calendar of a month, the number of the day stands on the color of its mood.
    ...MOODS.filter(mood => contrast(c[`mood-${mood}`]!, c[`mood-${mood}-ink`]!) < 4.5).map(mood => `${mode}: ${mood}`),
  ])
  expect(weak).toEqual([])
})
