import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { catchUp } from '../src/data/catchUp'
import { formatClock } from '../src/data/dates'
import { makePoint } from '../src/data/parse'
import type { AddedPlace, Dataset, DayKey } from '../src/data/types'
import { placesToChoose, savedAround, wrongTimes } from '../src/stats/added'
import { journeysBetween, stretchesOf } from '../src/stats/cities'
import { daysAt } from '../src/stats/diary'
import { tellDay } from '../src/stats/day'
import { mapBubbles } from '../src/stats/mapData'
import { placeAtPin } from '../src/stats/spots'
import { at, GRAZ, HOME, modelOf, MORNING_NOON_NIGHT, OFFICE, photos, plain, run, saves, shot, track, VIENNA, WORK } from './madeUp'

// Places that no file knows, which the person added to a day by hand.

const DAY = '2026-12-10'
const CAFE = { lat: 48.215, lon: 16.36 }
const add = (from: string, to?: string, where: { lat: number; lon: number } = CAFE, day: DayKey = DAY): AddedPlace => ({ id: `${day} ${from}`, day, lat: where.lat, lon: where.lon, from, ...(to ? { to } : {}) })
const story = (part: Partial<Dataset>, day = DAY) => {
  const model = modelOf({ spotNames: [HOME, WORK, { id: 'c', ...CAFE, name: 'Café' }], ...part })
  return tellDay(model.data, day, model.spots, model.spotOf)
}
const lines = (part: Partial<Dataset>, day = DAY) => story(part, day).entries.map(e => plain([formatClock(e.minute), e.until && formatClock(e.until), e.title, e.detail].filter(Boolean).join(' | ')))
const usual = run('2026-12-01', 14, day => at(day, MORNING_NOON_NIGHT, VIENNA)).flat()

beforeEach(() => { vi.useFakeTimers({ now: new Date('2026-12-17T12:00:00Z'), toFake: ['Date'] }) })
afterEach(() => { vi.useRealTimers() })

describe('a place that was added by hand', () => {
  it('stands in its day in the right order, with its times', () => {
    expect(lines({ points: saves(...at(DAY, ['09', '11', '17'], VIENNA)), addedPlaces: [add('13:00', '14:30')] }))
      .toEqual(['9:00 AM | 11:00 AM | Home', '1:00 PM | 2:30 PM | Café', '5:00 PM | Home'])
    const { route, stops } = story({ points: saves(...at(DAY, ['09', '17'], VIENNA)), addedPlaces: [add('13:00', '14:30')] })
    expect(route.map(p => p.minute / 60)).toEqual([9, 13, 14.5, 17])
    expect(stops.map(s => s.added?.id)).toEqual([undefined, `${DAY} 13:00`, undefined])
  })

  it('is one stay with what was saved there meanwhile, and its times stay as they were given', () => {
    const cafe = `${CAFE.lat} | ${CAFE.lon} | Vienna`
    expect(lines({ points: saves(...at(DAY, ['13', '13:40'], cafe)), addedPlaces: [add('13:00', '14:30')] })).toEqual(['1:00 PM | 2:30 PM | Café'])
    // What was saved there later is another visit. When nobody said when it ended, it is the same one.
    expect(lines({ points: saves(...at(DAY, ['16'], cafe)), addedPlaces: [add('13:00', '14:30')] })).toEqual(['1:00 PM | 2:30 PM | Café', '4:00 PM | Café'])
    expect(lines({ points: saves(...at(DAY, ['16'], cafe)), addedPlaces: [add('13:00')] })).toEqual(['1:00 PM | 4:00 PM | Café'])
    // Something saved elsewhere in between doesn't cut it in two.
    expect(lines({ points: saves(...at(DAY, ['14'], VIENNA)), addedPlaces: [add('13:00', '14:30')] })).toEqual(['1:00 PM | 2:30 PM | Café', '2:00 PM | Home'])
  })

  it('never joins the stay before it, so each keeps its own row', () => {
    expect(lines({ points: saves(...at(DAY, ['09', '11'], VIENNA)), addedPlaces: [add('15:00', '16:00', HOME), add('15:00', '15:30', HOME)] })).toHaveLength(3)
  })

  it('is enough for a day of its own, also years ago, and counts like a saved one', () => {
    const model = modelOf({ points: saves('2019-05-01T10:00:00Z | ' + VIENNA, ...usual), addedPlaces: [add('13:00', '15:00', { lat: 47.0707, lon: 15.4395 }, '2020-08-08'), add('13:00')] })
    expect(model.daysWithData).toContain('2020-08-08')
    expect(model.areas).toHaveLength(2)
    const graz = model.areaOfDay.get('2020-08-08')!
    expect([...daysAt(model, { kind: 'area', id: graz })]).toEqual(['2020-08-08'])
    expect(model.trips.map(t => [t.from, t.to])).toEqual([['2020-08-08', '2020-08-08']])
    expect(model.diary().some(d => d.day === '2020-08-08')).toBe(true)
    expect(mapBubbles(model, 'time', true)).toHaveLength(3)
  })

  it('has the clock of the place where it was, as the closest save there', () => {
    const [ny, summer] = [{ lat: 40.71, lon: -74 }, '40.71 | -74.00 | New York']
    const points = saves(`2026-07-01T10:00:00-04:00 | ${summer}`, `2026-11-20T10:00:00-05:00 | ${summer}`, `${DAY}T08:00:00+01:00 | ${VIENNA}`)
    const zone = (place: AddedPlace) => modelOf({ points: [...points, ...track(`${DAY}T09:00:00Z | ${VIENNA}`)], addedPlaces: [place] }).data.points.filter(p => p.added).map(p => p.time.slice(19))
    expect(zone(add('19:00', '20:15'))).toEqual(['+01:00', '+01:00'])
    // Someone flew on that day, and the clock there is six hours behind. In summer it is another one.
    expect(zone(add('14:00', undefined, ny))).toEqual(['-05:00'])
    expect(zone(add('14:00', undefined, ny, '2026-07-04'))).toEqual(['-04:00'])
    // Nothing was ever saved there, so what was saved that day has to do, or else the phone's own zone.
    expect(zone(add('19:00', undefined, { lat: 47.0707, lon: 15.4395 }))).toEqual(['+01:00'])
    expect(zone(add('19:00', undefined, { lat: 47.0707, lon: 15.4395 }, '2026-12-08'))[0]).toMatch(/^[+-]\d\d:\d\d$/)
  })

  it('makes a flight as long as it was', () => {
    const points = saves('2026-11-20T10:00:00-05:00 | 40.71 | -74.00 | New York', `${DAY}T10:00:00+01:00 | ${VIENNA}`)
    const { saves: all, areas } = modelOf({ points, addedPlaces: [add('14:00', undefined, { lat: 40.71, lon: -74 })] })
    const [vienna, york] = ['Vienna', 'New York'].map(name => areas.find(a => a.name === name)!.id)
    expect(journeysBetween(all, vienna!, york!).map(j => j.minutes)).toEqual([600])
  })

  it('says nothing about how far the files go, and doesn\'t hide that Save places has stopped', () => {
    const points = saves(...usual)
    const before = modelOf({ points })
    const after = modelOf({ points, addedPlaces: [add('10:00', undefined, CAFE, '2026-12-17')] })
    expect([after.lastDay, after.lastLoaded]).toEqual([before.lastDay, before.lastLoaded])
    expect(after.lastPlaceDay).toBe('2026-12-17')
    expect(catchUp(after.data, '2026-12-17', { loadedAt: '2026-12-17T10:00:00Z', files: [] }).places).toBe('2026-12-14')
    // Without any saves from files, it is still a day to open.
    expect(modelOf({ addedPlaces: [add('10:00')], days: [{ date: '2026-12-15', steps: 4000 }] }).daysWithData).toEqual([DAY, '2026-12-15'])
  })

  it('leaves the photos of its day as they were, and lets those at the same place count', () => {
    const areaDays = (part: Partial<Dataset>) => modelOf(part).areas.map(a => a.days)
    const far = photos(...shot(DAY, 2, GRAZ))
    // Without a save that day, photos say where someone was, with or without the place that was added.
    expect(areaDays({ points: [...saves(...usual.filter(l => !l.startsWith(DAY))), ...far], addedPlaces: [add('13:00')] })).toEqual([14, 1])
    // With one, a photo from elsewhere can be someone else's, unless they say that they were there.
    expect(areaDays({ points: [...saves(...usual), ...far] })).toEqual([14, 0])
    expect(areaDays({ points: [...saves(...usual), ...far], addedPlaces: [add('18:00', undefined, { lat: 47.0707, lon: 15.4395 })] })).toEqual([14, 1])
  })

  it('never moves what the files know', () => {
    // The second save of the office is closer to the pin than to the first one, so a place at the pin could take it away.
    const office = saves(...at('2026-12-12', ['10'], OFFICE), ...at('2026-12-13', ['10'], '48.2287 | 16.4100 | Vienna'))
    const pin = add('09:00', undefined, { lat: 48.228, lon: 16.41 }, '2026-12-01')
    const of = (part: Partial<Dataset>) => { const { spotOf } = modelOf(part); return office.map(p => spotOf.get(p.key)) }
    expect(of({ points: office, addedPlaces: [pin] })).toEqual(of({ points: office }))
  })
})

describe('the hours at a place that was added by hand', () => {
  const office = { lat: 48.23, lon: 16.41 }
  /** Hours at each place on one day, as Cities and the kinds of places count them. */
  const hours = (hoursAtHome: string[], ...addedPlaces: AddedPlace[]) => {
    const model = modelOf({ spotNames: [HOME, WORK, { id: 'c', ...CAFE, name: 'Café' }], points: saves(...at(DAY, hoursAtHome, VIENNA)), days: [{ date: DAY, steps: 4000 }], addedPlaces })
    const spent: Record<string, number> = {}
    for (const s of stretchesOf(model.saves, 'spot')) if (s.place && s.to > s.from) spent[model.spots.get(s.place)!.name] = (spent[model.spots.get(s.place)!.name] ?? 0) + (s.to - s.from) / 60
    return spent
  }

  it('are the ones between the times that were given, also in the minute of a save elsewhere', () => {
    expect(hours(['09', '17'], add('13:00', '17:00'))).toEqual({ Café: 4 })
    expect(hours(['09', '13', '21'], add('13:00', '17:00'))).toEqual({ Home: 4, Café: 4 })
    expect(hours(['17', '21'], add('13:00', '17:00'))).toEqual({ Café: 4, Home: 4 })
    // Not only up to the gap that nothing is claimed about, because they said so.
    expect(hours([], add('00:10', '23:40'))).toEqual({ Café: 23.5 })
  })

  it('don\'t depend on the order in which places were added', () => {
    const both = [add('13:00', '14:00'), add('14:00', '15:00', office)]
    expect(hours([], ...both)).toEqual({ Café: 1, Office: 1 })
    expect(hours([], ...both.reverse())).toEqual({ Café: 1, Office: 1 })
    const route = (addedPlaces: AddedPlace[]) => story({ addedPlaces, points: saves(...at(DAY, ['09'], VIENNA)) }).route.map(p => p.lat)
    expect(route(both)).toEqual([48.2, CAFE.lat, CAFE.lat, office.lat, office.lat].map((lat, i) => (i ? lat : expect.any(Number))))
    expect(route(both.toReversed())).toEqual(route(both))
  })

  it('end when they left, and begin again with the next time there', () => {
    expect(hours([], add('09:00', '10:00'), add('15:00', '16:00'))).toEqual({ Café: 2 })
    expect(hours([], add('09:00', '10:00'), add('10:00', '11:00'))).toEqual({ Café: 2 })
    const cafe = saves(...at(DAY, ['18', '19'], `${CAFE.lat} | ${CAFE.lon} | Vienna`))
    const model = modelOf({ points: cafe, addedPlaces: [add('13:00', '14:00')] })
    expect(stretchesOf(model.saves, 'spot').filter(s => s.place).map(s => s.to - s.from)).toEqual([60, 60])
    // They left the café, and not the city.
    expect(stretchesOf(model.saves, 'area').map(s => s.to - s.from)).toEqual([360])
  })

  it('go on when something else was saved meanwhile, and are shared when two of them overlap', () => {
    expect(hours(['09', '15', '19'], add('13:00', '17:00'))).toEqual({ Café: 4 })
    expect(hours([], add('09:00', '18:00', office), add('13:00', '14:00'))).toEqual({ Office: 8, Café: 1 })
    expect(hours([], add('09:00', '18:00', office), add('09:00', '10:00'))).toEqual({ Office: 8, Café: 1 })
    expect(hours([], add('09:00', '14:00', office), add('13:00', '15:00'))).toEqual({ Office: 4, Café: 2 })
    expect(hours([], add('09:00', '14:00', office), add('13:00', '15:00', office))).toEqual({ Office: 6 })
    // Without a time to leave, nobody knows how long it was.
    expect(hours([], add('09:00', '18:00', office), add('13:00'))).toEqual({ Office: 9 })
  })

  it('are told the same way on the day itself', () => {
    const cafe = '1:00 PM | 5:00 PM | Café'
    expect(lines({ points: saves(...at(DAY, ['09', '17'], VIENNA)), addedPlaces: [add('13:00', '17:00')] })).toEqual(['9:00 AM | Home', cafe, '5:00 PM | Home'])
    expect(lines({ points: saves(...at(DAY, ['09', '13', '21'], VIENNA)), addedPlaces: [add('13:00', '17:00')] })).toEqual(['9:00 AM | 1:00 PM | Home', cafe, '9:00 PM | Home'])
    // They were at the café until five, so what was saved at home before and after that is no single stay.
    expect(lines({ points: saves(...at(DAY, ['15', '19'], VIENNA)), addedPlaces: [add('13:00', '17:00')] })).toEqual([cafe, '3:00 PM | Home', '7:00 PM | Home'])
    // What a save elsewhere knew about the weather doesn't belong to the café.
    const [home] = saves(`${at(DAY, ['15'], VIENNA)[0]} | battery 40`)
    expect(lines({ points: [home!], addedPlaces: [add('13:00', '17:00')] })).toEqual([cafe, '3:00 PM | Home | Battery 40%'])
  })

  it('bring only the screen time of those hours to the place', () => {
    const byHour = Array.from({ length: 24 }, (_, h) => (h >= 9 && h < 21 ? 600 : 0))
    const screen = [{ date: DAY, app: 'Maps', seconds: 7200, byHour }]
    const onScreen = (...addedPlaces: AddedPlace[]) => {
      const model = modelOf({ spotNames: [HOME, { id: 'c', ...CAFE, name: 'Café' }], points: saves(...at(DAY, ['09', '18'], VIENNA)), screen, addedPlaces })
      return Object.fromEntries(mapBubbles(model, 'screen', true).map(b => [b.name, b.value / 60]))
    }
    expect(onScreen(add('13:00', '14:00'))).toEqual({ Home: 70, Café: 10 })
    expect(onScreen(add('13:00', '14:20'))).toEqual({ Home: 70, Café: 20 })
    // Nobody said when they left, so it goes on until the next save, as for any other one.
    expect(onScreen(add('13:00'))).toEqual({ Home: 70, Café: 50 })
  })
})

describe('a pin on the map', () => {
  it('belongs to the nearest place within 200 meters, also to a part of one that a name joined', () => {
    const office2 = '48.2330 | 16.4100 | Vienna'
    const { spots } = modelOf({ points: saves(...at(DAY, ['09', '10'], OFFICE), ...at(DAY, ['12'], office2), ...at(DAY, ['17'], VIENNA)), spotNames: [HOME, WORK, { id: 'o2', lat: 48.233, lon: 16.41, name: 'Office' }] })
    expect(spots.size).toBe(2)
    expect(placeAtPin(spots.values(), { lat: 48.2315, lon: 16.41 })?.spot.name).toBe('Office')
    const part = placeAtPin(spots.values(), { lat: 48.2341, lon: 16.41 })!
    expect([part.spot.name, part.at.lat]).toEqual(['Office', 48.233])
    expect(placeAtPin(spots.values(), { lat: 48.24, lon: 16.41 })).toBeUndefined()
    // Kept at that position, it is that place and no third one.
    const model = modelOf({ points: saves(...at(DAY, ['09', '10'], OFFICE), ...at(DAY, ['12'], office2)), spotNames: [WORK, { id: 'o2', lat: 48.233, lon: 16.41, name: 'Office' }], addedPlaces: [add('15:00', undefined, part.at)] })
    expect(model.spots.size).toBe(1)
  })

  it('keeps its key apart from what was saved at the very same place and time', () => {
    const [point] = saves(`${DAY}T13:00:00+00:00 | 48.215 | 16.36 | Vienna`)
    const { data } = modelOf({ points: [point!, makePoint(`${DAY}T13:01:00+00:00`, DAY, 48.215, 16.36, 'log')], addedPlaces: [add('13:00'), { ...add('13:00'), id: 'other' }] })
    expect(new Set(data.points.map(p => p.key)).size).toBe(4)
  })
})

describe('choosing a place', () => {
  const linz = { id: 'linz', lat: 48.3069, lon: 14.2858, name: 'Home' }
  const lunch = '48.3069 | 14.2858 | Linz'
  const twoCities = (part: Partial<Dataset> = {}) => modelOf({
    points: saves(...at('2026-12-01', ['09'], lunch), ...at('2026-12-02', ['09'], lunch), ...at('2026-12-03', ['09'], lunch), ...at('2026-12-08', ['09', '17'], VIENNA), ...at('2026-12-09', ['10'], VIENNA), ...at('2026-12-09', ['14'], OFFICE)),
    spotNames: [HOME, WORK, linz],
    ...part,
  })
  const offered = (model: ReturnType<typeof modelOf>, day: DayKey) => placesToChoose(model, day).map(p => `${p.name}, ${p.city}`)

  it('offers the places around where someone was first, then the others, each time the ones with the most days before', () => {
    expect(offered(twoCities(), '2026-12-09')).toEqual(['Home, Vienna', 'Office, Vienna', 'Home, Linz'])
    expect(offered(twoCities(), '2026-12-02')).toEqual(['Home, Linz', 'Home, Vienna', 'Office, Vienna'])
    // Nothing was saved on these days, so the last save before them says where that was, or the very first one.
    expect(offered(twoCities(), '2026-12-05')[0]).toBe('Home, Linz')
    expect(offered(twoCities(), '2026-12-15')[0]).toBe('Home, Vienna')
    expect(offered(twoCities(), '2020-01-01')[0]).toBe('Home, Linz')
  })

  it('goes by the latest time of the day before, also when that one was added first', () => {
    const model = twoCities({ addedPlaces: [add('07:00', undefined, linz, '2026-12-09')] })
    expect(savedAround(model.data.points, '2026-12-12').map(p => p.time.slice(11, 16))).toEqual(['14:00'])
    expect(offered(model, '2026-12-12')[0]).toBe('Home, Vienna')
  })

  it('offers only places with a name, and none when nothing is known', () => {
    expect(offered(twoCities({ spotNames: [WORK] }), '2026-12-09')).toEqual(['Office, Vienna'])
    expect(placesToChoose(modelOf({ days: [{ date: DAY, steps: 4000 }] }), DAY)).toEqual([])
    expect(savedAround([], DAY)).toEqual([])
  })

  it('takes only times that can be true', () => {
    expect(wrongTimes('13:00', '')).toBeUndefined()
    expect(wrongTimes('13:00', '14:30')).toBeUndefined()
    expect(wrongTimes('', '14:30')).toMatch(/arrived/)
    expect(wrongTimes('13:00', '13:00')).toMatch(/later/)
    expect(wrongTimes('22:00', '01:00')).toMatch(/midnight/)
    expect(wrongTimes('13:00', '', '12:59')).toMatch(/still to come/)
    expect(wrongTimes('11:00', '13:00', '12:59')).toMatch(/still to come/)
    expect(wrongTimes('11:00', '12:59', '12:59')).toBeUndefined()
  })
})
