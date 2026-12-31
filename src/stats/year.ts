import { addDays, daysBetween, daysFrom, formatDay } from '../data/dates'
import { distanceKm } from '../data/parse'
import type { DayKey } from '../data/types'
import type { Model } from '../model'
import { counted, factsOf, formatCount, formatKm } from '../ui/format'
import { shortName } from './areas'
import { isMonth, lastPlaceIn, period, type Calendar } from './daily'
import { soFar, totalOf, type DiaryDay, type Total } from './diary'
import { lengthOf, type Trip } from './trips'

/** The most of something in a year or a month: how much, and the day it was. */
export interface Most { what: string; much: string; day: DayKey }

/** The names of what a day can have the most of. */
export const MOST = { steps: 'Most steps', photos: 'Most photos', far: 'Farthest from home', floors: 'Most floors' }

/** What can be told as one story: a calendar year or month, or everything. */
export type Told = Calendar | 'all'

/** A calendar year or month as one story, or all of them. */
export interface PeriodStory {
  from: DayKey
  /** The last day of the year or month, which can still lie ahead, or today for everything. */
  end: DayKey
  /** Its days so far, whether anything is known about them or not. */
  length: number
  /** The days with a known place. */
  placed: number
  steps?: Total
  km?: Total
  floors?: Total
  photos: number
  /** Every trip with a day in this time. One over New Year belongs to both years, and one over the end of a month to both months. */
  trips: Trip[]
  away: number
  most: Most[]
  /** The days with a star, oldest first, without those that already have the most of something. */
  special: DiaryDay[]
  /** The days that have a mood. */
  moods: DiaryDay[]
}

/** A year or a month as a title, such as "2025" or "Mar 2025", and in full, such as "March 2025". */
export const sayPeriod = (range: Told) => (range === 'all' ? 'All-time' : isMonth(range) ? formatDay(`${range}-01`, { month: 'short', year: 'numeric' }) : range)
export const sayWhole = (range: Calendar) => (isMonth(range) ? formatDay(`${range}-01`, { month: 'long', year: 'numeric' }) : range)

/** What a year or a month adds up to. */
export const numbersOf = ({ steps, km, photos, away }: Pick<PeriodStory, 'steps' | 'km' | 'photos' | 'away'>) => factsOf([
  steps && [formatCount(steps.value), soFar('steps', steps)],
  // Said once, because both are saved together.
  km && [formatKm(km.value), steps ? 'on foot' : soFar('on foot', km)],
  photos > 0 && [formatCount(photos), photos === 1 ? 'photo' : 'photos'],
  away > 0 && [formatCount(away), away === 1 ? 'day away' : 'days away'],
])

/** For how many days the numbers are known, where some are missing, such as "Distance is known for 45 of 350 days." */
export function sayKnown({ steps, km, length }: Pick<PeriodStory, 'steps' | 'km' | 'length'>) {
  const [walked, far] = [steps, km].map(total => (total && total.days < length ? formatCount(total.days) : undefined))
  if (!walked && !far) return undefined
  const known = walked === far ? `Steps and distance are known for ${walked}`
    : !far ? `Steps are known for ${walked}` : !walked ? `Distance is known for ${far}` : `Steps are known for ${walked} and distance for ${far}`
  return `${known} of ${formatCount(length)} days.`
}

/** Places can be known for a third of a year, and then its numbers are only about that part. */
export const sayPlaced = ({ placed, length }: Pick<PeriodStory, 'placed' | 'length'>) =>
  (placed < length ? `Places are known for ${formatCount(placed)} of ${counted(length, 'day')}.` : undefined)

/** How much came together on a day. Each star counts up to one year back, and one that nothing has beaten counts double. */
export const weight = (d: Pick<DiaryDay, 'specials'>) => d.specials.reduce((sum, s) => sum + (s.days === Infinity ? 2 : Math.min(s.days, 365) / 365), 0)

export interface YearPlaces {
  year: string
  /** Areas with anything from this year, as many as the Map shows for it. */
  areas: number
  /** Those that no earlier year in Traces has. In the first one, that is every area. */
  fresh: number
  /** Days with a known place. A year with more of them has more areas, too. */
  days: number
}

/**
 * The first few of a year or a month: the longest trips, and the days with the most of something. A month without steps or
 * photos still has days with a star, so the ones on which most came together fill what is left. Of two alike, the earlier one.
 */
export function shorten({ trips, most, special }: Pick<PeriodStory, 'trips' | 'most' | 'special'>, few: number): Pick<PeriodStory, 'trips' | 'most' | 'special'> {
  return {
    trips: trips.length > few ? trips.toSorted((a, b) => lengthOf(b) - lengthOf(a)).slice(0, few) : trips,
    most: most.slice(0, few),
    special: special.toSorted((a, b) => weight(b) - weight(a)).slice(0, Math.max(0, few - most.length)),
  }
}

/** Every year with a known place, newest first. A year without any is missing here, because nobody knows where it was spent. */
export function compareYears({ data, areaOfSave, lastPlaceDay }: Pick<Model, 'data' | 'areaOfSave' | 'lastPlaceDay'>): YearPlaces[] {
  // A camera with a wrong clock dates photos years ahead.
  const points = Map.groupBy(data.points.filter(p => p.day <= lastPlaceDay), p => p.day.slice(0, 4))
  const seen = new Set<string>()
  return [...points].sort(([a], [b]) => a.localeCompare(b)).map(([year, list]) => {
    const areas = new Set(list.map(p => areaOfSave.get(p.key)!))
    const fresh = [...areas].filter(id => !seen.has(id))
    for (const id of fresh) seen.add(id)
    return { year, areas: areas.size, fresh: fresh.length, days: new Set(list.map(p => p.day)).size }
  }).reverse()
}

/** Tells a calendar year or month, or everything. `diary` comes newest first, as the model gives it. */
export function tellPeriod(model: Omit<Model, 'range' | 'period' | 'diary'>, range: Told, diary: DiaryDay[], today: DayKey): PeriodStory {
  const { areaOfDay, everydayOn, home, lastDay, lastPlaceDay } = model
  const isAll = range === 'all'
  // A camera with a wrong clock dates photos years ahead.
  const days = diary.filter(d => (isAll ? d.day <= today : d.day.startsWith(range))).reverse()
  const whole = isAll ? { ...period(range, lastDay, days[0]?.day ?? lastDay), end: today } : period(range, lastDay, lastDay)
  const [from, end] = [whole.from, whole.end!]
  const trips = model.trips.filter(t => t.from <= end && t.to >= from)

  const most: Most[] = []
  /** The first day that has the most, if any has something at all. */
  const best = (what: string, value: (d: DiaryDay) => number | undefined, say: (value: number, d: DiaryDay) => string) => {
    const top = days.reduce<{ d: DiaryDay; value: number } | undefined>((max, d) => {
      const of = value(d) ?? 0
      return of > (max?.value ?? 0) ? { d, value: of } : max
    }, undefined)
    if (top) most.push({ what, much: say(top.value, top.d), day: top.d.day })
  }
  best(MOST.steps, d => d.record?.steps, v => counted(v, 'step'))
  best(MOST.photos, d => d.photos, v => counted(v, 'photo'))
  if (home) {
    const away = (d: DiaryDay) => d.areas.filter(a => !everydayOn(d.day).has(a.id)).map(area => ({ area, km: distanceKm(home.lat, home.lon, area.lat, area.lon) })).sort((a, b) => b.km - a.km)[0]
    best(MOST.far, d => away(d)?.km, (v, d) => {
      const { area } = away(d)!
      return `${formatCount(Math.round(v / 10) * 10)} km, ${shortName(area)}`
    })
  }
  // Last, because a short list has no room for it.
  best(MOST.floors, d => d.record?.floors, v => counted(v, 'floor'))

  const listed = new Set(most.map(m => m.day))
  const until = lastPlaceIn(whole, lastDay, lastPlaceDay)
  // This year or month counts up to yesterday, or to a day that already has something. The files can end long before that, and
  // then the days since are missing, and not over.
  const newest = [addDays(today, -1), days.at(-1)?.day ?? from].sort().at(-1)!
  return {
    from, end,
    length: daysBetween(from, newest < end ? newest : end) + 1,
    placed: daysFrom(from, until).filter(day => areaOfDay.has(day)).length,
    steps: totalOf(days, 'steps'),
    km: totalOf(days, 'distanceKm'),
    floors: totalOf(days, 'floors'),
    photos: days.reduce((sum, d) => sum + d.photos, 0),
    trips,
    away: daysFrom(from, until).filter(day => model.tripOf(day)).length,
    most,
    special: days.filter(d => d.specials.length && !listed.has(d.day)),
    moods: days.filter(d => d.mood),
  }
}
