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
  expect([READER, createHash('sha256').update(found).digest('hex').slice(0, 12)]).toEqual([10, '1c4c66602547'])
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
  // Cards let the soft color of the page through, so what counts is the least favorable color behind them.
  const css = read('src/styles.css')
  const cut = css.indexOf('@media (prefers-color-scheme: dark)')
  const colors = (text: string) => Object.fromEntries([...text.matchAll(/--([\w-]+): (#[0-9a-f]{6}|[\d.]+%);/g)].map(([, name = '', color = '']) => [name, color]))
  const light = colors(css.slice(0, cut))
  const dark = { ...light, ...colors(css.slice(cut, css.indexOf('\n* {'))) }
  const brightness = (color: string) => [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16) / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i]!, 0)
  const contrast = (a: string, b: string) => { const [x = 0, y = 0] = [brightness(a), brightness(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
  const mix = (a: string, share: string, b: string) => `#${[1, 3, 5].map(i => [a, b].map(color => parseInt(color.slice(i, i + 2), 16))).map(([x = 0, y = 0]) => Math.round(y + (x - y) * parseFloat(share) / 100).toString(16).padStart(2, '0')).join('')}`
  // The bars of a day stand on a track, which is a little darker than the card in light mode, and lighter in dark mode.
  const track = (mode: string, card: string) => (mode.startsWith('light') ? mix('#0b0b0b', '5%', card) : mix('#ffffff', '8%', card))
  const cards = Object.entries({ light, dark }).flatMap(([mode, c]) => [
    { mode: `${mode}, solid`, c, card: c.surface! },
    ...['steps', 'places', 'events', 'screen'].map(glow => ({ mode: `${mode}, ${glow}`, c, card: mix('#ffffff', c['card-light']!, mix(c.surface!, c['card-fill']!, mix(c[glow]!, c.glow!, c.page!))) })),
  ])
  const weak = cards.flatMap(({ mode, c, card }) => [
    ...['steps', 'screen', 'places', 'events', 'photos', 'moments', 'home', 'city', 'third', 'way', 'away', 'heat-1', 'no-mood'].filter(name => contrast(c[name]!, card) < 2.99).map(name => `${mode}: ${name}`),
    ...['moments', 'places', 'events', 'screen'].filter(name => contrast(c[name]!, track(mode, card)) < 2.99).map(name => `${mode}: ${name} of a day`),
    ...['ink', 'ink-2', 'tint', 'good', 'critical'].filter(name => contrast(c[name]!, card) < 4.5).map(name => `${mode}: ${name}`),
    // In the calendar of a month, the number of the day stands on the color of its mood.
    ...MOODS.filter(mood => contrast(c[`mood-${mood}`]!, c[`mood-${mood}-ink`]!) < 4.5).map(mood => `${mode}: ${mood}`),
  ])
  expect(weak).toEqual([])
  // Its share is written in --wash.
  expect(css.match(/--wash: .+;/g)).toEqual(['--wash: rgba(11, 11, 11, 0.05);', '--wash: rgba(255, 255, 255, 0.08);'])
  // The chosen item in a row, and the chosen tab. The dot in it has a ring in the color of a solid card, which is measured above.
  for (const c of [light, dark]) for (const name of ['ink', 'tint-on-glass']) expect(contrast(c[name]!, c.pill!)).toBeGreaterThan(4.5)
  expect(css).toContain('.layers i,\n.calendar-grid i {\n  box-shadow: 0 0 0 1.5px var(--surface);')
  // e2e/looks.spec.ts measures text on the least favorable card, and takes the one of the events for it.
  const least = ['light', 'dark'].map(look => cards.filter(({ mode }) => mode.startsWith(look)).toSorted((a, b) => contrast(a.c['ink-2']!, a.card) - contrast(b.c['ink-2']!, b.card))[0]?.mode)
  expect(least).toEqual(['light, events', 'dark, events'])
})
