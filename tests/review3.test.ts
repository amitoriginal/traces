import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays, daysOfMonth, monthsOf, toDayKey } from '../src/data/dates'
import { db, deleteEverything, loadFiles } from '../src/data/db'
import { readSetting, setSetting } from '../src/data/settings'
import { fileKind, parsePlaces } from '../src/data/parse'
import type { AreaName, Dataset } from '../src/data/types'
import { noEntries } from '../src/data/entries'
import { buildModel } from '../src/model'
import { tellDay } from '../src/stats/day'
import { mapBubbles } from '../src/stats/mapData'
import { recallPlace, rememberPlace, rememberWelcomed, START, wasWelcomed } from '../src/ui/place'

const today = toDayKey(new Date())
const yesterday = addDays(today, -1)
const model = (lines: string[], areaNames: AreaName[] = []) => {
  const { points } = parsePlaces(lines.join('\n'), 'log')
  const data: Dataset = { isSample: false, days: [], points, screen: [], events: [], ...noEntries(), areaNames }
  return buildModel(data, 'all' as never)!
}

beforeEach(async () => {
  await deleteEverything()
  await db.meta.clear()
})

it('shows streets until someone turns them off, and keeps that choice when data is deleted', async () => {
  expect(await readSetting('streets')).toBe(true)
  expect([await readSetting('flat'), await readSetting('solid'), await readSetting('lightMap')]).toEqual([false, false, false])
  await loadFiles([new File([`${yesterday}T08:00:00Z | 47.38 | 8.54 | Zurich`], 'location.txt')])
  expect(await readSetting('streets')).toBe(true)
  await setSetting('streets', false)
  await deleteEverything()
  expect(await db.points.count()).toBe(0)
  expect(await readSetting('streets')).toBe(false)
  await setSetting('streets', true)
  expect(await readSetting('streets')).toBe(true)
})

it('ignores files that only start with the same word', async () => {
  expect(['ScreenTime.tsx', 'photos-2026.heic', 'Location.pdf', 'calendar.ics'].map(fileKind)).toEqual(Array(4).fill('unknown'))
  expect(['screentime-2026-12-15.txt', 'Health-2026-12-16.TXT', 'location', 'photos-2025.csv', 'health-16.12.2026'].map(fileKind)).toEqual(['screentime', 'health', 'location', 'photos', 'health'])
  const result = await loadFiles([new File(['export {}'], 'ScreenTime.tsx'), new File([`${yesterday}T08:00:00Z | 47.38 | 8.54 | Zurich`], 'location.txt')])
  expect(result).toMatchObject({ ours: 1, filesRead: 1, placesAdded: 1, problems: [] })
})

it('knows which area names the person chose', () => {
  const lines = [`${yesterday}T08:00:00Z | 47.38 | 8.54 | Zurich`, `${yesterday}T18:00:00Z | 46.95 | 7.45 | Bern`]
  const bubbles = mapBubbles(model(lines, [{ id: 'x', lat: 46.95, lon: 7.45, name: 'Parents' }]), 'time', false)
  expect(Object.fromEntries(bubbles.map(b => [b.name, b.ownName]))).toEqual({ Zurich: false, Parents: true })
})

it('puts a stop where it was saved that day, not where the place was first seen', () => {
  const m = model([`${addDays(yesterday, -1)}T08:00:00Z | 47.3800 | 8.5400 | Zurich`, `${yesterday}T08:00:00Z | 47.3812 | 8.5400 | Zurich`])
  const story = tellDay(m.data, yesterday, m.spots, m.spotOf)
  expect(m.spots.size).toBe(1)
  expect(story.stops[0]).toMatchObject({ lat: 47.3812, lon: 8.54 })
  expect(story.entries[0].at).toEqual({ lat: story.route[0].lat, lon: story.route[0].lon })
})

it('lists the days of a month and the months in between', () => {
  expect(daysOfMonth('2028-02')).toHaveLength(29)
  expect([daysOfMonth('2026-12')[0], daysOfMonth('2026-12').at(-1)]).toEqual(['2026-12-01', '2026-12-31'])
  expect(monthsOf(['2025-11-30', '2026-01-02', '2026-02-01'])).toEqual(['2026-02', '2026-01', '2025-12', '2025-11'])
  expect(monthsOf(['2026-12-17'])).toEqual(['2026-12'])
  expect(monthsOf([])).toEqual([])
})

describe('opening the app again', () => {
  const store = new Map<string, string>()
  const hour = 60 * 60 * 1000
  const place = { tab: 'data', part: 'screen', diary: { part: 'trips', trip: '2026-11-14' }, map: { layer: 'photos', opened: '2025-03', list: 'trips' }, range: 365, mapRange: '2025', day: '2026-12-03', dataPage: 'shortcuts', naming: true, guides: ['1. Save places'], scroll: 420 } as const
  beforeEach(() => {
    store.clear()
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) })
  })
  afterEach(() => vi.unstubAllGlobals())

  it('greets a first visit once', () => {
    expect(wasWelcomed()).toBe(false)
    rememberWelcomed()
    expect(wasWelcomed()).toBe(true)
  })

  it('continues exactly where it was after a short break', () => {
    rememberPlace({ ...place, guides: [...place.guides] }, 1000)
    expect(recallPlace(1000 + hour)).toEqual(place)
  })

  it('keeps the screen and the period after a long break, but not an old day', () => {
    rememberPlace({ ...place, guides: [...place.guides] }, 1000)
    expect(recallPlace(1000 + 5 * hour)).toEqual({ ...START, tab: 'data', part: 'screen', diary: { part: 'trips' }, range: 365 })
  })

  it('finds the cards of a trip again, but none without a trip', () => {
    const recall = (diary: object) => {
      store.set('where-i-was', JSON.stringify({ at: 1000, tab: 'diary', diary: { part: 'trips', ...diary } }))
      return recallPlace(1000 + hour).diary
    }
    expect(recall({ trip: '2026-11-14', cards: true })).toEqual({ part: 'trips', trip: '2026-11-14', cards: true })
    for (const wrong of [{ cards: true }, { trip: 'soon', cards: true }]) expect(recall(wrong)).toEqual({ part: 'trips' })
    expect(recall({ trip: '2026-11-14', cards: 'yes' })).toEqual({ part: 'trips', trip: '2026-11-14' })
  })

  it('finds the page behind the Data tab again', () => {
    const recall = (saved: object) => {
      store.set('where-i-was', JSON.stringify({ at: 1000, ...saved }))
      return recallPlace(1000 + hour).dataPage
    }
    expect(recall({ tab: 'data', dataPage: 'about' })).toBe('about')
    for (const dataPage of ['gone', 'toString', 7, null]) expect(recall({ tab: 'data', dataPage })).toBeUndefined()
    expect(recall({ tab: 'map', dataPage: 'about' })).toBeUndefined()
  })

  it('finds the period, the list and the kind of data of the Map again, and nothing else that was saved there', () => {
    const recall = (map: object, mapRange?: unknown) => {
      store.set('where-i-was', JSON.stringify({ at: 1000, tab: 'map', map, mapRange }))
      const place = recallPlace(1000 + hour)
      return [place.map, place.mapRange]
    }
    expect(recall({ opened: 90, list: 'highlights' }, '2026-02')).toEqual([{ opened: 90, list: 'highlights' }, '2026-02'])
    expect(recall({ opened: '2025', layer: 'steps', pick: { id: 'x', kind: 'spot' }, seen: { west: 1 } }, 'all')).toEqual([{ opened: '2025', layer: 'steps' }, 'all'])
    for (const wrong of ['2025-1', '2025-03-01', 'toString', 7, null, ['2025']]) expect(recall({ layer: wrong, opened: wrong, list: wrong }, wrong)).toEqual([{}, undefined])
  })

  it('starts from the beginning when nothing usable was saved', () => {
    expect(recallPlace()).toEqual(START)
    for (const text of ['not json', '{"tab":"gone","part":7,"dataPage":"files","range":12,"mapRange":"soon","day":"soon","map":7,"diary":{"part":"weeks","trip":"2025"},"at":1}', 'null']) {
      store.set('where-i-was', text)
      expect(recallPlace(2)).toEqual(START)
    }
    vi.stubGlobal('localStorage', undefined)
    expect(recallPlace()).toEqual(START)
    expect(() => rememberPlace(START)).not.toThrow()
  })
})
