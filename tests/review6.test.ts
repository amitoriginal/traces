import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildModel } from '../src/model'
import type { Trip } from '../src/stats/trips'
import type { DiaryDay } from '../src/stats/diary'
import { mapBubbles } from '../src/stats/mapData'
import { sayKnown, sayPlaced, shorten, tellPeriod, weight } from '../src/stats/year'
import { at, dataset, GRAZ, modelOf, MORNING_NOON_NIGHT, run, saves, VIENNA } from './madeUp'

// What an independent review found in the page of a year and in the periods of the Map, on 24 December 2026.

describe('on the first of January', () => {
  beforeEach(() => { vi.useFakeTimers({ now: new Date('2027-01-01T12:00:00') }) })
  afterEach(() => { vi.useRealTimers() })

  // At home all of last year, and in Graz since this morning.
  const points = () => saves(...run('2026-01-01', 366, day => at(day, day === '2027-01-01' ? ['09'] : MORNING_NOON_NIGHT, day === '2027-01-01' ? GRAZ : VIENNA)).flat())

  it('the year that just ended ends, on its page and on the Map', () => {
    const model = modelOf({ points: points(), days: run('2026-01-01', 365, day => ({ date: day, steps: 5000 })) })
    const story = tellPeriod(model, '2026', model.diary(), '2027-01-01')
    expect(story).toMatchObject({ length: 365, placed: 365, away: 0, trips: [], steps: { days: 365 } })
    const shown = (range: Parameters<typeof buildModel>[1]) => mapBubbles(buildModel(dataset({ points: points() }), range)!, 'time', false).map(b => `${b.name} ${b.days}`)
    expect(shown('2026')).toEqual(['Vienna 365'])
    expect(shown('2027')).toEqual(['Graz 1'])
    expect(shown('all')).toEqual(['Vienna 365', 'Graz 1'])
    // The new year has one day so far, which isn't over. The same goes for its first month, and for the last one of the old year.
    expect(shown('2026-12')).toEqual(['Vienna 31'])
    expect(shown('2027-01')).toEqual(['Graz 1'])
    for (const range of ['2027', '2027-01'] as const) expect(tellPeriod(model, range, model.diary(), '2027-01-01')).toMatchObject({ length: 1, placed: 1, away: 1 })
    expect(tellPeriod(model, '2026-12', model.diary(), '2027-01-01')).toMatchObject({ length: 31, placed: 31, away: 0, trips: [] })
  })
})

describe('the days of a year', () => {
  it('are all of them, also when the files end in June', () => {
    const model = modelOf({ points: saves(...run('2024-10-01', 244, day => at(day, MORNING_NOON_NIGHT, VIENNA)).flat()), days: run('2025-01-01', 152, day => ({ date: day, steps: 5000 })) })
    expect(tellPeriod(model, '2025', model.diary(), '2026-12-24')).toMatchObject({ length: 365, steps: { days: 152 } })
    expect(tellPeriod(model, '2025', model.diary(), '2025-08-01').length).toBe(212)
    expect(tellPeriod(model, '2024', model.diary(), '2026-12-24').length).toBe(366)
  })

  it('go up to today once today has something, so a missing day is seen', () => {
    const model = modelOf({ days: run('2026-01-01', 358, day => ({ date: day, steps: 5000, ...(day === '2026-12-24' ? { inProgress: true as const } : {}) })).filter(d => d.date !== '2026-03-03') })
    expect(tellPeriod(model, '2026', model.diary(), '2026-12-24')).toMatchObject({ length: 358, steps: { days: 357, unfinished: true } })
    expect(tellPeriod(model, '2026', model.diary(), '2026-12-24').placed).toBe(0)
  })
})

it('says for how many days the numbers of a year are known, and only where some are missing', () => {
  const said = (steps?: number, km?: number) => sayKnown({ length: 350, ...(steps && { steps: { value: 1, days: steps, unfinished: true } }), ...(km && { km: { value: 1, days: km, unfinished: true } }) })
  expect([said(), said(350), said(350, 350)]).toEqual([undefined, undefined, undefined])
  expect(said(45, 45)).toBe('Steps and distance are known for 45 of 350 days.')
  expect(said(350, 45)).toBe('Distance is known for 45 of 350 days.')
  expect([said(45), said(45, 350)]).toEqual(Array(2).fill('Steps are known for 45 of 350 days.'))
  expect(said(300, 45)).toBe('Steps are known for 300 and distance for 45 of 350 days.')
  expect([sayPlaced({ placed: 3, length: 28 }), sayPlaced({ placed: 28, length: 28 })]).toEqual(['Places are known for 3 of 28 days.', undefined])
})

it('lets a star that nothing has beaten count as much as two others', () => {
  const of = (...days: number[]) => weight({ specials: days.map(d => ({ kind: 'steps', days: d, what: '', title: '' })) })
  expect(of(Infinity)).toBeGreaterThan(of(365, 300))
  expect(of(Infinity)).toBe(of(365, 365))
  // More than a year ago says no more than a year.
  expect(of(3000)).toBe(of(365))
  expect(of(70, 80)).toBeGreaterThan(of(140))
})

it('shows the longest trips, the most of something, and the days on which most came together, of two alike the earlier one', () => {
  const trip = (from: string, to: string) => ({ from, to, stays: [] }) as unknown as Trip
  const star = (day: string, ...since: number[]) => ({ day, specials: since.map(days => ({ kind: 'steps', days, what: '', title: '' })) }) as unknown as DiaryDay
  const most = (what: string) => ({ what, much: '', day: '2026-01-01' })
  const trips = [trip('2026-01-05', '2026-01-06'), trip('2026-02-01', '2026-02-04'), trip('2026-03-01', '2026-03-09'), trip('2026-04-01', '2026-04-04'), trip('2026-05-01', '2026-05-04')]
  const special = [star('2026-01-10', 70), star('2026-02-10', 200), star('2026-03-10', 100, 100), star('2026-04-10', Infinity)]
  const starts = (list: Trip[]) => list.map(t => t.from)
  const short = shorten({ trips, most: [most('Most steps')], special }, 3)
  expect(starts(short.trips)).toEqual(['2026-03-01', '2026-02-01', '2026-04-01'])
  expect(short.special.map(d => d.day)).toEqual(['2026-04-10', '2026-02-10'])
  // When all of them fit, they stand in the order in which they happened.
  expect(starts(shorten({ trips: trips.slice(0, 3), most: [], special: [] }, 3).trips)).toEqual(['2026-01-05', '2026-02-01', '2026-03-01'])
  expect(shorten({ trips: [], most: ['Most steps', 'Most photos', 'Farthest from home', 'Most floors'].map(most), special }, 3)).toMatchObject({ trips: [], most: [{ what: 'Most steps' }, { what: 'Most photos' }, { what: 'Farthest from home' }], special: [] })
})

it('shows all time when a chosen year has no day any more', () => {
  const data = dataset({ days: run('2026-01-01', 60, day => ({ date: day, steps: 5000 })) })
  expect(buildModel(data, '2025')!.range).toBe('all')
  expect(buildModel(data, '2026')!.range).toBe('2026')
})

it('never lets the hours of a later year decide how an earlier one is shown', () => {
  const points = saves(...run('2025-05-01', 20, day => at(day, MORNING_NOON_NIGHT, VIENNA)).flat(), ...run('2026-05-01', 20, day => at(day, MORNING_NOON_NIGHT, VIENNA)).flat())
  const byHour = Array.from({ length: 24 }, (_, h) => (h === 13 ? 600 : 0))
  const screen = [...run('2025-05-01', 20, date => ({ date, app: 'Maps', seconds: 1800 })), ...run('2026-05-01', 20, date => ({ date, app: 'Maps', seconds: 600, byHour }))]
  const shown = (range: '2025' | '2026', close: boolean) => mapBubbles(buildModel(dataset({ points, screen }), range)!, 'screen', close).map(b => `${b.kind} ${b.shown}`)
  // Without hours a day belongs to its area as a whole, also close up. With them it belongs to single places.
  expect(shown('2025', true)).toEqual(['area 30m a day'])
  expect(shown('2026', true)).toEqual(['spot 10m a day'])
})
