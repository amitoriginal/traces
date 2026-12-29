import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DayKey, DayNote } from '../src/data/types'
import { countMoods, findDays } from '../src/stats/diary'
import { tellPeriod } from '../src/stats/year'
import { at, MORNING_NOON_NIGHT, memories, modelOf, run, saves, VIENNA } from './madeUp'

const TODAY = '2026-03-20'
beforeEach(() => { vi.useFakeTimers({ now: new Date(`${TODAY}T20:00:00`), toFake: ['Date'] }) })
afterEach(() => { vi.useRealTimers() })

const steps = run('2026-02-20', 25, date => ({ date, steps: 6000 }))
const MOODS: DayNote[] = [{ day: '2026-02-27', mood: 'bad' }, { day: '2026-03-02', mood: 'great' }, { day: '2026-03-04', mood: 'okay' }, { day: '2026-03-05', mood: 'great', note: 'Lunch by the river' }]

describe('moods', () => {
  it('are counted from the best to the worst, and days without one are left out', () => {
    expect(countMoods([...MOODS, {}]).map(({ mood, count }) => `${count} ${mood}`)).toEqual(['2 great', '0 good', '1 okay', '0 low', '1 bad'])
  })

  it('stand in the diary, where a search finds them by name', () => {
    const diary = modelOf({ days: steps, dayNotes: MOODS }).diary()
    expect(diary.filter(d => d.mood).map(d => `${d.day} ${d.mood}`)).toEqual(['2026-03-05 great', '2026-03-04 okay', '2026-03-02 great', '2026-02-27 bad'])
    expect(findDays(diary, 'Great').map(d => d.day)).toEqual(['2026-03-05', '2026-03-02'])
    expect(findDays(diary, 'great river').map(d => d.day)).toEqual(['2026-03-05'])
  })

  it('belong to their year and month, also those of a day without files', () => {
    const model = modelOf({ days: steps, dayNotes: [...MOODS, { day: TODAY, mood: 'good' }] })
    const told = (range: '2026' | '2026-03') => tellPeriod(model, range, model.diary(), TODAY)
    expect(told('2026').moods).toHaveLength(5)
    expect(told('2026-03').moods.map(d => d.day)).toEqual(['2026-03-02', '2026-03-04', '2026-03-05', TODAY])
    // Today counts among the days of the month once something is known about it.
    expect(told('2026-03').length).toBe(20)
  })
})

describe('on this day', () => {
  const points = saves(...['2024', '2025'].flatMap(year => run(`${year}-03-01`, 30, day => at(day, MORNING_NOON_NIGHT, VIENNA)).flat()))
  const all = (dayNotes: DayNote[]) => memories({ points, dayNotes }, TODAY)
  const years = (dayNotes: DayNote[]) => all(dayNotes).filter(m => !m.plain).map(m => m.line.day)

  it('a great day is a memory, and it wins over an ordinary one on the very date', () => {
    expect(years([{ day: '2025-03-18', mood: 'great' }])).toEqual(['2025-03-18'])
    expect(years([{ day: '2025-03-18', mood: 'good' }])).toEqual([])
  })

  it('a hard day comes back only with own words', () => {
    for (const mood of ['low', 'bad'] as const) {
      expect(years([{ day: '2025-03-20', mood }])).toEqual([])
      expect(years([{ day: '2025-03-20', mood, note: 'Missed the last train' }])).toEqual(['2025-03-20'])
      // Below a day that someone looks at, ordinary days lead a year back. A hard one doesn't.
      expect(all([]).map(m => m.line.day)).toEqual(['2025-03-20', '2024-03-20'])
      expect(all([{ day: '2025-03-20', mood }]).map(m => m.line.day)).toEqual(['2024-03-20'])
    }
  })

  it('a day that is only known as sick, from when days could be marked, is a hard one too', () => {
    expect(years([{ day: '2025-03-20', note: 'Sick' }])).toEqual([])
    expect(all([{ day: '2025-03-20', note: 'Sick' }]).map(m => m.line.day)).toEqual(['2024-03-20'])
    expect(years([{ day: '2025-03-20', note: 'Sick', mood: 'low' }])).toEqual([])
    expect(years([{ day: '2025-03-20', note: 'Sick. Soup from Lena' }])).toEqual(['2025-03-20'])
    // Holidays and days of leave were no hard days.
    expect(years([{ day: '2025-03-20', note: 'Holiday' }])).toEqual(['2025-03-20'])
  })

  it('of a hard day only the words count, and not its star', () => {
    // Someone came back to Graz on both days, and one of them was a bad one.
    const graz = (day: DayKey) => [...at(day, ['08'], VIENNA), ...at(day, ['12', '20'], '47.0707 | 15.4395 | Graz')]
    const trips = saves(...run('2025-01-01', 100, day => (['2025-01-10', '2025-03-18', '2025-03-21'].includes(day) ? graz(day) : at(day, MORNING_NOON_NIGHT, VIENNA))).flat())
    const told = (dayNotes: DayNote[]) => memories({ points: trips, dayNotes }, TODAY).map(m => [m.line.day, m.special !== undefined])
    expect(told([{ day: '2025-03-18', note: 'Rain' }])).toEqual([['2025-03-18', true]])
    expect(told([{ day: '2025-03-18', note: 'Rain', mood: 'bad' }])).toEqual([['2025-03-18', false]])
    expect(told([{ day: '2025-03-18', note: 'Rain', mood: 'bad' }, { day: '2025-03-19', note: 'Sun' }])).toEqual([['2025-03-19', false]])
    expect(told([{ day: '2025-03-18', note: 'Rain' }, { day: '2025-03-19', note: 'Sun' }])).toEqual([['2025-03-18', true]])
  })
})

describe('days that are not loaded yet', () => {
  it('can be opened up to today, but the diary does not list them before something is said', () => {
    const model = modelOf({ days: steps })
    expect(model.lastLoaded).toBe('2026-03-16')
    expect(model.daysWithData.at(-1)).toBe('2026-03-16')
    expect(model.openDays.slice(-5)).toEqual(['2026-03-16', '2026-03-17', '2026-03-18', '2026-03-19', TODAY])
    expect(model.diary()[0]?.day).toBe('2026-03-16')
    const said = modelOf({ days: steps, dayNotes: [{ day: TODAY, mood: 'good' }] })
    expect(said.lastLoaded).toBe('2026-03-16')
    expect(said.openDays).toEqual(model.openDays)
    expect(said.diary()[0]).toMatchObject({ day: TODAY, mood: 'good' })
  })

  it('a gap in the middle stays closed', () => {
    const model = modelOf({ days: steps.filter(d => d.date !== '2026-03-01') })
    expect(model.openDays).not.toContain('2026-03-01')
  })
})
