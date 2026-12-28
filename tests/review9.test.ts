import { createElement, type FunctionComponent } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { WeekdayBars } from '../src/charts/WeekdayBars'
import { addDays, formatClock } from '../src/data/dates'
import type { Model } from '../src/model'
import { buildModel } from '../src/model'
import { Cities } from '../src/screens/Cities'
import { Overview } from '../src/screens/Overview'
import { journeysBetween, photosOn, savesOf, stretchesOf, usualJourney, weekendCity, wholeDays, type Journey } from '../src/stats/cities'
import { lastFullDay, period, weekdayPattern } from '../src/stats/daily'
import { tellDay } from '../src/stats/day'
import { mapBubbles } from '../src/stats/mapData'
import { findDays, specialFor, tripTitle } from '../src/stats/diary'
import { tellPeriod } from '../src/stats/year'
import { formatKm } from '../src/ui/format'
import { at, dataset, GRAZ, HOME, modelOf, MORNING_NOON_NIGHT, OFFICE, photos, plain, run, said, SALZBURG, saves, shot, stars, VIENNA, WORK } from './madeUp'

// Charts ask the browser for light or dark as soon as they are loaded, and here is none.
vi.hoisted(() => { Object.assign(globalThis, { document: { addEventListener: () => {} }, matchMedia: () => ({ matches: false, addEventListener: () => {} }) }) })
// The bars are drawn on a canvas. Their table and the words around them don't need it.
vi.mock('../src/charts/DailyBars', async original => ({ ...await original<object>(), DailyBars: () => null }))

// What the review of the whole project found on 24 December 2026. Each of these went wrong before.

const BADEN = '48.0069 | 16.2309 | Baden'
const LINZ = '48.3069 | 14.2858 | Linz'
const BRNO = '49.1951 | 16.6068 | Brno'
/** The same without the name of a city, as photos come. */
const bare = (place: string) => place.split(' | ').slice(0, 2).join(' | ')
const home = (from: string, count: number) => run(from, count, day => at(day, MORNING_NOON_NIGHT, VIENNA)).flat()
const near: Parameters<typeof modelOf>[1] = (lat, lon) => (lat > 49 ? { text: 'near Brno', city: 'Brno', km: 4 } : lon < 14 ? { text: 'near Salzburg', city: 'Salzburg', km: 4 } : { text: 'near Vienna', city: 'Vienna', km: 9 }) as ReturnType<NonNullable<Parameters<typeof modelOf>[1]>>

describe('photos next to saves', () => {
  it('make no trip when nobody saved a place there, because they can come from someone else', () => {
    const model = modelOf({ points: [...saves(...home('2026-10-01', 40)), ...photos(...shot('2026-10-20', 13, SALZBURG))] })
    expect(model.trips).toEqual([])
    expect(model.areaOfDay.get('2026-10-20')).toBe(model.home!.id)
    expect(model.areas.find(a => a.name === 'Salzburg')!.days).toBe(0)
  })

  it('count for the day where a save says that someone was there, and on a day without any save', () => {
    const outing = [...at('2026-10-20', ['08', '19', '21'], VIENNA), ...at('2026-10-20', ['15'], SALZBURG)]
    const points = [...saves(...home('2026-10-01', 19), ...outing), ...photos(...shot('2026-10-20', 13, SALZBURG), ...shot('2026-10-25', 1, GRAZ))]
    expect(modelOf({ points }).trips).toEqual([{ from: '2026-10-20', to: '2026-10-20' }, { from: '2026-10-25', to: '2026-10-25' }])
  })

  it('of someone in the other city don’t make that one home', () => {
    const own = run('2026-10-01', 28, (day, i) => at(day, MORNING_NOON_NIGHT, i % 7 < 4 ? VIENNA : GRAZ)).flat()
    const theirs = run('2026-10-01', 28, day => shot(day, 4, GRAZ)).flat()
    expect(modelOf({ points: [...saves(...own), ...photos(...theirs)] }).home!.name).toBe('Vienna')
  })
})

describe('trips', () => {
  const week = (monday: string, weekend: string) => [...run(monday, 5, day => at(day, MORNING_NOON_NIGHT, VIENNA)).flat(), ...run(addDays(monday, 5), 2, day => at(day, MORNING_NOON_NIGHT, weekend)).flat()]

  it('don’t come from the weekends in a city that was part of life then, after life has changed', () => {
    const points = saves(...run('2025-01-06', 84, (_, i) => week(addDays('2025-01-06', 7 * i), i < 52 ? GRAZ : LINZ)).flat())
    const model = modelOf({ points })
    expect(model.city!.name).toBe('Linz')
    expect(model.trips).toEqual([])
    const story = tellPeriod(model, '2025', model.diary(), '2026-12-01')
    expect([story.away, story.most.map(m => m.what)]).toEqual([0, []])
  })

  it('go to a city again once it is no longer part of life, and to one that never was', () => {
    // Two years with weekends in Graz, and two years later one week there.
    const before = saves(...run('2022-01-03', 26, (_, i) => week(addDays('2022-01-03', 7 * i), GRAZ)).flat())
    const holiday = ['2025-09-08', '2025-09-14'] as const
    const later = saves(...run('2024-06-03', 600, day => at(day, MORNING_NOON_NIGHT, day >= holiday[0] && day <= holiday[1] ? GRAZ : VIENNA)).flat())
    expect(modelOf({ points: [...before, ...later] }).trips).toEqual([{ from: holiday[0], to: holiday[1] }])
    // Ten weekends in one place within a year are ten trips.
    const weekends = saves(...run('2025-01-06', 52, (_, i) => week(addDays('2025-01-06', 7 * i), i % 5 === 0 ? SALZBURG : VIENNA)).flat())
    expect(modelOf({ points: weekends }).trips).toHaveLength(11)
  })

  it('still know one long holiday in a year with few known days', () => {
    const points = [...saves(...home('2026-01-01', 200)), ...photos(...run('2024-06-01', 14, day => shot(day, 2, SALZBURG)).flat(), ...run('2024-02-01', 10, day => shot(day, 2)).flat())]
    expect(modelOf({ points }).trips).toEqual([{ from: '2024-06-01', to: '2024-06-14' }])
  })

  it('stay trips when a holiday is long, or in the same town again', () => {
    const LISBON = '38.7223 | -9.1393 | Lisbon'
    const away = (from: string, to: string) => saves(...run('2026-03-01', 220, day => at(day, MORNING_NOON_NIGHT, day >= from && day <= to ? LISBON : VIENNA)).flat())
    // Five weeks, over three calendar months.
    expect(modelOf({ points: away('2026-06-29', '2026-08-02') }).trips.map(t => [t.from, t.to])).toEqual([['2026-06-29', '2026-08-02']])
    // A year that only photos know, many of them from three holidays, and then one with weekends in another city.
    const holidays = ['2025-02-14', '2025-06-06', '2025-10-03']
    const taken = photos(...run('2025-01-01', 365, (day, i) => (holidays.some(from => day >= from && day <= addDays(from, 4)) ? shot(day, 3, LISBON) : i % 4 === 0 ? shot(day, 2) : [])).flat())
    const later = saves(...run('2026-01-05', 49, (_, i) => week(addDays('2026-01-05', 7 * i), GRAZ)).flat())
    expect(modelOf({ points: [...taken, ...later] }).trips.map(t => t.from)).toEqual(holidays)
  })

  it('end with a night at home, so two outings are no weekend away', () => {
    const outing = (day: string, place: string) => [...at(day, ['08', '22'], VIENNA), ...at(day, ['11', '13', '16'], place)]
    // The last weekend away was long ago, so one now would have a star.
    const points = saves(...home('2026-05-04', 131), ...outing('2026-09-12', BRNO), ...outing('2026-09-13', LINZ), ...home('2026-09-14', 7))
    const model = modelOf({ points })
    expect(model.trips.map(trip => [trip.from, tripTitle(trip, model)])).toEqual([['2026-09-12', 'Brno'], ['2026-09-13', 'Linz']])
    expect(stars({ points })['2026-09-13']!.filter(s => s.includes('weekend'))).toEqual([])
    const away = saves(...home('2026-05-04', 131), ...at('2026-09-12', MORNING_NOON_NIGHT, BRNO), ...at('2026-09-13', ['09', '13', '15'], BRNO), ...at('2026-09-13', ['22'], VIENNA), ...home('2026-09-14', 7))
    expect(stars({ points: away })['2026-09-13']!.some(s => s.includes('First weekend away'))).toBe(true)
  })
})

describe('the story of a day', () => {
  const tell = (day: string, ...points: ReturnType<typeof saves>) => {
    const model = modelOf({ points, spotNames: [HOME] }, near)
    return tellDay(model.data, day, model.spots, model.spotOf).entries.map(e => [formatClock(e.minute), e.title, e.until === undefined ? '' : formatClock(e.until), e.detail ?? ''].join('|'))
  }
  const clock = (h: number, m = 0) => formatClock(h * 60 + m)

  it('ends a stay at home with a photo from somewhere else', () => {
    const day = '2026-09-12'
    const points = [...saves(...at(day, MORNING_NOON_NIGHT, VIENNA)), ...photos(`${day}T11:20:00Z | ${bare(BADEN)}`)]
    expect(tell(day, ...points)).toEqual([`${clock(9)}|Home||`, `${clock(11, 20)}|1 photo||Place near Vienna`, `${clock(15)}|Home|${clock(21)}|`])
    // A photo at home, or one that is only a little off, changes nothing.
    const indoors = photos(`${day}T11:20:00Z | 48.2100 | 16.3760`)
    expect(tell(day, ...saves(...at(day, MORNING_NOON_NIGHT, VIENNA)), ...indoors)[0]).toBe(`${clock(9)}|Home|${clock(21)}|`)
  })

  it('tells the photos of a walk in one row, up to the next save or a long pause', () => {
    const day = '2026-09-12'
    const walk = run(day, 8, (_, i) => `${day}T${10 + Math.floor(i / 4)}:${15 * (i % 4) || '00'}:00Z | ${(48.02 + i / 100).toFixed(4)} | 16.2000`)
    expect(tell(day, ...photos(...walk, `${day}T18:00:00Z | 48.0500 | 16.2000`))).toEqual([
      `${clock(10)}|8 photos|${clock(11, 45)}|8 places near Vienna`, `${clock(18)}|1 photo||Place near Vienna`,
    ])
    expect(tell(day, ...photos(...walk, `${day}T12:30:00Z | ${bare(BRNO)}`)).map(row => row.split('|')[3])).toEqual(['8 places near Vienna', 'Place near Brno'])
    expect(tell(day, ...photos(...walk), ...saves(...at(day, ['10:50'], VIENNA))).map(row => row.split('|')[1])).toEqual(['4 photos', 'Home', '4 photos'])
  })

  it('ends a ride that began the evening before', () => {
    const points = saves(said('2026-09-13', '21:40', 'Car connected'), said('2026-09-14', '01:05', 'Car disconnected'))
    expect(tell('2026-09-13', ...points)).toContain(`${clock(21, 40)}|Car connected|${clock(1, 5)}|`)
    expect(tell('2026-09-14', ...points)).toContain(`${clock(1, 5)}|Car disconnected||`)
    // Any other pair can last for days, so its end the next morning says nothing about the evening.
    const flight = saves(said('2026-09-13', '21:40', 'Airplane Mode on'), said('2026-09-14', '01:05', 'Airplane Mode off'))
    expect(tell('2026-09-13', ...flight)).toContain(`${clock(21, 40)}|Airplane Mode on||`)
  })
})

describe('stars', () => {
  const evening = (day: string, time = '23:00') => said(day, time, 'sleep')
  const morning = (day: string, time = '06:30') => said(day, time, 'wake up')
  const nights = (from: string, count: number) => run(from, count, day => [morning(day), evening(day)]).flat()

  it('about a morning know every one, also where the evening before wasn’t saved', () => {
    const lone = [evening('2026-05-31'), ...nights('2026-06-01', 80), morning('2026-08-20', '04:12'), evening('2026-08-20'), ...nights('2026-08-21', 6), morning('2026-08-27', '04:32')].filter(line => !line.startsWith('2026-08-19T23'))
    expect(stars({ points: saves(...lone) })['2026-08-27']!.filter(s => s.startsWith('Earliest'))).toEqual([])
    const clear = [evening('2026-05-31'), ...nights('2026-06-01', 87), morning('2026-08-27', '04:32')]
    expect(stars({ points: saves(...clear) })['2026-08-27']!.some(s => s.startsWith('Earliest wake-up'))).toBe(true)
  })

  it('about an evening know every one, also where the morning after wasn’t saved', () => {
    const late = '2026-08-21T01:40'
    const lone = [evening('2026-05-31'), ...nights('2026-06-01', 80), morning('2026-08-20'), `${late}:00Z | ${VIENNA} | event sleep`, evening('2026-08-21'), ...nights('2026-08-22', 5), morning('2026-08-27'), `2026-08-28T00:30:00Z | ${VIENNA} | event sleep`, morning('2026-08-28')]
    expect(stars({ points: saves(...lone) })['2026-08-27']!.filter(s => s.startsWith('Latest bedtime'))).toEqual([])
  })

  it('call no day at home the first since long before one that may have been one', () => {
    const steps = (from: string, count: number, perDay: number) => run(from, count, date => ({ date, steps: perDay }))
    const life = (hours: string[]) => ({
      spotNames: [HOME, WORK],
      points: saves(...run('2026-01-01', 90, day => [...at(day, ['08', '20:30'], VIENNA), ...at(day, ['12', '16'], OFFICE)]).flat(), ...at('2026-02-20', hours, VIENNA), ...at('2026-04-01', ['09:30', '15', '21'], VIENNA), ...at('2026-04-02', MORNING_NOON_NIGHT, OFFICE)).filter(p => p.day !== '2026-02-20' || p.lat === HOME.lat),
      days: [...steps('2026-01-01', 90, 9000), { date: '2026-04-01', steps: 1000 }, { date: '2026-04-02', steps: 9000 }].map(d => (d.date === '2026-02-20' ? { ...d, steps: 900 } : d)),
    })
    const first = (hours: string[]) => stars(life(hours))['2026-04-01']!.filter(s => s.includes('at home'))
    // Saved all day in February, or with the save at noon skipped: either way, April's day is not the first since January.
    expect(first(['08', '12', '16', '20:30'])).toEqual([])
    expect(first(['08', '20:30'])).toEqual([])
  })

  it('leave a trip open whose length nobody knows, instead of calling the next one the longest', () => {
    const away = (from: string, count: number) => run(from, count, day => at(day, MORNING_NOON_NIGHT, SALZBURG)).flat()
    // The day before the first trip has no save, so it may have been longer than its nine days.
    const points = saves(...home('2026-01-01', 90), ...away('2026-04-02', 9), ...home('2026-04-11', 50), ...away('2026-05-31', 7), ...home('2026-06-07', 5))
    expect(stars({ points })['2026-06-06']!.filter(s => s.startsWith('Longest trip'))).toEqual([])
  })

  it('call nothing the most in Traces while the day that isn’t over has more', () => {
    const days = [...run('2026-01-01', 200, (date, i) => ({ date, steps: 6000 + (i % 7) })), { date: '2026-07-20', steps: 21400 }, { date: '2026-07-21', steps: 23100, inProgress: true as const }]
    const [title] = stars({ days })['2026-07-20']!
    expect(title).toMatch(/^Most steps/)
    expect(title).not.toContain('in Traces')
  })

  it('do the same for floors', () => {
    const floors = (today: number) => stars({ days: [...run('2026-01-01', 200, (date, i) => ({ date, floors: 5 + (i % 3) })), { date: '2026-07-20', floors: 30 }, { date: '2026-07-21', floors: today, inProgress: true as const }] })['2026-07-20']!
    expect(floors(29)[0]).toContain('Most floors in Traces')
    expect(floors(31)[0]).toMatch(/^Most floors in 6 months/)
  })

  it('count the places of a day only where someone saved one', () => {
    const day = '2026-04-12'
    const places = (lat: number) => run(day, 6, (_, i) => `${day}T1${i}:00:00Z | ${(lat + i / 50).toFixed(4)} | 16.3738`)
    const most = (points: ReturnType<typeof photos>) => stars({ points: [...saves(...home('2026-01-01', 102)), ...points] })[day]!.filter(s => s.startsWith('Most places'))
    expect(most(photos(...places(46.5)))).toEqual([])
    expect(most(photos(...places(48.1)))).toHaveLength(1)
    expect(most(saves(...places(48.1)))).toHaveLength(1)
  })
})

describe('the search', () => {
  const day = '2025-12-12'
  const points = [...saves(...home('2025-10-01', 40), ...at(day, ['09'], VIENNA), ...at(day, ['12', '15'], BADEN), ...at('2025-12-13', ['09'], VIENNA), ...at('2025-09-05', ['09'], VIENNA), ...run('2026-03-01', 3, d => at(d, ['09', '20'], SALZBURG)).flat())]
  const diary = modelOf({
    points, spotNames: [{ ...HOME, name: 'The flat' }],
    dayNotes: [{ day: '2025-09-05', note: 'Lunch at Lena’s, in the market' }],
  }).diary()
  const found = (text: string) => findDays(diary, text).map(d => d.day)

  it('finds a date however it is written', () => {
    for (const text of ['12 dec 2025', '12.12.2025', '12. 12. 2025', '12/12/2025', '2025-12-12', '12th december', 'December 12th', 'Fri, 12 Dec 2025', '12/12']) expect([text, found(text)]).toEqual([text, [day]])
    expect(found('12/2025')).toEqual(['2025-12-13', day])
    for (const text of ['sep 2025', 'Sept 2025', '05 september', '5th sept']) expect([text, found(text)]).toEqual([text, ['2025-09-05']])
    expect(found('sat')).toEqual(['2025-12-13', ...run('2025-10-04', 6, (_, i) => addDays('2025-10-04', 7 * i)).reverse()])
  })

  it('knows the words that the app itself shows', () => {
    expect(found('baden')).toEqual([day])
    expect(found('trip')).toEqual(['2026-03-03', '2026-03-02', '2026-03-01'])
    expect(found('in salzburg')).toHaveLength(3)
  })

  it('doesn’t take a small word for a part of another one, unless it stands alone', () => {
    // "at" is part of "The flat", and "in" of "Vienna and Baden".
    expect(found('at lena’s')).toEqual(['2025-09-05'])
    expect(found("lena's")).toEqual(['2025-09-05'])
    expect(found('in the market')).toEqual(['2025-09-05'])
    expect(found('at').length).toBeGreaterThan(1)
  })

  it('finds the tenth day at a place, and what is spelled in another way', () => {
    const gym = '48.2400 | 16.3000 | Vienna'
    const often = modelOf({ points: saves(...home('2026-01-01', 120), ...run('2026-03-01', 10, (_, i) => at(addDays('2026-03-01', 4 * i), ['18'], gym)).flat(), ...at('2026-05-01', MORNING_NOON_NIGHT, SALZBURG)), spotNames: [{ id: 'g', lat: 48.24, lon: 16.3, name: 'Gym' }] }).diary()
    expect(findDays(often, '10th day at gym').map(d => d.day)).toEqual(['2026-04-06'])
    const [farthest] = findDays(often, 'furthest')
    expect(plain(specialFor(farthest!, 'furthest')!.what)).toBe('Farthest from home')
  })
})

it('finds a number with its sign in a note, also when it could be a date', () => {
  const notes = ['Fever 38.5 all day', 'Ran 10.5 km', 'Open 24/7', 'Won 3-1', 'Paid €20 for it', 'Phone at 100% again', 'Seat #12', 'Drove 300 km']
  const model = modelOf({ points: saves(...home('2026-10-20', 30)), dayNotes: notes.map((note, i) => ({ day: addDays('2026-11-01', i), note })) })
  const found = (text: string) => findDays(model.diary(), text).map(d => d.note)
  for (const [i, text] of ['38.5', '10.5 km', '24/7', '3-1', '€20', '100%', '#12'].entries()) expect([text, found(text)]).toEqual([text, [notes[i]]])
  // It is still a date, although no note has it.
  expect(found('2026-11-05')).toEqual([notes[4]])
})

it('shows a note on a day whose files are gone', () => {
  const model = modelOf({ points: saves(...home('2026-10-01', 3)), dayNotes: [{ day: '2024-05-04', note: 'The first swim' }] })
  expect(model.daysWithData[0]).toBe('2024-05-04')
  expect(findDays(model.diary(), 'swim').map(d => d.day)).toEqual(['2024-05-04'])
})

it('writes kilometers as the phone writes numbers, with decimals only where they matter', () => {
  const [, separator] = (1.5).toLocaleString().match(/1(.)5/)!
  expect([4.23, 99.96, 1234.5].map(km => plain(formatKm(km)))).toEqual([`4${separator}2 km`, `100${separator}0 km`, `${(1235).toLocaleString()} km`])
})

/** The words of a screen, as someone reads them. */
const read = (screen: FunctionComponent<{ model: Model; onDay: () => void }>, model: Model) =>
  plain(renderToStaticMarkup(createElement(screen, { model, onDay: () => {} })).replace(/<[^>]+>/g, ' ').replace(/&#x27;/g, "'").replace(/\s+/g, ' '))

describe('a life between two cities', () => {
  /** Weekdays in Vienna and weekends in Graz, for so many weeks. */
  const weeks = (monday: string, count: number, make: (day: string, city: string) => string[]) =>
    run(monday, count * 7, (day, i) => make(day, i % 7 < 5 ? VIENNA : GRAZ)).flat()
  const threeADay = (day: string, city: string) => at(day, MORNING_NOON_NIGHT, city)

  it('has no days away once more steps than places are loaded', () => {
    const points = saves(...weeks('2026-11-02', 6, threeADay))
    const model = modelOf({ points, days: run('2026-01-01', 347, date => ({ date, steps: 7000 })) })
    // No weekday was spent in Graz, so nothing can be said about the city itself.
    expect(model.insights().map(i => i.id)).toEqual(['week', 'weekend'])
    expect(model.trips).toEqual([])
    const mixed = saves(...run('2026-11-02', 42, (day, i) => threeADay(day, Math.floor(i / 7) % 2 ? GRAZ : VIENNA)).flat())
    expect(modelOf({ points: mixed, days: model.data.days }).insights().map(i => i.title)).toContain('Days in Vienna against Graz')
  })

  it('says how long a week was spent where, and what more saves would bring', () => {
    const points = saves(...weeks('2026-09-07', 4, threeADay), ...at('2026-09-29', ['12', '13'], BRNO))
    const words = read(Cities, modelOf({ points }))
    // A town without a color of its own is named in its week.
    expect(words).toMatch(/Vienna \dd \d+h Graz \dd \d+h On the way/)
    expect(words).toContain('Brno 1h 00m')
    expect(words).toContain('Both cities side by side need whole days in each of them')
    expect(words).not.toContain('With saves in a second city')
    const days = run('2026-09-07', 28, date => ({ date, steps: 7000 }))
    const withSteps = read(Cities, modelOf({ points, days }))
    expect(withSteps).toContain('Side by side')
    expect(withSteps).not.toContain('Both cities side by side need')
    expect(withSteps).toContain('Days with a journey belong to both cities and are left out.')
    const marked = read(Cities, modelOf({ points, days, dayNotes: [{ day: '2026-09-15', mark: 'sick' }] }))
    expect(marked).toContain('are left out, and so are the days you marked.')
    const alone = read(Cities, modelOf({ points: saves(...home('2026-09-07', 28)) }))
    // From Monday at midnight until the last save on Sunday at nine.
    expect(alone).toContain('Vienna 6d 21h')
    expect(alone).toContain('With saves in a second city, both are compared here.')
    expect(alone).not.toContain('Both cities side by side need')
  })

  it('takes its journeys only from saves, because two photos don’t tell when one began', () => {
    // On the way from 17:00 to 19:40 every Friday. The photos of the year before are from noon in both cities.
    const friday = (day: string) => [...at(day, ['09', '17'], VIENNA), ...at(day, ['19:40', '22'], GRAZ)]
    const sunday = (day: string) => [...at(day, ['09', '17'], GRAZ), ...at(day, ['19:40', '22'], VIENNA)]
    const saved = run('2026-11-02', 28, (day, i) => (i % 7 === 4 ? friday(day) : i % 7 === 6 ? sunday(day) : threeADay(day, i % 7 === 5 ? GRAZ : VIENNA))).flat()
    const shots = weeks('2026-06-01', 20, (day, city) => at(day, ['12', '18'], city))
    const model = modelOf({ points: [...saves(...saved), ...photos(...shots)] })
    const both = savesOf(model.data.points, model.areaOfSave, model.spotOf)
    const [vienna, graz] = ['Vienna', 'Graz'].map(name => model.areas.find(a => a.name === name)!.id) as [string, string]
    const journeys = journeysBetween(both, vienna, graz)
    expect(journeys.map(j => j.minutes)).toEqual(Array(8).fill(160))
    expect(usualJourney(journeys)!.minutes).toBe(160)
    // Nor does the time between those photos count as being on the way.
    expect(stretchesOf(both, 'area').filter(s => s.place === undefined)).toHaveLength(8)
    // And a day with a photo or two is no whole day.
    expect(wholeDays(model.areaOfDay, both, journeys, { home: vienna, city: graz }, vienna, '2026-06-01', '2026-11-29').every(day => day >= '2026-11-02')).toBe(true)
  })

  it('names a usual weekday only when one comes up more often than the others', () => {
    const journey = (day: string, hour: string): Journey => {
      const [left, arrived] = savesOf(saves(...at(day, [hour], VIENNA), ...at(day, ['23'], GRAZ)), new Map(), new Map())
      return { to: 'graz', left: left!, arrived: arrived!, minutes: 60 }
    }
    expect(usualJourney([journey('2026-11-02', '07'), journey('2026-11-04', '13'), journey('2026-11-06', '18')])!.weekday).toBeUndefined()
    expect(usualJourney([journey('2026-11-02', '07'), journey('2026-11-06', '17'), journey('2026-11-13', '18')])!.weekday).toBe(4)
  })

  it('has most weekends in a city only after a few of them, and when it is true', () => {
    const days = (count: number, weekend: (week: number) => string) => new Map(run('2026-01-05', count * 7, (day, i) => [day, i % 7 >= 5 ? weekend(Math.floor(i / 7)) : 'work'] as const))
    expect(weekendCity(days(1, () => 'home'), 'home', 'work')).toBeUndefined()
    expect(weekendCity(days(4, () => 'home'), 'home', 'work')).toBe('home')
    // 20 weekends at home and 32 on trips.
    expect(weekendCity(days(52, week => (week < 20 ? 'home' : `trip ${week}`)), 'home', 'work')).toBeUndefined()
  })
})

describe('numbers of a period', () => {
  afterEach(() => { vi.useRealTimers() })

  it('say so when they rest on few days', () => {
    const model = modelOf({ days: run('2026-09-01', 90, (date, i) => ({ date, steps: 7000, ...(i < 80 ? {} : { distanceKm: 5 }) })), screen: [{ date: '2026-11-28', app: 'Maps', seconds: 3600 }] })
    const words = read(Overview, model)
    expect(words).toContain('Distance a day 5.0 km Known for 10 of 90 days')
    expect(words).toContain('Screen time a day 1h 00m Known for 1 of 90 days')
    expect(words).not.toContain('Known for 90')
  })

  it('count every area with a save, also where someone spent only an afternoon', () => {
    const points = saves(...home('2026-10-01', 30), ...at('2026-10-20', ['14'], SALZBURG))
    const model = modelOf({ points, days: run('2026-10-01', 30, date => ({ date, steps: 7000 })) })
    expect(read(Overview, model)).toContain('Areas visited 2 Mostly Vienna')
    expect(mapBubbles(model, 'time', false)).toHaveLength(2)
  })

  it('come with what stands out, and what doesn’t', () => {
    const verdict = (weekend: number) => {
      const days = run('2026-01-05', 280, (date, i) => ({ date, steps: (i % 7 < 5 ? 5000 : weekend) + ((i * 37) % 11) * 60 }))
      return renderToStaticMarkup(createElement(Overview, { model: modelOf({ days }), onDay: () => {} }))
    }
    expect(verdict(9000)).toContain('aria-label="Stands out"')
    expect(verdict(5000)).toContain('aria-label="Nothing clear"')
  })

  it('say what isn’t known, and count only the areas of the chosen period', () => {
    const points = saves(...home('2026-10-01', 40), ...at('2026-08-01', ['14'], SALZBURG))
    const model = buildModel(dataset({ points, days: run('2026-10-01', 40, date => ({ date, steps: 7000, floors: 9 })) }), 30)!
    const words = read(Overview, model)
    for (const tile of ['Distance a day No data', 'Floors a day 9', 'Screen time a day No data', 'Areas visited 1 Mostly Vienna']) expect(words).toContain(tile)
    const quiet = read(Overview, buildModel(dataset({ points }), 30)!)
    for (const tile of ['Floors a day No data', 'This needs at least five weeks of steps.']) expect(quiet).toContain(tile)
  })

  it('stand next to those of the same weeks a year earlier', () => {
    const year = (from: string, steps: number, floors: number) => run(from, 60, date => ({ date, steps, floors }))
    const model = buildModel(dataset({ days: [...year('2025-10-03', 5000, 6), ...year('2026-10-02', 6000, 9)] }), 30)!
    const words = read(Overview, model)
    expect(words).toContain('Compared with 2025')
    expect(words).toContain('Steps a day 6,000 now, 5,000 in 2025 ▲ 20%')
    expect(words).toContain('Floors a day 9.0 now, 6.0 in 2025 ▲ 50%')
    // Both are good to have more of.
    expect(renderToStaticMarkup(createElement(Overview, { model, onDay: () => {} })).match(/<b class="good">/g)).toHaveLength(2)
  })

  it('end with the files, also when a photo claims to be from the future', () => {
    vi.useFakeTimers({ now: new Date('2026-12-20T12:00:00Z') })
    const days = run('2026-12-01', 11, date => ({ date, steps: 7000 }))
    const data = dataset({ days, points: photos(...shot('2027-03-01', 1)) })
    expect(lastFullDay(data)).toBe('2026-12-11')
    expect(buildModel(data)!.lastDay).toBe('2026-12-11')
  })

  it('know no photos in the months for which no file was loaded', () => {
    const points = photos(...run('2026-01-01', 10, day => shot(day, 2)).flat(), ...run('2026-11-01', 10, day => shot(day, 4)).flat())
    expect(photosOn(['2026-01-05', '2026-06-01', '2026-11-05'], points)).toEqual([{ date: '2026-01-05', value: 2 }, { date: '2026-11-05', value: 4 }])
  })

  it('tell of a weekday with a day or two that this is all there is', () => {
    const says = (values: number[]) => plain(renderToStaticMarkup(createElement(WeekdayBars, { pattern: weekdayPattern(values.map((value, i) => ({ date: addDays('2026-12-04', 7 * i), value }))) })).replace(/<[^>]+>/g, ''))
    expect(says([8134])).toContain('Friday: 8,134 steps, from only 1 day so far.')
    expect(says([8000, 9000, 10000])).toContain('Friday: typically 9,000 steps. Half of those 3 days were between 8,500 and 9,500.')
  })
})

describe('screen time on the Map', () => {
  const hours = (used: Record<number, number>) => Array.from({ length: 24 }, (_, h) => used[h] ?? 0)

  it('gives the hours before the first save of a day to the place of the evening before', () => {
    const points = saves(...home('2026-12-01', 3), ...at('2026-12-04', ['09', '21'], GRAZ))
    const screen = ['2026-12-02', '2026-12-03', '2026-12-04'].map(date => ({ date, app: 'Maps', seconds: 1800, byHour: hours({ 0: 600, 7: 1200 }) }))
    const model = modelOf({ points, screen, days: run('2026-12-01', 5, date => ({ date, steps: 100 })) })
    const shown = mapBubbles({ ...model, period: period('all', '2026-12-04', '2026-12-01') }, 'screen', false).map(b => [b.name, b.value, b.days])
    // On the 4th the day began somewhere between Vienna and Graz, so nobody knows where its first hours were.
    expect(shown).toEqual([['Vienna', 1800, 2]])
  })

  it('counts the days at a place without any screen time', () => {
    const gym = '48.2400 | 16.3000 | Vienna'
    const points = saves(...run('2026-12-01', 10, day => [...at(day, ['09'], VIENNA), ...at(day, ['18'], gym), ...at(day, ['20'], VIENNA)]).flat())
    const screen = run('2026-12-01', 10, (date, i) => ({ date, app: 'Maps', seconds: 1800, byHour: hours(i % 5 ? { 10: 1800 } : { 18: 1800 }) }))
    const model = modelOf({ points, screen, days: run('2026-12-01', 11, date => ({ date, steps: 100 })), spotNames: [HOME, { id: 'g', lat: 48.24, lon: 16.3, name: 'Gym' }] })
    const atGym = mapBubbles({ ...model, period: period('all', '2026-12-10', '2026-12-01') }, 'screen', true).find(b => b.name === 'Gym')!
    expect([atGym.value, atGym.days]).toEqual([360, 10])
  })
})

describe('what stands out', () => {
  const week = (part: Partial<Parameters<typeof modelOf>[0]>) => modelOf(part).insights().find(i => i.id === 'week')
  const steady = (count: number, steps: (i: number) => number) => run('2026-08-03', count, (date, i) => ({ date, steps: steps(i) }))

  it('calls no week in bed the least active one', () => {
    const days = steady(63, i => (i >= 56 ? 900 : 7000 + (i % 7) * 10))
    expect(week({ days })!.title).toBe('Your least active week of the last 9')
    expect(week({ days, dayNotes: days.slice(56).map(d => ({ day: d.date, mark: 'sick' as const })) })).toBeUndefined()
  })

  it('counts only the weeks that are known, and needs a usual week to compare with', () => {
    const gap = steady(63, i => (i >= 56 ? 9000 : 7000 + Math.floor(i / 7) * 10)).filter((_, i) => i < 14 || i >= 28)
    expect(week({ days: gap })!.title).toBe('Your most active week of the 7 that are known')
    expect(week({ days: steady(63, i => (i >= 56 ? 9000 : 0)) })).toBeUndefined()
  })

  it('doesn’t take a missing proof for a proof', () => {
    const days = steady(120, i => 6000 + ((i * 7919) % 3000))
    const found = modelOf({ days }).insights().find(i => i.id === 'weekend')!
    expect([found.verdict, found.title]).toEqual(['unclear', 'No clear difference between weekends and weekdays'])
    expect(found.detail).toMatch(/^If there is one, it is too small so far to tell apart from normal ups and downs\./)
  })
})

it('says in Cities what is missing for a comparison, instead of comparing days with a photo or two', () => {
  const shots = run('2026-06-01', 120, (day, i) => at(day, ['12', '18'], i % 7 < 4 ? VIENNA : GRAZ)).flat()
  const words = read(Cities, modelOf({ points: photos(...shots), days: run('2026-06-01', 121, date => ({ date, steps: 7000 })) }))
  expect(words).not.toContain('Side by side')
  expect(words).toContain('Both cities side by side need whole days in each of them')
  expect(words).not.toContain('usual journey')
})
