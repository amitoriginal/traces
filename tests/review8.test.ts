import 'fake-indexeddb/auto'
import { readdirSync, readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { formatDay } from '../src/data/dates'
import { db, deleteEverything, loadFiles, readStored } from '../src/data/db'
import { fileKind, parseFile } from '../src/data/parse'
import { at, HOME, MORNING_NOON_NIGHT, run, saves, stars, VIENNA } from './madeUp'

// What an independent review found in the photos that are saved one by one, on 24 December 2026. Each test fails without
// its fix, or closes a gap in the tests that the review named.

beforeEach(deleteEverything)

describe('a file of photos', () => {
  const shot = (day: string, position = '48.2082 | 16.3738') => `${day}T12:00:00 | ${position}`
  const upTo = (day: string) => `up to ${formatDay(day, { day: 'numeric', month: 'short', year: 'numeric' }).replaceAll(' ', '\u00a0')}`
  const found = async (...lines: string[]) => {
    await loadFiles([new File([lines.join('\n')], 'photos-from-2026-01-01.txt')])
    return (await db.files.get('photos-from-2026-01-01.txt'))!.found
  }
  afterEach(() => { vi.useRealTimers() })

  it('names no day when its photos are not in order, because nobody can tell what is missing', async () => {
    expect(await found(shot('2026-12-20'), shot('2026-12-21'), shot('2026-12-23'))).toBe(`3 photos, ${upTo('2026-12-23')}`)
    expect(await found(shot('2026-12-23'), shot('2026-12-21'), shot('2026-12-20'))).toBe('3 photos')
    expect(await found(shot('2026-02-11'), shot('2026-01-04'), shot('2026-03-02'))).toBe('3 photos')
  })

  it('counts each photo once when the same day was typed twice, and knows how far the longer run came', async () => {
    const [long, short] = [[shot('2026-01-04'), shot('2026-02-11'), shot('2026-03-02')], [shot('2026-01-04'), shot('2026-02-11')]]
    expect(await found(...long, ...short)).toBe(`3 photos, ${upTo('2026-03-02')}`)
    expect(await found(...short, ...long)).toBe(`3 photos, ${upTo('2026-03-02')}`)
  })

  it('goes up to today at most, and names no day when all of it lies ahead', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-24T18:00:00'), toFake: ['Date'] })
    expect(await found(shot('2026-12-23'), shot('2026-12-24'), shot('2099-01-01'))).toBe(`3 photos, ${upTo('2026-12-24')}`)
    expect(await found(shot('2098-01-01'), shot('2099-01-01'))).toBe('2 photos')
  })

  it('knows its day also when no photo has a location', async () => {
    expect(await found(shot('2026-03-05', ' | '), shot('2026-05-05', ' | '))).toBe(`2 photos, ${upTo('2026-05-05')}`)
  })

  it('reports half a position', () => {
    expect(parseFile('photos-2026-12-20.txt', `${shot('2026-12-13')}\n${shot('2026-12-14', '48.2082 | ')}`).problems).toEqual(['1 line has no usable position and was skipped.'])
  })

  it('has a photo once, although in another time zone it was taken the day before, whichever file comes first', async () => {
    const abroad = () => new File(['2026-12-22T07:30:00+09:00 | 48.2082 | 16.3738'], 'photos-2026-12-22.txt')
    const back = () => new File(['2026-12-21T23:30:00+01:00 | 48.2082 | 16.3738'], 'photos-2026-12-23.txt')
    for (const files of [[abroad(), back()], [back(), abroad()]]) {
      await deleteEverything()
      for (const file of files) await loadFiles([file])
      expect((await db.points.toArray()).map(p => p.day)).toEqual(['2026-12-21'])
    }
  })
})

it('lists the file that changed last first, and says saves for places', async () => {
  const file = (name: string, text: string, lastModified: number) => new File([text], name, { lastModified })
  await loadFiles([
    file('screentime-2026-12-22.txt', 'Mail (12m)', 3000),
    file('photos-from-2026-01-01.txt', '2026-01-04T12:00:00 | 48.2082 | 16.3738', 9000),
    file('places-2026-12.txt', '2026-12-22T08:00:00 | 48.2082 | 16.3738 | Vienna\n2026-12-22T12:00:00 | 48.21 | 16.38 | Vienna', 3000),
  ])
  expect((await readStored()).files.map(f => [f.name, f.found])).toEqual([
    ['photos-from-2026-01-01.txt', `1 photo, up to ${formatDay('2026-01-04', { day: 'numeric', month: 'short', year: 'numeric' }).replaceAll(' ', '\u00a0')}`],
    ['screentime-2026-12-22.txt', '1 app'],
    ['places-2026-12.txt', '2 saves'],
  ])
})

it('never calls home new, not even after a move', () => {
  const points = saves(...run('2026-01-01', 90, (day, i) => at(day, MORNING_NOON_NIGHT, i < 60 ? '48.2500 | 16.4500 | Vienna' : VIENNA)).flat())
  const said = Object.values(stars({ points, spotNames: [HOME] })).flat()
  expect(said.filter(s => s.includes('New in Traces'))).toEqual([])
})

describe('the guides in the app and the descriptions for Siri', () => {
  const guides = readFileSync(new URL('../src/screens/Shortcuts.tsx', import.meta.url), 'utf8')
  const siri = new URL('../src/siri/', import.meta.url)
  const forSiri = readdirSync(siri).map(file => readFileSync(new URL(file, siri), 'utf8'))

  it('save files under names that the app reads', () => {
    const inGuides = [...guides.matchAll(/([a-z]+(?:-[a-z]+)*-)<V>/g)].map(([, name]) => name)
    const inDescriptions = [...forSiri.join('\n').matchAll(/file named "([a-z-]+)"/g)].map(([, name]) => name)
    expect(new Set(inGuides).size).toBeGreaterThan(5)
    expect(new Set(inDescriptions).size).toBeGreaterThan(4)
    for (const name of [...inGuides, ...inDescriptions]) expect(fileKind(`${name}2026-01-01.txt`), name).not.toBe('unknown')
  })

  it('both make Save photos year so that it can go on after it stopped', () => {
    const guide = guides.slice(guides.indexOf("title: '4. Save photo places'"), guides.indexOf("title: '5. "))
    for (const part of ['Order: Oldest First', 'Such as 2026-01-01', 'add 1 year', 'Up to which day? Tap Done for a whole year.', 'set Default Answer to', 'add 1 day', 'Media Type is Image', 'Append to Text File', 'photos-from-', 'Make New Line: on', 'Delete everything after the repeat', '“Save photos year”']) expect(guide, part).toContain(part)
    const description = forSiri.find(text => text.startsWith('Create a shortcut named "Save photos year"'))
    for (const part of ['Such as 2026-01-01', 'Add 1 year', 'Up to which day? Tap Done for a whole year.', 'as the default answer', 'add 1 day', 'media type is image', 'the oldest first', 'Append this text as a new line', '"photos-from-"', 'Nothing comes after the repeat']) expect(description, part).toContain(part)
  })
})
