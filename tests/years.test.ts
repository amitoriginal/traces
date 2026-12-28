import { describe, expect, it } from 'vitest'
import { period } from '../src/stats/daily'
import { yearsOf } from '../src/stats/diary'
import { mapBubbles } from '../src/stats/mapData'
import { buildModel } from '../src/model'
import { compareYears, tellPeriod } from '../src/stats/year'
import { unnamedPlaces } from '../src/stats/unnamed'
import { at, dataset, GRAZ, HOME, modelOf, MORNING_NOON_NIGHT, OFFICE, photos, run, SALZBURG, saves, shot, track, VIENNA } from './madeUp'

/** Long after everything here was saved. */
const TODAY = '2026-12-24'

describe('a calendar year or month as a period', () => {
  it('ends with the year, or with the last full day of this one', () => {
    expect(period('2025', '2026-12-22', '2025-03-04')).toEqual({ from: '2025-01-01', to: '2025-12-31', days: 365, end: '2025-12-31' })
    expect(period('2024', '2026-12-22', '2024-03-04').days).toBe(366)
    expect(period('2026', '2026-12-22', '2025-03-04')).toEqual({ from: '2026-01-01', to: '2026-12-22', days: 356, end: '2026-12-31' })
    // On the first of January, no day of the new year is over yet.
    expect(period('2027', '2026-12-31', '2025-03-04')).toEqual({ from: '2027-01-01', to: '2027-01-01', days: 1, end: '2027-12-31' })
  })

  it('ends with the month, however long that is, or with the last full day of this one', () => {
    expect(period('2025-03', '2026-12-22', '2025-03-04')).toEqual({ from: '2025-03-01', to: '2025-03-31', days: 31, end: '2025-03-31' })
    expect(period('2024-02', '2026-12-22', '2024-03-04').end).toBe('2024-02-29')
    expect(period('2025-02', '2026-12-22', '2024-03-04').days).toBe(28)
    expect(period('2026-12', '2026-12-22', '2025-03-04')).toEqual({ from: '2026-12-01', to: '2026-12-22', days: 22, end: '2026-12-31' })
    // On the first of a month, none of its days is over yet.
    expect(period('2026-03', '2026-02-28', '2025-03-04')).toEqual({ from: '2026-03-01', to: '2026-03-01', days: 1, end: '2026-03-31' })
  })

  it('lists the years that have any day, newest first', () => {
    expect(yearsOf(['2023-05-01', '2025-01-01', '2025-06-01', '2026-12-22'])).toEqual(['2026', '2025', '2023'])
  })

  it('shows only its own places on the map, up to the last save of this year or month', () => {
    const inGraz = (day: string) => day === '2026-01-20' || day === '2026-02-10'
    const points = [
      ...photos(...shot('2024-06-01', 3, SALZBURG), ...shot('2025-07-01', 5, GRAZ)),
      ...saves(...at('2025-07-01', MORNING_NOON_NIGHT, GRAZ), ...run('2026-01-01', 41, day => at(day, MORNING_NOON_NIGHT, inGraz(day) ? GRAZ : VIENNA)).flat()),
    ]
    const used = (date: string, seconds: number) => ({ date, app: 'Maps', seconds, byHour: Array.from({ length: 24 }, (_, h) => (h === 13 ? seconds : 0)) })
    const screen = [used('2025-07-01', 120), used('2026-01-20', 600), used('2026-01-21', 240)]
    const days = [{ date: '2025-07-01', steps: 9000 }, { date: '2026-01-20', steps: 3000 }, { date: '2026-02-10', steps: 100, inProgress: true as const }]
    // Saved in the middle of the newest day, so the last full one is the day before.
    const shown = (range: Parameters<typeof period>[0], layer: Parameters<typeof mapBubbles>[1] = 'time') => mapBubbles(buildModel(dataset({ points, screen, days, savedAt: '2026-02-10T12:00:00Z' }), range)!, layer, false).map(b => `${b.name}: ${b.shown}`).sort()
    expect(shown('2024')).toEqual(['Salzburg: 1 day'])
    expect(shown('2025')).toEqual(['Graz: 1 day'])
    // The newest day isn't over, and still counts here.
    expect(shown('2026')).toEqual(['Graz: 2 days', 'Vienna: 39 days'])
    expect(shown('2026-01')).toEqual(['Graz: 1 day', 'Vienna: 30 days'])
    expect(shown('2026-02')).toEqual(['Graz: 1 day', 'Vienna: 9 days'])
    expect(shown('2025-07', 'photos')).toEqual(['Graz: 5 photos'])
    // A month that has nothing any more shows all time, as a year does.
    expect(shown('2025-08')).toEqual(shown('all'))
    expect(shown('all')).toEqual(['Graz: 3 days', 'Salzburg: 1 day', 'Vienna: 39 days'])
    // Graz has other numbers in the year after.
    expect(shown('2025', 'photos')).toEqual(['Graz: 5 photos'])
    expect(shown('2025', 'steps')).toEqual([`Graz: ${(9000).toLocaleString()} steps a day`])
    expect(shown('2025', 'screen')).toEqual(['Graz: 2m a day'])
    expect(shown('2026', 'screen')).toEqual(['Graz: 10m a day', 'Vienna: 4m a day'])
  })
})

describe('a year as one story', () => {
  const away = new Set(['2025-04-10', '2025-04-11', '2025-04-12', '2025-09-01', '2025-12-31', '2026-01-01'])
  const model = modelOf({
    points: [
      ...saves(...run('2024-12-01', 420, day => at(day, MORNING_NOON_NIGHT, day === '2025-09-01' ? SALZBURG : away.has(day) ? GRAZ : VIENNA)).flat()),
      ...photos(...shot('2025-06-06', 9)),
    ],
    days: [
      ...run('2025-03-01', 200, day => ({ date: day, steps: day === '2025-05-05' ? 21_000 : 4000, distanceKm: 3, floors: day === '2025-05-05' ? 30 : 1 })),
      { date: '2026-01-02', steps: 100 },
    ],
    spotNames: [HOME],
  })
  const story = tellPeriod(model, '2025', model.diary(), TODAY)

  it('adds up what is known, and says for how many days', () => {
    expect(story).toMatchObject({ length: 365, placed: 365, steps: { value: 199 * 4000 + 21_000, days: 200, unfinished: false }, km: { value: 600, days: 200 }, photos: 9 })
    // Four days away, and the last one of the trip over New Year. Its day in January counts for the next year.
    expect(story.away).toBe(5)
    expect(story.trips.map(t => t.from)).toEqual(['2025-04-10', '2025-09-01', '2025-12-31'])
    // The trip itself is on both pages, or a year would have days away without any trip. The files end in January, and the
    // days since then are missing and not over.
    const after = tellPeriod(model, '2026', model.diary(), TODAY)
    expect(after).toMatchObject({ length: 357, away: 1 })
    expect(after.trips).toEqual([story.trips[2]])
    expect(after.placed).toBe(24)
  })

  it('tells one of its months in the same way', () => {
    const april = tellPeriod(model, '2025-04', model.diary(), TODAY)
    expect(april).toMatchObject({ length: 30, placed: 30, steps: { value: 120_000, days: 30 }, km: { value: 90 }, photos: 0, away: 3, trips: [story.trips[0]] })
    expect(april.most.map(m => [m.what, m.day])).toEqual([['Most steps', '2025-04-01'], ['Farthest from home', '2025-04-10'], ['Most floors', '2025-04-01']])
    // A trip over the end of a month belongs to both, and each has only its own days of it.
    const [december, january] = (['2025-12', '2026-01'] as const).map(month => tellPeriod(model, month, model.diary(), TODAY))
    expect([december!.trips, january!.trips]).toEqual([[story.trips[2]], [story.trips[2]]])
    expect([december!.away, january!.away]).toEqual([1, 1])
    // The files end on 24 January, and the days since then are missing.
    expect(january).toMatchObject({ length: 31, placed: 24 })
  })

  it('has the most of everything, with its day', () => {
    expect(story.most).toEqual([
      { what: 'Most steps', much: `${(21_000).toLocaleString()} steps`, day: '2025-05-05' },
      { what: 'Most photos', much: '9 photos', day: '2025-06-06' },
      { what: 'Farthest from home', much: '250 km, Salzburg', day: '2025-09-01' },
      { what: 'Most floors', much: '30 floors', day: '2025-05-05' },
    ])
  })

  it('knows the other days that stood out, such as the first one at a place', () => {
    const special = story.special.map(d => d.day)
    expect(special).toContain('2025-04-10')
    expect(special).toEqual(special.toSorted())
    // Those that already have the most of something are not listed twice.
    for (const { day } of story.most) expect(special).not.toContain(day)
  })

  it('takes no city of everyday life for a place far away', () => {
    // Half of the week in Salzburg, 250 km from home, and one day in Graz, which is nearer.
    const between = modelOf({ points: saves(...run('2025-01-01', 120, (day, i) => at(day, MORNING_NOON_NIGHT, day === '2025-03-03' ? GRAZ : i % 7 < 3 ? SALZBURG : VIENNA)).flat()) })
    const { most } = tellPeriod(between, '2025', between.diary(), TODAY)
    expect(most.map(m => `${m.what}: ${m.much}`)).toEqual(['Farthest from home: 140 km, Graz'])
  })

  it('counts a trip that is still going on, up to the last save', () => {
    const going = modelOf({ points: saves(...run('2026-01-01', 41, day => at(day, MORNING_NOON_NIGHT, day === '2026-02-10' ? GRAZ : VIENNA)).flat()), days: [{ date: '2026-02-10', steps: 5, inProgress: true }], savedAt: '2026-02-10T12:00:00Z' })
    expect(tellPeriod(going, '2026', going.diary(), '2026-02-10')).toMatchObject({ length: 41, away: 1 })
  })

  it('says nothing of what it has nothing of', () => {
    const quiet = modelOf({ days: [{ date: '2025-05-05', steps: 10 }, { date: '2026-05-05', steps: 10 }] })
    expect(tellPeriod(quiet, '2025', quiet.diary(), TODAY)).toMatchObject({ length: 365, placed: 0, photos: 0, away: 0, trips: [], most: [{ what: 'Most steps', much: '10 steps', day: '2025-05-05' }] })
  })
})

describe('years next to each other', () => {
  const INNSBRUCK = '47.2692 | 11.4041 | Innsbruck'
  const model = modelOf({
    points: [
      ...photos(...shot('2022-08-01', 3, SALZBURG), ...shot('2024-05-01', 2, SALZBURG), ...shot('2024-05-02', 2, GRAZ), ...shot('2031-01-01', 2, INNSBRUCK)),
      ...saves(...run('2025-12-30', 4, day => at(day, MORNING_NOON_NIGHT, VIENNA)).flat(), ...at('2026-01-03', ['09'], GRAZ), ...at('2026-01-03', ['21'], VIENNA)),
    ],
    days: [{ date: '2023-03-03', steps: 5000 }],
  })

  it('know which areas no earlier year has', () => {
    expect(compareYears(model)).toEqual([
      { year: '2026', areas: 2, fresh: 0, days: 3 },
      { year: '2025', areas: 1, fresh: 1, days: 2 },
      // An area counts as new once, also after a year without it. 2023 has steps and no place, and 2031 is a wrong clock.
      { year: '2024', areas: 2, fresh: 1, days: 2 },
      { year: '2022', areas: 1, fresh: 1, days: 1 },
    ])
  })

  it('count the same areas and days as the Map for each year', () => {
    for (const { year, areas, days } of compareYears(model)) {
      expect(mapBubbles({ ...model, period: period(year as '2026', model.lastDay, model.lastDay) }, 'time', false)).toHaveLength(areas)
      expect(tellPeriod(model, year as '2026', model.diary(), TODAY).placed).toBe(days)
    }
  })

  it('are none without any place', () => {
    expect(compareYears(modelOf({ days: [{ date: '2025-05-05', steps: 10 }] }))).toEqual([])
  })
})

describe('places without a name', () => {
  const cafe = '48.2000 | 16.3300 | Vienna'
  const points = [
    ...saves(...run('2026-01-01', 10, day => at(day, ['09'], VIENNA)).flat(), ...run('2026-01-03', 4, day => at(day, ['12'], OFFICE)).flat(), ...at('2026-01-05', ['18', '19'], cafe)),
    ...photos(...shot('2026-01-08', 3, GRAZ)),
  ]
  const named = (spotNames: Parameters<typeof modelOf>[0]['spotNames'], skipped: { lat: number; lon: number }[] = []) => unnamedPlaces(modelOf({ points, spotNames }), skipped).map(p => [p.spot.name, p.days.length, p.photos])

  it('come with the most days first, and of those with as many the latest', () => {
    expect(named([])).toEqual([['Place in Vienna', 10, 0], ['Place in Vienna', 4, 0], ['Place in Graz', 1, 3], ['Place in Vienna', 1, 0]])
    expect(named([HOME])).toHaveLength(3)
  })

  it('leave out the ones that someone skipped, also when they moved a little', () => {
    expect(named([HOME], [{ lat: 48.2301, lon: 16.4102 }])).toEqual([['Place in Graz', 1, 3], ['Place in Vienna', 1, 0]])
    // The café is 3 km from home, and stays when home is skipped.
    expect(named([], [{ lat: 48.2082, lon: 16.3738 }])).toHaveLength(3)
  })

  it('are no points of a track, and none of a photo from the future', () => {
    const more = [...points, ...track(...at('2026-01-09', ['10', '11'], '48.3000 | 16.5000')), ...photos(...shot('2099-01-01', 2, SALZBURG))]
    expect(unnamedPlaces(modelOf({ points: more, spotNames: [HOME] }), []).map(p => p.spot.name)).toEqual(['Place in Vienna', 'Place in Graz', 'Place in Vienna'])
  })
})

it('names the farthest of several areas of one day, with a round distance', () => {
  const trip = [...at('2025-05-10', ['09', '21'], SALZBURG), ...at('2025-05-10', ['14'], '47.2692 | 11.4041 | Innsbruck')]
  const model = modelOf({ points: saves(...run('2025-03-01', 30, day => at(day, MORNING_NOON_NIGHT, VIENNA)).flat(), ...trip) })
  expect(tellPeriod(model, '2025', model.diary(), TODAY).most.find(m => m.what === 'Farthest from home')).toEqual({ what: 'Farthest from home', much: '390 km, Innsbruck', day: '2025-05-10' })
})
