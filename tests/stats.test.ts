import { describe, expect, it } from 'vitest'
import { addDays, daysBetween, weekday } from '../src/data/dates'
import { makeSample } from '../src/data/sample'
import { findAreas } from '../src/stats/areas'
import { buckets, change, compare, lastFullDay, period, randomFrom, weekdayPattern } from '../src/stats/daily'
import { findInsights } from '../src/stats/insights'

const series = (from: string, values: number[]) => values.map((value, i) => ({ date: addDays(from, i), value }))

describe('days', () => {
  it('counts across clock changes and leap days', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30')
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29')
    expect(daysBetween('2026-10-24', '2026-10-26')).toBe(2)
    expect(weekday('2026-12-14')).toBe(0)
  })

  it('leaves out the day that is still in progress', () => {
    const data = { ...makeSample('2026-12-16'), savedAt: '2026-12-16T21:40:00Z' }
    expect(lastFullDay(data, '2026-12-16')).toBe('2026-12-15')
    expect(lastFullDay(data, '2026-12-20')).toBe('2026-12-15')
  })
})

describe('periods', () => {
  const p = period(30, '2026-12-15', '2026-01-01')

  it('compares with the period before only when both are mostly complete', () => {
    const before = series(addDays(p.from, -30), Array(30).fill(5000))
    const now = series(p.from, Array(30).fill(6000))
    expect(change([...before, ...now], p)).toBeCloseTo(0.2)
    expect(change(now, p)).toBeUndefined()
  })

  it('keeps missing days as gaps, not zeros', () => {
    const b = buckets(series('2026-12-10', [4000]), p)
    expect(b).toHaveLength(30)
    expect(b.filter(x => x.value !== null)).toHaveLength(1)
  })

  it('uses weeks for a year', () => {
    const b = buckets(series('2026-01-01', Array(349).fill(1)), period(365, '2026-12-15', '2026-01-01'))
    expect(b.length).toBeLessThanOrEqual(54)
  })
})

it('finds the middle value of each weekday', () => {
  const pattern = weekdayPattern(series('2026-12-07', [1, 2, 3, 4, 5, 6, 7, 3, 2, 3, 4, 5, 6, 7]))
  expect(pattern[0]).toMatchObject({ typical: 2, days: 2 })
})

describe('comparing two kinds of day', () => {
  const random = randomFrom(3)
  const noisy = (from: string, n: number, base: number) => series(from, Array.from({ length: n }, () => base + random() * 1000))

  it('calls a large difference clear', () => {
    expect(compare(noisy('2026-01-01', 100, 9000), noisy('2026-06-01', 100, 6000))?.verdict).toBe('clear')
  })

  it('does not claim a difference that is not there', () => {
    expect(compare(noisy('2026-01-01', 100, 6000), noisy('2026-06-01', 100, 6000))?.verdict).toBe('unclear')
  })

  it('asks for more days when there are few', () => {
    expect(compare(noisy('2026-01-01', 5, 9000), noisy('2026-06-01', 100, 6000))?.verdict).toBe('too few days')
  })

  it('rarely sees a weekend effect in data that only drifts', () => {
    let claims = 0
    for (let run = 0; run < 60; run++) {
      const r = randomFrom(run + 100)
      let level = 0
      const drift = series('2026-01-01', Array.from({ length: 180 }, () => (level = level * 0.6 + (r() - 0.5) * 2000) + 6000))
      const c = compare(drift.filter(d => weekday(d.date) >= 5), drift.filter(d => weekday(d.date) < 5), 300)
      if (c?.verdict === 'clear') claims++
    }
    // 5% of 60 would be 3 by chance alone.
    expect(claims).toBeLessThanOrEqual(8)
  })
})

describe('areas', () => {
  const data = makeSample('2026-12-16')

  it('groups points into the cities of the made-up trips', () => {
    const { areas, areaOfDay } = findAreas(data.points, [])
    expect(areas.map(a => a.name).sort()).toEqual(['Coimbra', 'Lagos', 'Lisbon', 'Madrid', 'Paris', 'Porto', 'Seville'])
    expect(areas[0].name).toBe('Lisbon')
    expect(areaOfDay.size).toBe(421)
  })

  it('uses a name the person gave when there is no city', () => {
    const points = data.points.filter(p => p.city === 'Paris').map(p => ({ ...p, city: undefined }))
    expect(findAreas(points, []).areas[0].named).toBe(false)
    expect(findAreas(points, [{ id: 'x', lat: 48.86, lon: 2.35, name: 'Paris trip' }]).areas[0].name).toBe('Paris trip')
  })
})

it('writes insights that match the made-up data', () => {
  const data = makeSample('2026-12-16')
  const { areas, areaOfDay } = findAreas(data.points, [])
  const totals = new Map<string, number>()
  data.screen.forEach(r => totals.set(r.date, (totals.get(r.date) ?? 0) + r.seconds))
  const insights = findInsights({
    steps: data.days.filter(d => d.date < '2026-12-16').map(d => ({ date: d.date, value: d.steps! })),
    screen: [...totals].map(([date, value]) => ({ date, value })),
    lastDay: '2026-12-15',
    areas,
    home: areas.find(a => a.name === 'Porto'),
    areaOfDay,
    marked: new Set(),
  })
  expect(insights.map(i => i.id)).toEqual(['week', 'weekend', 'cities', 'screen'])
  // Nearly every weekend is spent in Porto, so only weekdays can tell the two cities apart.
  expect(insights.find(i => i.id === 'weekend')?.detail).toMatch(/most weekends in Porto, so the city can be the reason too/)
  expect(insights.find(i => i.id === 'cities')?.title).toMatch(/weekdays in Porto (than in|and) Lisbon|Weekdays in Porto and Lisbon/)
})

describe('findings about places', () => {
  const steps = Array.from({ length: 200 }, (_, i) => ({ date: addDays('2026-05-04', i), value: 5000 + (i * 37) % 900 + (i % 7 >= 5 ? 2500 : 0) }))
  const area = (id: string) => ({ id, name: id, lat: 0, lon: 0, named: true, ownName: false, days: 0, firstDay: '', lastDay: '' })
  const areas = [area('Zurich'), area('Geneva'), area('Vienna')]
  const find = (home: string, where: (i: number) => string, rows = steps) =>
    findInsights({ steps: rows, screen: [], lastDay: rows.at(-1)!.date, areas, home: areas.find(a => a.name === home), areaOfDay: new Map(steps.map((d, i) => [d.date, where(i)])), marked: new Set() })

  it('never calls weekends at home days away, whichever city is home', () => {
    for (const home of ['Zurich', 'Geneva']) {
      const found = find(home, i => (i % 7 >= 5 ? 'Geneva' : 'Zurich'))
      expect(found.map(i => i.id)).not.toContain('away')
      // There was no weekday in Geneva, so nothing can be said about the city itself.
      expect(found.map(i => i.id)).not.toContain('cities')
      expect(found.find(i => i.id === 'weekend')?.detail).toMatch(/most weekends in Geneva/)
    }
  })

  it('asks for more weekdays instead of saying that two cities look alike', () => {
    const found = find('Geneva', i => (i % 7 >= 5 || i % 50 === 0 ? 'Geneva' : 'Zurich')).find(i => i.id === 'cities')
    expect(found).toMatchObject({ verdict: 'too few days', title: 'Weekdays in Geneva against Zurich' })
    expect(found?.detail).toMatch(/^Not enough days yet/)
  })

  it('still compares days away for someone with one home and a few trips', () => {
    expect(find('Zurich', i => (i > 180 && i < 196 ? 'Vienna' : 'Zurich')).map(i => i.id)).toContain('away')
  })

  it('compares two cities on all days when the weekends are mixed', () => {
    const found = find('Zurich', i => (Math.floor(i / 7) % 2 ? 'Geneva' : 'Zurich')).find(i => i.id === 'cities')
    expect(found?.title).toMatch(/Days in Zurich and Geneva look alike|steps on days in Zurich than in Geneva/)
  })
})

it('says of a usual week between what the others lie, and only of an unusual one how far it is off', () => {
  // Nine weeks up to a Sunday, each with the same steps every day.
  const week = (...weeks: number[]) => {
    const steps = weeks.flatMap((value, w) => Array.from({ length: 7 }, (_, i) => ({ date: addDays('2026-05-04', w * 7 + i), value })))
    return findInsights({ steps, screen: [], lastDay: steps.at(-1)!.date, areas: [], areaOfDay: new Map(), marked: new Set() }).find(i => i.id === 'week')!
  }
  expect(week(4000, 9000, 7500, 7600, 7500, 7600, 7500, 7600, 5500)).toMatchObject({ verdict: 'unclear', title: 'A week like many others', detail: '5,500 steps a day in the last 7 days. The 8 weeks before had between 4,000 and 9,000.' })
  expect(week(4000, 9000, 7500, 7500, 7500, 7500, 7500, 7500, 3000)).toMatchObject({ verdict: 'clear', title: 'Your least active week of the last 9', detail: '3,000 steps a day in the last 7 days, 60% below your usual 7,500.' })
  // A week as high as the highest one before is not the highest.
  expect(week(4000, 9000, 7500, 7500, 7500, 7500, 7500, 7500, 9000).verdict).toBe('unclear')
  // A difference that rounds to nothing still has a direction.
  expect(week(7490, 7500, 7500, 7500, 7500, 7500, 7500, 7510, 7520)).toMatchObject({ title: 'Your most active week of the last 9', detail: '7,520 steps a day in the last 7 days, less than 1% above your usual 7,500.' })
  expect(week(7490, 7500, 7500, 7500, 7500, 7500, 7500, 7510, 7480)).toMatchObject({ title: 'Your least active week of the last 9', detail: '7,480 steps a day in the last 7 days, less than 1% below your usual 7,500.' })
})

it('leaves marked days out of the comparisons, and says how many', () => {
  // 2026-05-04 is a Monday, so 200 days hold 56 weekend days.
  const steps = Array.from({ length: 200 }, (_, i) => ({ date: addDays('2026-05-04', i), value: 5000 + (i * 37) % 900 + (i % 7 >= 5 ? 2500 : 0) }))
  const wednesdays = new Set(steps.filter((_, i) => i % 7 === 2).slice(-3).map(d => d.date))
  const weekend = (marked: Set<string>) => findInsights({ steps, screen: [], lastDay: steps.at(-1)!.date, areas: [], areaOfDay: new Map(), marked }).find(i => i.id === 'weekend')!
  expect(weekend(new Set()).detail).toMatch(/56 weekend days and 144 weekdays\.$/)
  expect(weekend(wednesdays).detail).toMatch(/56 weekend days and 141 weekdays\. 3 marked days are left out\.$/)
})
