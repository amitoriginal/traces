import { addDays, daysBetween, daysFrom } from '../data/dates'
import type { DayKey, TripDay, TripPart } from '../data/types'
import type { Save } from './cities'

/** How many days before and after a trip can be added in one go. Whoever needs more chooses again from there. */
const REACH = 14

/** Days in a row spent away from both main cities, or chosen by the person, and the name they gave them. */
export interface Trip { from: DayKey; to: DayKey; name?: string }

/** How many days a trip has. */
export const lengthOf = ({ from, to }: Trip) => daysBetween(from, to) + 1
/** Whether two trips have a day in common. */
export const overlap = (a: Trip, b: Trip) => a.from <= b.to && a.to >= b.from

/** The days after which the night was spent in a city of everyday life: the last save of a day and the first of the next say so. */
export const nightsAtHome = (saves: Save[], everydayOn: (day: DayKey) => Set<string>) =>
  new Set(saves.flatMap((save, i) => {
    const next = saves[i + 1]
    return next && next.day !== save.day && everydayOn(save.day).has(save.area) && everydayOn(next.day).has(next.area) ? [save.day] : []
  }))

/** The days of a trip that a name is kept with, oldest first. The first one counts when two trips have become one. */
const namedDays = (kept: TripDay[], { from, to }: Trip) =>
  kept.filter(d => d.name && d.day >= from && d.day <= to).sort((a, b) => a.day.localeCompare(b.day))

/**
 * Every trip: days in a row whose place lies outside home and the other main city. A day without any save ends a trip,
 * because nobody knows where it was spent, and so does a night at home between two outings. What the person said about a
 * day comes before all that. A name belongs to the trip that contains its day.
 */
export function tripsOf(areaOfDay: Map<DayKey, string>, everydayOn: (day: DayKey) => Set<string>, kept: TripDay[], atHome = new Set<DayKey>()): Trip[] {
  const parts = new Map(kept.flatMap(({ day, part }) => (part ? [[day, part] as const] : [])))
  const away = [...areaOfDay].filter(([day, area]) => !everydayOn(day).has(area)).map(([day]) => day)
  const trips: Trip[] = []
  for (const day of [...new Set([...away, ...parts.keys()])].sort()) {
    const part = parts.get(day)
    if (part === 'none') continue
    const last = trips.at(-1)
    const follows = last && addDays(last.to, 1) === day
    if (follows && (part ? part === 'later' : !atHome.has(last.to))) last.to = day
    else trips.push({ from: day, to: day })
  }
  return trips.map(trip => {
    const name = namedDays(kept, trip)[0]?.name
    return name ? { ...trip, name } : trip
  })
}

/** A day that a trip can begin or end with, and whether it takes in the whole trip next to it. */
export interface TripEnd { day: DayKey; joins?: boolean }

/**
 * The days to choose from for the first and the last day of a trip: its own, those around it that are in no other trip, and
 * the far end of the trip next to it, which makes one of the two. Only days with data count, because a trip without any would
 * be in no list.
 */
export function endsFor(trips: Trip[], { from, to }: Trip, daysWithData: DayKey[]): { first: TripEnd[]; last: TripEnd[] } {
  const [earliest, latest] = [addDays(from, -REACH), addDays(to, REACH)]
  const before = trips.findLast(t => t.to < from && t.to >= earliest)
  const after = trips.find(t => t.from > to && t.from <= latest)
  const days = [...new Set([...daysWithData.filter(day => day >= earliest && day <= latest), from, to])].sort().map((day): TripEnd => ({ day }))
  return {
    first: [...(before ? [{ day: before.from, joins: true }] : []), ...days.filter(({ day }) => day <= to && (!before || day > before.to))],
    last: [...days.filter(({ day }) => day >= from && (!after || day < after.from)), ...(after ? [{ day: after.to, joins: true }] : [])],
  }
}

/**
 * What has to be kept so that a trip goes from one day to another. Every day of it is said, so nothing that is loaded later
 * changes it. Only days after its end that nothing was said about still join it, when they were spent away too.
 */
export function changeTrip({ trips, tripsFound, kept }: { trips: Trip[]; tripsFound: Trip[]; kept: TripDay[] }, trip: Trip, { from, to }: Trip) {
  const parts = new Map<DayKey, TripPart | undefined>(daysFrom(trip.from, trip.to).map(day => [day, 'none']))
  for (const day of daysFrom(from, to)) parts.set(day, day === from ? 'first' : 'later')
  // A trip that Traces found itself is never lost. Once none of its days is in any trip, as when two that became one are taken
  // apart again, it is there as before.
  const others = trips.filter(t => t.from !== trip.from)
  const back = tripsFound.filter(f => overlap(f, trip) && ![...others, { from, to }].some(t => overlap(t, f)))
  for (const f of back) for (const day of daysFrom(f.from, f.to)) parts.set(day, day === f.from ? 'first' : undefined)
  // A trip that begins right after this one stays one of its own.
  const next = addDays(to, 1)
  if (others.some(t => t.from === next)) parts.set(next, 'first')

  const changes = new Map<DayKey, Partial<TripDay>>([...parts].map(([day, part]) => [day, { part }]))
  // The name goes along when its day is taken out. The names of trips that come out as a whole go with those.
  const isOut = ({ day }: TripDay) => parts.get(day) === 'none'
  const names = namedDays(kept, trip).filter(d => !back.some(f => f.from <= d.day && f.to >= d.day))
  for (const { day } of names.filter(isOut)) changes.set(day, { part: 'none', name: undefined })
  if (names[0] && isOut(names[0])) changes.set(from, { part: 'first', name: names[0].name })
  return changes
}
