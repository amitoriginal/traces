import type { FeatureCollection } from 'geojson'
import { readFileSync } from 'node:fs'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import { describe, expect, it } from 'vitest'
import type { NameNear } from '../src/data/cityNames'
import { daysFrom } from '../src/data/dates'
import type { Dataset, DayKey } from '../src/data/types'
import { fitMap, landCells } from '../src/map/landGrid'
import { forFlatMap } from '../src/map/world'
import { cardsOf, sayCard, type RecapCard } from '../src/stats/cards'
import type { Calendar } from '../src/stats/daily'
import { tellPeriod } from '../src/stats/year'
import { FACES, SHOE, STICKERS, YEAR_COLUMNS, yearCells } from '../src/ui/cardArt'
import { sceneOf } from '../src/ui/drawCard'
import { at, GRAZ, HOME, modelOf, MORNING_NOON_NIGHT, photos, run, SALZBURG, saves, shot } from './madeUp'

const VIENNA_HOME = '48.20824 | 16.37381 | Vienna'
/** Two trips from Vienna in January and February 2026: three days in Graz, and one in Salzburg. */
const where = (day: string) => (day >= '2026-01-20' && day <= '2026-01-22' ? GRAZ : day === '2026-02-05' ? SALZBURG : VIENNA_HOME)
const points = saves(...run('2026-01-01', 45, day => at(day, MORNING_NOON_NIGHT, where(day))).flat())
const atHome = saves(...run('2026-01-01', 45, day => at(day, MORNING_NOON_NIGHT, VIENNA_HOME)).flat())
/** The same number of steps every day, but for one day with more. */
const walked = (steps: number, most: DayKey = '2026-01-21') => run('2026-01-01', 45, day => {
  const count = day === most ? steps + 5000 : steps
  return { date: day, steps: count, distanceKm: count * 0.0008, floors: 40 }
})
const cards = (range: Calendar, part: Partial<Dataset> = {}, today = '2027-02-14', nameNear?: NameNear) => {
  const model = modelOf({ points, ...part }, nameNear)
  const diary = model.diary()
  return cardsOf(model, diary, range, tellPeriod(model, range, diary, today), today)
}
const card = <Kind extends RecapCard['kind']>(all: RecapCard[], kind: Kind) => all.find(c => c.kind === kind) as (RecapCard & { kind: Kind }) | undefined
const kinds = (all: RecapCard[]) => all.map(c => c.kind)

describe('the cards of a year', () => {
  it('has one square for each day, gold for those away', () => {
    const { days, big, small, tag } = card(cards('2026', { days: walked(8000) }), 'year')!
    expect(days).toHaveLength(365)
    expect(daysFrom('2026-01-01', '2026-12-31').filter((_, i) => days[i] === 'away')).toEqual(['2026-01-20', '2026-01-21', '2026-01-22', '2026-02-05'])
    expect(days.at(-1)).toBe('unknown')
    expect([tag, big]).toEqual(['My year', '365 days.'])
    expect(small).toMatch(/\b4\b/)
  })

  it('has more light in the days with more steps', () => {
    const { days } = card(cards('2026', { points: atHome, days: run('2026-01-01', 45, (day, i) => ({ date: day, steps: 1000 * (1 + (i % 3)) })) }), 'year')!
    expect(days.slice(0, 6)).toEqual(['few', 'some', 'many', 'few', 'some', 'many'])
  })

  it('knows that a year isn’t over', () => {
    const { days, big, tag } = card(cards('2026', {}, '2026-02-14'), 'year')!
    expect([tag, big]).toEqual(['My year so far', '45 days so far.'])
    expect(days.filter(d => d === 'coming')).toHaveLength(320)
    // On its last day, a year counts as over.
    expect(card(cards('2026', {}, '2026-12-31'), 'year')!.big).toBe('365 days.')
  })

  it('has the towns of its trips on the map', () => {
    const { places, big, small } = card(cards('2026'), 'trips')!
    expect(places).toEqual([{ name: 'Graz', lat: 47.1, lon: 15.4, days: 3 }, { name: 'Salzburg', lat: 47.8, lon: 13.1, days: 1 }])
    expect(big).toBe('2 escapes.')
    expect(small).toMatch(/^4 days /)
    expect(card(cards('2026', { points: atHome }), 'trips')).toBeUndefined()
  })

  it('doesn’t call someone back who is still away', () => {
    const out = saves(...run('2026-01-01', 22, day => at(day, MORNING_NOON_NIGHT, where(day))).flat())
    expect(card(cards('2026', { points: out }, '2026-01-22'), 'trips')!.small).toBe('3 days on the run, and not caught yet.')
    expect(card(cards('2026', { points: out }, '2026-01-23'), 'trips')!.small).toContain('not caught')
    expect(card(cards('2026', { points: out }, '2026-01-24'), 'trips')!.small).not.toContain('not caught')
    // Home since last night, or since this morning.
    for (const back of ['2026-01-22T23:00:00Z', '2026-01-23T08:00:00Z']) {
      expect(card(cards('2026', { points: [...out, ...saves(`${back} | ${VIENNA_HOME}`)] }, '2026-01-23'), 'trips')!.small, back).not.toMatch(/caught|captured/)
    }
  })

  it('says that a trip is over only when it is', () => {
    const over = (year: number, last: DayKey) => card(cards(`${year}`, {
      points: saves(...run(`${year}-10-01`, 100, day => at(day, MORNING_NOON_NIGHT, day >= `${year}-12-29` && day <= last ? GRAZ : VIENNA_HOME)).flat()),
    }, `${year + 1}-06-01`), 'trips')!.small
    const years = [2023, 2024, 2025]
    expect(years.map(year => over(year, `${year}-12-30`)).join(' ')).toContain('Then recaptured.')
    expect(years.map(year => over(year, `${year}-12-31`)).join(' ')).not.toContain('recaptured')
    expect(years.map(year => over(year, `${year + 1}-01-02`)).join(' ')).not.toContain('recaptured')
  })

  it('speaks of the rest of the days only when there are any', () => {
    const early = saves(...run('2025-11-01', 64, day => at(day, MORNING_NOON_NIGHT, day >= '2025-12-31' ? GRAZ : VIENNA_HOME)).flat())
    expect(card(cards('2026', { points: early }, '2026-01-03'), 'year')).toMatchObject({ big: '3 days so far.', small: '3 in gold. No refunds, no regrets.' })
    expect(card(cards('2026'), 'year')!.small).toContain('The rest')
  })

  it('counts marathons and mountains, as far as there are any', () => {
    const all = cards('2026', { days: walked(8000) })
    expect(card(all, 'walk')).toMatchObject({ km: '292 kilometers', big: '6 marathons.' })
    // 45 days of 40 floors are 5,400 meters.
    expect(card(all, 'climb')).toMatchObject({ big: '1.1 × Mont Blanc.', small: expect.stringMatching(/^1,800 floors\. /) })
    const few = cards('2026', { days: [{ date: '2026-01-05', steps: 9000, distanceKm: 6, floors: 12 }] })
    expect(card(few, 'walk')!.big).toBe('A marathon in the making.')
    expect(card(few, 'climb')).toBeUndefined()
    expect(kinds(cards('2026', { days: [{ date: '2026-01-05', steps: 900 }] }))).not.toContain('walk')
    const short = { days: [{ date: '2026-01-05', steps: 1, distanceKm: 1.2 }] }
    expect(cards('2026', short)).toMatchObject([{}, {}, { kind: 'walk', km: '1 kilometer' }, { kind: 'best', big: '1 step.' }])
    expect(card(cards('2026-01', { days: [{ date: '2026-01-05', steps: 40, distanceKm: 0.03 }] }), 'month')!.big).toBe('40 steps.')
  })

  it('has the day with the most steps, and says where only when it was away', () => {
    expect(card(cards('2026', { days: walked(8000) }), 'best')).toMatchObject({ month: 'January', date: '21', where: 'Wednesday in Graz', big: '13,000 steps.' })
    const home = card(cards('2026', { days: walked(8000, '2026-01-10'), points: [...points, ...photos(...shot('2026-01-10', 12))] }), 'best')!
    expect(home).toMatchObject({ date: '10', where: 'Saturday' })
    expect(home.small).toContain('12 photos')
    // Without the files of any photo, nobody knows whether there were some.
    expect(card(cards('2026', { days: walked(8000) }), 'best')!.small).toBe('My legs still talk about it.')
    expect(card(cards('2026', { days: walked(8000), points: [...points, ...photos(...shot('2026-01-10', 12))] }), 'best')!.small).toMatch(/^No photos|^My legs/)
  })

  it('finds the animal in someone', () => {
    const animal = (steps: number, part: Partial<Dataset> = {}) => card(cards('2026', { days: walked(steps), ...part }), 'animal')?.animal
    expect(animal(9000)).toBe('goat')
    expect(animal(4000)).toBe('bird')
    expect(animal(9000, { points: atHome })).toBe('dog')
    expect(animal(4000, { points: atHome })).toBe('cat')
    // A few days don't say what someone is like.
    expect(animal(9000, { days: walked(9000).slice(0, 20) })).toBeUndefined()
    expect(card(cards('2026', { days: walked(9000) }, '2026-02-14'), 'animal')!.tag).toBe('In 2026, I am a')
  })

  it('has no card without anything to say', () => {
    expect(kinds(cards('2026', { points: atHome }))).toEqual(['year'])
    expect(kinds(cards('2026', { days: walked(8000) }))).toEqual(['year', 'trips', 'walk', 'climb', 'best', 'animal'])
  })
})

describe('the cards of a month', () => {
  it('is a page of a calendar with stickers', () => {
    const all = cards('2026-01', { days: walked(8000), points: [...points, ...photos(...shot('2026-01-10', 12))] })
    expect(kinds(all)).toEqual(['month', 'trips'])
    const { title, tag, startsOn, days, marks, big } = card(all, 'month')!
    expect([title, tag, startsOn, days.length]).toEqual(['January', '2026', 3, 31])
    expect(days.flatMap((d, i) => d.stickers.map(s => `${s} ${i + 1}`))).toEqual(['camera 10', 'tent 20', 'shoe 21'])
    expect(marks.map(m => m.says)).toEqual(['Graz', expect.stringMatching(/^13,000 steps on /), expect.stringMatching(/^12 photos on /)])
    expect(big).toMatch(/ on foot\.$/)
    expect(card(all, 'trips')).toMatchObject({ tag: 'January 2026', big: '1 escape.' })
  })

  it('has only what belongs to its month', () => {
    expect(card(cards('2026-02'), 'trips')!.places.map(p => p.name)).toEqual(['Salzburg'])
    expect(card(cards('2026-02'), 'month')!.days.filter(d => d.look === 'away')).toHaveLength(1)
    // A trip from the month before begins on the first day here.
    const long = saves(...run('2026-01-01', 45, day => at(day, MORNING_NOON_NIGHT, day >= '2026-01-29' && day <= '2026-02-02' ? GRAZ : VIENNA_HOME)).flat())
    const february = cards('2026-02', { points: long })
    expect(card(february, 'month')!.days.map(d => d.stickers.join()).slice(0, 3)).toEqual(['tent', '', ''])
    expect(card(february, 'trips')).toMatchObject({ places: [{ name: 'Graz', days: 2 }], small: expect.stringMatching(/^2 days /) })
  })

  it('has a large line, whatever is known', () => {
    const big = (part: Partial<Dataset>) => card(cards('2026-01', part), 'month')!.big
    expect(big({ days: [{ date: '2026-01-05', steps: 9000 }] })).toBe('9,000 steps.')
    expect(big({ points: [...points, ...photos(...shot('2026-01-10', 12))] })).toBe('12 photos.')
    expect(big({})).toBe('3 days away.')
  })
})

describe('what others must not see', () => {
  const part: Partial<Dataset> = {
    days: walked(8000, '2026-01-10'),
    spotNames: [HOME, { id: 'g', lat: 47.0707, lon: 15.4395, name: 'Aunt Resi', kind: 'family' }],
    dayNotes: [{ day: '2026-01-21', note: 'A secret note', mood: 'great' }, { day: '2026-01-10', note: 'Another secret', mood: 'low' }],
  }
  it('says nothing about home, single places, notes and moods', () => {
    for (const range of ['2026', '2026-01', '2026-02'] as const) {
      const shown = cards(range, part)
      const all = JSON.stringify(shown) + shown.map(sayCard).join(' ')
      for (const secret of ['Vienna', 'Home', 'Resi', 'Family', 'secret', 'great', 'Great', '48.2', '16.3', '16.4', '47.07', '15.43']) expect(all).not.toContain(secret)
      expect(all).toContain(range === '2026-02' ? 'Salzburg' : 'Graz')
    }
  })

  it('doesn’t name the own city for a trip that has only days at home', () => {
    const own = { tripDays: [{ day: '2026-02-10', part: 'first' as const }, { day: '2026-02-11', part: 'later' as const }], points: atHome }
    const named = { ...own, tripDays: [{ ...own.tripDays[0]!, name: 'Days off' }, own.tripDays[1]!] }
    const trip = (data: Partial<Dataset>) => card(cards('2026-02', data), 'month')!.marks[0]!.says
    expect(trip(own)).toBe('A trip')
    // The name that someone gave to it is meant to be seen.
    expect(trip(named)).toBe('Days off')
    // Also where home is marked as such.
    expect(trip({ ...own, spotNames: [HOME] })).toBe('A trip')
  })

  /** Someone in Vienna with a day in the country, and all that their cards say. `there` has no city, as a photo. */
  const dayOut = (there: string, nameNear?: NameNear, more: Partial<Dataset> = {}) => {
    const outing = { points: [...saves(...run('2026-01-01', 45, day => (day === '2026-01-20' ? [] : at(day, MORNING_NOON_NIGHT, VIENNA_HOME))).flat()), ...saves(...at('2026-01-20', MORNING_NOON_NIGHT, there))], days: walked(8000, '2026-01-20'), ...more }
    const all = (['2026', '2026-01'] as const).flatMap(range => cards(range, outing, undefined, nameNear))
    return { all, text: JSON.stringify(all) + all.map(sayCard).join(' '), places: all.flatMap(c => (c.kind === 'trips' ? c.places : [])), trip: card(all, 'month')!.marks[0]!.says, best: card(all, 'best')!.where }
  }
  const nearTo = (text: string, city: string, lat: number, lon: number): NameNear => () => ({ text, city, cityAt: { lat, lon } })

  it('doesn’t name the own city, or a town next to it, for a place in the country', () => {
    // The list of cities writes the same one in another way, or takes a suburb.
    for (const near of [nearTo('40 km from Vienna', 'Vienna', 48.2, 16.4), nearTo('40 km from Wien', 'Wien', 48.2, 16.4), nearTo('near Mödling', 'Mödling', 48.08, 16.28)]) {
      const { text, places, trip, best } = dayOut('47.8500 | 16.3000', near)
      expect(text).not.toMatch(/Vienna|Wien|Mödling/)
      expect([places.length, places[0]!.name, trip, best]).toEqual([2, undefined, 'A trip', 'Tuesday'])
    }
  })

  it('doesn’t name the other end of the own city either', () => {
    const { text, places } = dayOut('48.5500 | 16.5000 | Vienna')
    expect(places).toHaveLength(2)
    expect(text).not.toContain('Vienna')
  })

  it('names a place in the country by another city, in words that fit', () => {
    const { places, trip, best } = dayOut('47.2000 | 15.6000', nearTo('near Graz', 'Graz', 47.07, 15.44))
    expect([places[0]!.name, trip, best]).toEqual(['Near Graz', 'Near Graz', 'Tuesday, near Graz'])
    // Far from every city there is only a position, and that is no name.
    const lost = dayOut('30.4000 | -20.3000')
    expect([lost.places[0]!.name, lost.trip, lost.best]).toEqual([undefined, 'A trip', 'Tuesday'])
    expect(lost.text).not.toContain('°')
  })

  it('calls no visit to another home or job an escape', () => {
    for (const kind of ['home', 'work'] as const) {
      const spotNames = [HOME, { id: 'g', lat: 47.0707, lon: 15.4395, name: 'Annenstrasse', kind }]
      const { all, text, places } = dayOut(GRAZ, undefined, { spotNames })
      expect(text).not.toMatch(/Graz|Annenstrasse/)
      expect(places).toEqual([])
      expect(card(all, 'year')).toMatchObject({ small: 'No refunds, no exchanges.', days: expect.not.arrayContaining(['away']) })
      // On a trip to somewhere else as well, only the other place is named.
      const both = cards('2026', { spotNames, points: saves(...run('2026-01-01', 45, day => at(day, MORNING_NOON_NIGHT, day === '2026-01-20' ? GRAZ : day === '2026-01-21' ? SALZBURG : VIENNA_HOME)).flat()) })
      expect(card(both, 'trips')).toMatchObject({ big: '1 escape.', small: expect.stringMatching(/^2 days /), places: [{ name: 'Salzburg', days: 1 }] })
      // With a name of its own, it is a trip that someone wants to show.
      const named = dayOut(GRAZ, undefined, { spotNames, tripDays: [{ day: '2026-01-20', name: 'Fair' }] })
      expect([named.trip, card(named.all, 'year')!.days.filter(d => d === 'away').length]).toEqual(['Fair', 1])
      expect(named.text).not.toContain('Graz')
    }
  })
})

describe('the squares of a year', () => {
  it('are exactly as many as it has days, and none lies on another', () => {
    for (let year = 1990; year <= 2070; year++) {
      const count = daysFrom(`${year}-01-01`, `${year}-12-31`).length
      const cells = yearCells(`${year}`, count)
      expect([year, cells.length, new Set(cells.map(c => `${c.x} ${c.y}`)).size]).toEqual([year, count, count])
      expect(cells.every(c => c.x >= 0 && c.x < YEAR_COLUMNS)).toBe(true)
    }
  })
})

describe('the drawing', () => {
  /** Letters of about the width they have on the screen. */
  const measure = (text: string, size: number) => text.length * size * 0.55
  const scenes = (range: Calendar, part: Partial<Dataset> = {}) => cards(range, { days: walked(8000), ...part }).map(c => ({ kind: c.kind, small: c.small, scene: sceneOf(c, true, measure, { type: 'FeatureCollection', features: [] }) }))

  const expectRoom = (all: ReturnType<typeof scenes>) => {
    for (const { kind, scene } of all) {
      const boxes = scene.labels.map(({ text, x, y, size, align }) => {
        const wide = measure(text, size)
        const left = x - (align === 'center' ? wide / 2 : align === 'right' ? wide : 0)
        return { text, left, right: left + wide, top: y - size * 0.72, bottom: y }
      })
      for (const [i, a] of boxes.entries()) {
        expect(a.left, `${kind}: ${a.text}`).toBeGreaterThan(0)
        expect(a.right, `${kind}: ${a.text}`).toBeLessThan(1080)
        for (const b of boxes.slice(i + 1)) expect(a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom, `${kind}: ${a.text} and ${b.text}`).toBe(false)
      }
    }
  }

  it('has no text that leaves its card or lies on another', () => {
    const long = { areaNames: [{ id: 'a', lat: 47.0707, lon: 15.4395, name: 'San Sebastián de los Reyes and all around it' }] }
    expectRoom([...scenes('2026'), ...scenes('2026-01'), ...scenes('2026', long), ...scenes('2026-01', long)])
  })

  it('has room for places in the country', () => {
    expectRoom(cards('2026', { days: walked(8000), points: [...atHome.filter(p => p.day !== '2026-01-21'), ...saves(...at('2026-01-21', MORNING_NOON_NIGHT, '47.2000 | 15.6000'))] }, undefined, () => ({ text: '110 km from San Sebastián de los Reyes', city: 'San Sebastián de los Reyes', cityAt: { lat: 47, lon: 15 } }))
      .map(c => ({ kind: c.kind, small: c.small, scene: sceneOf(c, true, measure, { type: 'FeatureCollection', features: [] }) })))
  })

  it('has another joke for many years in a row, also for a single day away', () => {
    const years = Array.from({ length: 15 }, (_, i) => `${2012 + i}` as Calendar)
    const all = years.map(year => scenes(year, {
      points: saves(...run(`${year}-01-01`, 45, day => at(day, MORNING_NOON_NIGHT, day.endsWith('-02-05') ? SALZBURG : VIENNA_HOME)).flat()),
      days: run(`${year}-01-01`, 45, day => ({ date: day, steps: 4100 })),
    }))
    const said = (kind: RecapCard['kind']) => all.flatMap(cards => cards.filter(c => c.kind === kind).map(c => c.small))
    expect(new Set(said('year')).size).toBe(15)
    expect(new Set(said('animal')).size).toBe(11)
    expect(said('year').every(line => line.startsWith('1 '))).toBe(true)
    expect(said('animal').every(line => line.startsWith('4,100 steps a day. '))).toBe(true)
    // 2026 comes last.
    expect([said('year').at(-1), said('animal').at(-1)]).toEqual(['1 had a view. The rest had Wi-Fi.', '4,100 steps a day. Energy saving mode: on.'])
    expectRoom(all.flat())
  })

  it('keeps every word of a joke, and says when its days are made up', () => {
    for (const { small, scene } of scenes('2026')) {
      const texts = scene.labels.map(l => l.text)
      expect(texts.join(' ')).toContain(small)
      expect(texts.at(-1)).toBe('An example with made-up days')
    }
  })

  it('knows a color for every letter of its pictures', () => {
    for (const rows of [SHOE, ...Object.values(FACES), ...Object.values(STICKERS)]) expect(new Set(rows.map(r => r.length)).size).toBe(1)
    const count = (rows: string[]) => rows.join('').replaceAll('.', '').length
    const animal = scenes('2026').find(s => s.kind === 'animal')!.scene
    expect(animal.shapes).toHaveLength(Object.values(FACES).reduce((sum, face) => sum + count(face), 0))
    const all = scenes('2026-01', { points: [...points, ...photos(...shot('2026-01-10', 12))] })[0]!.scene
    expect(all.shapes).toHaveLength(31 + 2 * Object.values(STICKERS).reduce((sum, sticker) => sum + count(sticker), 0))
  })
})

describe('the map in squares', () => {
  const size = { width: 27, height: 30, edge: 4.5 }
  const topology = JSON.parse(readFileSync('node_modules/world-atlas/countries-50m.json', 'utf8')) as Topology<{ countries: GeometryCollection }>
  const world = forFlatMap(feature(topology, topology.objects.countries) as FeatureCollection)
  const inside = (places: { lat: number; lon: number }[]) => {
    const fit = fitMap(places, size)
    const spots = places.map(p => fit.place(p.lat, p.lon))
    for (const { x, y } of spots) {
      expect(x).toBeGreaterThan(4.49)
      expect(x).toBeLessThan(22.51)
      expect(y).toBeGreaterThan(4.49)
      expect(y).toBeLessThan(25.51)
    }
    return { ...fit, spots, wide: fit.at(27, 0).lon - fit.at(0, 0).lon }
  }

  it('shows every place, with north above and east on the right', () => {
    const { spots: [oslo, rome] } = inside([{ lat: 59.9, lon: 10.7 }, { lat: 41.9, lon: 12.5 }])
    expect(oslo!.y).toBeLessThan(rome!.y)
    expect(oslo!.x).toBeLessThan(rome!.x)
  })

  it('stays far enough away from a single place, and puts it in the middle', () => {
    const { spots: [only], wide, at: back } = inside([{ lat: 47.1, lon: 15.4 }])
    expect(only!.x).toBeCloseTo(13.5)
    expect(only!.y).toBeCloseTo(15)
    expect(wide).toBeCloseTo(36)
    const { lat, lon } = back(13.5, 15)
    expect(lat).toBeCloseTo(47.1)
    expect(lon).toBeCloseTo(15.4)
  })

  it('goes the short way across the Pacific, and finds the land on both sides', () => {
    const { spots: [tokyo, , francisco], wide, at: back } = inside([{ lat: 35.7, lon: 139.7 }, { lat: -36.9, lon: 174.8 }, { lat: 37.8, lon: -122.4 }])
    expect(tokyo!.x).toBeLessThan(francisco!.x)
    expect(wide).toBeLessThan(200)
    const land = landCells(world, back, 27, 30).map(({ x, y }) => back(x + 0.5, y + 0.5))
    expect(land.some(l => l.lon > 180 && l.lat > 20)).toBe(true)
    expect(land.some(l => l.lon < 150 && l.lat > 40)).toBe(true)
  })

  it('tells land from sea', () => {
    const { at: back } = fitMap([{ lat: 47.1, lon: 15.4 }], size)
    const land = landCells(world, back, 27, 30).map(({ x, y }) => back(x + 0.5, y + 0.5))
    const near = (lat: number, lon: number) => land.some(l => Math.abs(l.lat - lat) < 0.7 && Math.abs(l.lon - lon) < 0.7)
    expect(near(47.1, 15.4)).toBe(true)
    // Between Sardinia and Rome, and in the middle of the Adriatic Sea.
    expect(near(40, 11.5)).toBe(false)
    expect(near(43, 15)).toBe(false)
  })
})
