import { describe, expect, it } from 'vitest'
import { addDays, daysFrom } from '../src/data/dates'
import { dayWith } from '../src/data/entries'
import type { DayKey, TripDay } from '../src/data/types'
import { randomFrom } from '../src/stats/daily'
import { tellTrip, tripTitle } from '../src/stats/diary'
import { changeTrip, endsFor, lengthOf, overlap, tripsOf, type Trip } from '../src/stats/trips'
import { tellPeriod } from '../src/stats/year'
import { at, dataset, GRAZ, HOME, modelOf, MORNING_NOON_NIGHT, run, saves, SALZBURG, VIENNA } from './madeUp'

const FIRST = '2026-11-01'
/** A day by its number in November. */
const nov = (n: number) => addDays(FIRST, n - 1)
/** One letter for each day of November: h at home, H at home until the next morning, a dot without saves, anything else away. */
const month = (letters: string) => {
  const days = [...letters].map((area, i) => [nov(i + 1), area] as const)
  return {
    areaOfDay: new Map(days.filter(([, area]) => area !== '.').map(([day, area]) => [day, area.toLowerCase()])),
    atHome: new Set(days.filter(([, area]) => area !== '.' && area === area.toUpperCase()).map(([day]) => day)),
  }
}
const everydayOn = () => new Set(['h'])

/** Someone who looks at their trips and changes them, as the page of a trip does. */
function person(letters: string, names: TripDay[] = []) {
  let { areaOfDay, atHome } = month(letters)
  let kept = names
  const trips = () => tripsOf(areaOfDay, everydayOn, kept, atHome)
  const found = () => tripsOf(areaOfDay, everydayOn, [], atHome)
  /** What `changeDays` in the storage does. */
  const keep = (changes: Map<DayKey, Partial<TripDay>>) => {
    const after = new Map(kept.map(d => [d.day, d]))
    for (const [day, change] of changes) {
      const next = dayWith<TripDay>(day, { ...after.get(day), ...change })
      if (next) after.set(day, next)
      else after.delete(day)
    }
    kept = [...after.values()]
  }
  const tripOf = (day: number) => trips().find(t => t.from <= nov(day) && t.to >= nov(day))!
  return {
    trips, tripOf, found,
    ends: (trip: Trip) => endsFor(trips(), trip, [...areaOfDay.keys()]),
    change: (trip: Trip, days: Trip) => keep(changeTrip({ trips: trips(), tripsFound: found(), kept }, trip, days)),
    /** As `nameTrip` stores it. */
    rename: (trip: Trip, name: string) => keep(new Map(daysFrom(trip.from, trip.to).map(day => [day, { name: day === trip.from ? name : undefined }]))),
    /** New files with more days, or with more about the same ones. */
    load(more: string) { ({ areaOfDay, atHome } = month(more)) },
    /** All trips in short, such as "2-4 Graz". */
    says: () => trips().map(t => `${Number(t.from.slice(8))}-${Number(t.to.slice(8))}${t.name ? ` ${t.name}` : ''}`).join(', '),
  }
}
const days = (from: number, to: number): Trip => ({ from: nov(from), to: nov(to) })

describe('trips', () => {
  it('are days in a row away from both main cities, and a day without saves ends one', () => {
    const areaOfDay = new Map([['2026-11-10', 'Zurich'], ['2026-11-11', 'Vienna'], ['2026-11-12', 'Vienna'], ['2026-11-13', 'Nice'], ['2026-11-14', 'Geneva'], ['2026-11-16', 'Vienna'], ['2026-11-18', 'Vienna']])
    expect(tripsOf(areaOfDay, () => new Set(['Zurich', 'Geneva']), [])).toEqual([
      { from: '2026-11-11', to: '2026-11-13' },
      { from: '2026-11-16', to: '2026-11-16' },
      { from: '2026-11-18', to: '2026-11-18' },
    ])
  })

  it('take the name kept with one of their days, the oldest when two trips grew into one', () => {
    expect(person('hvvvh', [{ day: nov(4), name: 'Second' }, { day: nov(2), name: 'First' }]).says()).toBe('2-4 First')
  })
})

describe('the days of a trip', () => {
  it('can be more or fewer at either end, and the others stay as they are', () => {
    const p = person('hvvvhhh.wwh', [{ day: nov(2), name: 'Graz' }])
    expect(p.says()).toBe('2-4 Graz, 9-10')
    p.change(p.tripOf(2), days(1, 4))
    expect(p.says()).toBe('1-4 Graz, 9-10')
    p.change(p.tripOf(2), days(1, 5))
    expect(p.says()).toBe('1-5 Graz, 9-10')
    // The day that kept the name is taken out, and the name goes with the trip.
    p.change(p.tripOf(2), days(3, 5))
    expect(p.says()).toBe('3-5 Graz, 9-10')
    p.change(p.tripOf(3), days(3, 3))
    expect(p.says()).toBe('3-3 Graz, 9-10')
    p.change(p.tripOf(3), days(2, 4))
    expect(p.says()).toBe('2-4 Graz, 9-10')
  })

  it('can make two trips one, over days without saves and over a night at home, and that can be taken back', () => {
    const p = person('hvv..wwWwh', [{ day: nov(2), name: 'Graz' }, { day: nov(6), name: 'Lake' }])
    expect(p.says()).toBe('2-3 Graz, 6-8 Lake, 9-9')
    p.change(p.tripOf(2), days(2, 8))
    expect(p.says()).toBe('2-8 Graz, 9-9')
    p.change(p.tripOf(2), days(2, 9))
    expect(p.says()).toBe('2-9 Graz')
    // Only part of the second one stays, and then none of it. It is there again, with its name.
    p.change(p.tripOf(2), days(2, 7))
    expect(p.says()).toBe('2-7 Graz, 9-9')
    p.change(p.tripOf(2), days(2, 3))
    expect(p.says()).toBe('2-3 Graz, 6-8 Lake, 9-9')
    // The same from the other side.
    p.change(p.tripOf(6), days(2, 8))
    expect(p.says()).toBe('2-8 Graz, 9-9')
    p.change(p.tripOf(6), days(6, 8))
    expect(p.says()).toBe('2-3 Graz, 6-8 Lake, 9-9')
  })

  it('take the newest name along, and leave no older one behind', () => {
    const p = person('hvvvhh', [{ day: nov(2), name: 'Graz' }])
    p.change(p.tripOf(2), days(3, 4))
    p.rename(p.tripOf(3), 'Lake')
    p.change(p.tripOf(3), days(2, 4))
    expect(p.says()).toBe('2-4 Lake')
    // A name on a day at home goes along too, when the trip leaves another one that it was joined with.
    const q = person('hvvhhwwh', [{ day: nov(2), name: 'Graz' }])
    q.change(q.tripOf(6), days(5, 7))
    q.rename(q.tripOf(6), 'Lake')
    q.change(q.tripOf(6), days(2, 7))
    expect(q.says()).toBe('2-7 Graz')
    q.change(q.tripOf(6), days(6, 7))
    expect(q.says()).toBe('2-3 Graz, 6-7 Lake')
  })

  it('stay apart from a trip that begins the next day', () => {
    const p = person('hvvhwwh')
    p.change(p.tripOf(2), days(2, 4))
    expect(p.says()).toBe('2-4, 5-6')
    p.change(p.tripOf(5), days(5, 7))
    expect(p.says()).toBe('2-4, 5-7')
  })

  it('stay when more is loaded, and only new days at the end still join them', () => {
    const p = person('hvvvv')
    p.change(p.tripOf(2), days(3, 5))
    p.load('hvvvvvvh')
    expect(p.says()).toBe('3-7')
    // A day that was taken out stays out, also when the next one was spent away as well.
    const q = person('hvvvv')
    q.change(q.tripOf(2), days(2, 4))
    q.load('hvvvvvvh')
    expect(q.says()).toBe('2-4, 6-7')
    // A photo that comes later doesn't move a day that was chosen.
    const r = person('hvvhh')
    r.change(r.tripOf(2), days(2, 4))
    r.load('vvvvHvh')
    expect(r.says()).toBe('1-1, 2-4, 6-6')
  })

  it('can be chosen up to two weeks away among days with data, with a trip nearby only as a whole', () => {
    const p = person(`${'h'.repeat(16)}vvhhwwwh`)
    const list = (...of: number[]) => of.map(n => ({ day: nov(n) }))
    expect(p.ends(p.tripOf(17))).toEqual({ first: list(3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18), last: [...list(17, 18, 19, 20), { day: nov(23), joins: true }] })
    expect(p.ends(p.tripOf(21))).toEqual({ first: [{ day: nov(17), joins: true }, ...list(19, 20, 21, 22, 23)], last: list(21, 22, 23, 24) })
    // Right beside it, there is no free day in between. More than two weeks away, it isn't there to choose.
    const [near, far] = [person('hvVvh'), person(`hv${'h'.repeat(20)}vh`)]
    expect(near.ends(near.tripOf(2)).last).toEqual([...list(2, 3), { day: nov(4), joins: true }])
    expect(far.ends(far.tripOf(2)).last.some(e => e.joins)).toBe(false)
    // A trip of days that nothing is known about would be in no list.
    const gap = person('hvv..hh')
    expect(gap.ends(gap.tripOf(2)).last).toEqual(list(2, 3, 6, 7))
  })

  it('are always exactly the chosen ones, whatever was chosen before', () => {
    const random = randomFrom(11)
    const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]!
    let changed = 0
    for (let round = 0; round < 400; round++) {
      const letters = Array.from({ length: 8 + Math.floor(random() * 20) }, () => pick([...'hhHvvvvV.'])).join('')
      const names = [...letters].flatMap((area, i) => (area.toLowerCase() === 'v' && random() < 0.2 ? [{ day: nov(i + 1), name: `N${i + 1}` }] : []))
      const p = person(letters, names)
      if (!p.trips().length) continue
      const untouched = JSON.stringify(p.trips())
      for (let step = 0; step < 5; step++) {
        const before = p.trips()
        const trip = pick(before)
        const { first, last } = p.ends(trip)
        const chosen = random() < 0.5 ? { from: pick(first).day, to: trip.to } : { from: trip.from, to: pick(last).day }
        const say = `${letters} ${JSON.stringify(before)} ${JSON.stringify(trip)} to ${JSON.stringify(chosen)}`
        // The days that a menu shows as chosen are among those to choose from.
        expect([first.some(e => e.day === trip.from), last.some(e => e.day === trip.to)], say).toEqual([true, true])
        p.change(trip, chosen)
        const after = p.trips()
        const now = after.find(t => t.from === chosen.from)!
        expect(now?.to, say).toBe(chosen.to)
        // Its name stays, unless it took in an earlier trip that has one, or the name goes back to a trip that came out again.
        const isElsewhere = before.some(t => t.to < trip.from && overlap(t, chosen)) || after.some(t => t !== now && t.name === trip.name)
        if (trip.name && !isElsewhere) expect(now.name, say).toBe(trip.name)
        // Whatever it didn't take in is there as before, and all that is new was found by Traces.
        const others = before.filter(t => t.from !== trip.from && !overlap(t, chosen))
        expect(after, say).toEqual(expect.arrayContaining(others))
        const isKnown = (t: Trip) => t === now || others.some(o => o.from === t.from) || p.found().some(f => f.from === t.from && f.to === t.to)
        expect(after.filter(t => !isKnown(t)), say).toEqual([])
        // Nobody has to look for a trip: each one begins and ends with a day that is listed.
        expect(after.flatMap(t => [t.from, t.to]).filter(day => letters[Number(day.slice(8)) - 1] === '.'), say).toEqual([])
        // No trip that Traces finds is gone altogether, no two share a day, and each day kept is a day of a trip or of none.
        expect(p.found().filter(f => !after.some(t => overlap(t, f))), say).toEqual([])
        expect(after.flatMap(t => daysFrom(t.from, t.to)).length, say).toBe(new Set(after.flatMap(t => daysFrom(t.from, t.to))).size)
        if (step === 0) {
          p.change(now, trip)
          expect(JSON.stringify(p.trips()), say).toBe(untouched)
        }
        changed++
      }
    }
    expect(changed).toBeGreaterThan(1500)
  })
})

describe('a trip with days at home', () => {
  // At home until 9 November, in Graz on the 10th and 11th, in Salzburg on the 14th.
  const points = saves(...run('2026-10-20', 40, day => at(day, MORNING_NOON_NIGHT, day === nov(10) || day === nov(11) ? GRAZ : day === nov(14) ? SALZBURG : VIENNA)).flat().filter(line => !line.startsWith(nov(12))))
  const withDays = (tripDays: TripDay[]) => modelOf({ points, spotNames: [HOME], tripDays })
  const plain = withDays([])
  const chosen = (from: number, to: number) => {
    const changes = changeTrip({ ...plain, kept: [] }, plain.tripOf(nov(10))!, days(from, to))
    return withDays([...changes].flatMap(([day, change]) => dayWith<TripDay>(day, change) ?? []))
  }

  it('is still called by where it went', () => {
    const model = chosen(9, 13)
    expect(model.trips.map(t => [t.from, t.to])).toEqual([[nov(9), nov(13)], [nov(14), nov(14)]])
    expect(tripTitle(model.trips[0]!, model)).toBe(tripTitle(plain.trips[0]!, plain))
    // Only days at home are called by home, and days that nothing is known about are just a trip.
    expect(tripTitle(days(8, 9), model)).toMatch(/Vienna|near/i)
    expect(tripTitle(days(12, 12), model)).toBe('Trip')
  })

  it('counts them as days away, on every page', () => {
    const model = chosen(9, 13)
    const trip = model.tripOf(nov(9))!
    expect(lengthOf(trip)).toBe(5)
    // Nothing is known about the 12th, so it has no line.
    expect(tellTrip(model, trip, model.diary()).days.map(d => d.day)).toEqual([9, 10, 11, 13].map(nov))
    expect(model.diary().filter(d => d.trip?.from === trip.from)).toHaveLength(4)
    expect(tellPeriod(model, '2026-11', model.diary(), nov(28))).toMatchObject({ away: 6, trips: model.trips })
  })

  it('has no day after today, whatever a backup says', () => {
    const later: DayKey = addDays(new Date().toISOString().slice(0, 10), 5)
    expect(modelOf({ ...dataset({ points }), spotNames: [HOME], tripDays: [{ day: later, part: 'first' }] }).trips).toEqual(plain.trips)
  })
})
