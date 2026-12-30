import { startOfDay } from '../data/dates'
import { distanceKm, makePoint } from '../data/parse'
import type { AddedPlace, DayKey, PlacePoint } from '../data/types'
import type { Model } from '../model'
import { minuteOf } from './day'
import { allPlaces, NEARBY_KM, type Bubble } from './mapData'

/** How far the clock of a place is from UTC, as at the end of a saved time. A time in UTC itself says nothing about it. */
const zoneIn = (time: string) => time.match(/[+-]\d{2}:?\d{2}$/)?.[0]

/**
 * The points from files together with the places that were added by hand, so these count everywhere without being asked for.
 * Each is one point for the arrival and one for leaving, if that is known.
 *
 * In the same minute, someone leaves first and arrives last, with what was saved elsewhere in between. Times are often round
 * ones, so this happens a lot. The points come in that order, and whatever sorts them by minute keeps it.
 */
export function withAdded(points: PlacePoint[], places: AddedPlace[]): PlacePoint[] {
  if (!places.length) return points
  const withZone = points.filter(p => zoneIn(p.time))
  /** A time was read off the clock of that place, so the closest save there tells the zone, or else one from that day. */
  const zoneOf = ({ day, lat, lon, from }: AddedPlace) => {
    const moment = Date.parse(`${day}T${from}:00Z`)
    const away = (p: PlacePoint) => Math.abs(Date.parse(p.time) - moment)
    const closest = (among: PlacePoint[]) => among.reduce<PlacePoint | undefined>((a, b) => (a && away(a) <= away(b) ? a : b), undefined)?.time
    return zoneIn(closest(withZone.filter(p => distanceKm(p.lat, p.lon, lat, lon) <= NEARBY_KM)) ?? closest(withZone.filter(p => p.day === day)) ?? startOfDay(day))!
  }
  const [arrivals, leavings]: PlacePoint[][] = [[], []]
  for (const place of places) {
    const { id, day, lat, lon, from, to } = place
    const zone = zoneOf(place)
    const add = (list: PlacePoint[], time: string) => {
      const point = makePoint(`${day}T${time}:00${zone}`, day, lat, lon, 'added')
      // The same place can be added twice at the same time, and every point needs a key of its own.
      list.push({ ...point, key: `${point.key}|${id}`, added: place })
    }
    add(arrivals!, from)
    if (to) add(leavings!, to)
  }
  return [...leavings!, ...points, ...arrivals!].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))
}

/** What was saved on a day, or what is closest to it if that is nothing: the last save before it, or else the first one of all. */
export function savedAround(points: PlacePoint[], day: DayKey) {
  const saved = points.filter(p => p.day === day)
  const before = points.findLast(p => p.day < day)?.day
  const last = points.filter(p => p.day === before).sort((a, b) => minuteOf(a) - minuteOf(b)).at(-1)
  return saved.length ? saved : [last ?? points[0]].filter(p => p !== undefined)
}

/** A place to choose, with the city it lies in. Two of them can have the same name, such as a home in each of two cities. */
export interface PlaceChoice extends Bubble { city?: string }

/** The places with a name, for adding one to a day: first the ones around where someone was, then all others. Each time the ones with the most days come first. */
export function placesToChoose(model: Model, day: DayKey): PlaceChoice[] {
  const around = savedAround(model.data.points, day)
  const areas = new Map(model.areas.map(a => [a.id, a.named ? a.name : a.near]))
  const cityOf = new Map(model.data.points.map(p => [model.spotOf.get(p.key), areas.get(model.areaOfSave.get(p.key)!)]))
  const isAround = (b: Bubble) => around.some(p => distanceKm(p.lat, p.lon, b.lat, b.lon) <= NEARBY_KM)
  const [here, elsewhere] = [true, false].map(is => allPlaces(model).filter(b => b.named && isAround(b) === is))
  return [...here!, ...elsewhere!].map(b => ({ ...b, city: cityOf.get(b.id) }))
}

/** What is wrong with the times of a place that is being added, in words. `now` is the time of day, if that day is today. */
export function wrongTimes(from: string, to: string, now?: string) {
  if (!from) return 'Enter the time you arrived.'
  if (now && (from > now || to > now)) return 'This time is still to come.'
  if (to && to <= from) return 'The time you left has to be later than the time you arrived. If you stayed past midnight, leave it empty.'
  return undefined
}
