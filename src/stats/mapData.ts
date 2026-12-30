import { addDays, formatDay } from '../data/dates'
import type { DayKey } from '../data/types'
import type { Model } from '../model'
import { counted, formatCount, formatDuration } from '../ui/format'
import { LONGEST_GAP, startOf } from './cities'
import { isCalendar, isMonth, lastPlaceIn, mean, median, period, type DayValue, type Range } from './daily'

/** What the circles of the Map can count. */
export const LAYERS = ['time', 'steps', 'screen', 'photos'] as const
export type Layer = typeof LAYERS[number]

/** One circle on the map: a whole area, or a single place when zoomed in. */
export interface Bubble {
  id: string
  kind: 'area' | 'spot'
  lat: number
  lon: number
  name: string
  named: boolean
  ownName: boolean
  value: number
  shown: string
  /** How many days the value is based on. */
  days: number
  few: boolean
  lastDay: DayKey
}

/** The part of the world on screen, and whether it is close enough for single places. And what the pin points at, on a map that has one. */
export interface MapWindow { close: boolean; west: number; south: number; east: number; north: number; camera?: Camera; pin?: { lat: number; lon: number } }

/** From where a map is looked at, which is all it takes to come back to the very same view. */
export interface Camera { center: [lon: number, lat: number]; zoom: number; bearing: number; pitch: number }

/** Places this close help to tell where another one is, such as those in the same city. */
export const NEARBY_KM = 30

/** The map draws the first so many. More would lie on top of each other. */
export const MOST_CIRCLES = 40

export const isOn = ({ west, south, east, north }: MapWindow, { lat, lon }: { lat: number; lon: number }) => lon >= west && lon <= east && lat >= south && lat <= north

/**
 * Those that count for what is on screen. Single places do only where the map is, so a city's own places are never crowded
 * out by others. Areas count wherever they are, until there are too many of them. Then zooming in has to show the others.
 */
export const inSight = (all: Bubble[], seen?: MapWindow) => (!seen || (all.length <= MOST_CIRCLES && all[0]?.kind === 'area') ? all
  : all.filter(b => isOn(seen, b)))

/** With fewer days than this, an average says little. */
const FEW_DAYS = 7

/** When someone was last there. A year or a month only knows its own days, and they may have been there since. */
export function lastVisit({ lastDay }: Pick<Bubble, 'lastDay'>, range: Range) {
  if (!isCalendar(range)) return `Last on ${formatDay(lastDay, { day: 'numeric', month: 'short', year: 'numeric' })}`
  return `Last in ${isMonth(range) ? 'this month' : range} on ${formatDay(lastDay, { day: 'numeric', month: 'short' })}`
}

/**
 * Adds up screen time where it happened: each hour belongs to the last place saved before that hour ended. The hours before
 * the first save of a day belong to the place of the evening before, if that is where the day begins. Once someone said that
 * they left a place, no later hour belongs to it. A day at a place without any screen time counts too, or the average would be
 * too high.
 */
function screenByPlace(model: Model, by: 'area' | 'spot') {
  const { from, to } = model.period
  const perPlace = new Map<string, Map<DayKey, number>>()
  const saves = model.saves.filter(s => s.day >= addDays(from, -1) && s.day <= to && !s.photo)
  const savesOn = Map.groupBy(saves, s => s.day)
  const recordsOn = Map.groupBy(model.data.screen.filter(r => r.date >= from && r.date <= to && r.byHour), r => r.date)
  let next = 0
  for (const day of [...recordsOn.keys()].sort()) {
    const add = (place: string, seconds: number) => {
      const days = perPlace.get(place) ?? new Map<DayKey, number>()
      days.set(day, (days.get(day) ?? 0) + seconds)
      perPlace.set(place, days)
    }
    for (const save of savesOn.get(day) ?? []) add(save[by], 0)
    for (let h = 0; h < 24; h++) {
      const end = startOf(day) + (h + 1) * 60
      while (next < saves.length && saves[next]!.at < end) next++
      const last = saves[next - 1]
      const seconds = recordsOn.get(day)!.reduce((sum, r) => sum + r.byHour![h]!, 0)
      if (!last || !seconds || (end - last.at > LONGEST_GAP && !saves[next]?.left)) continue
      if (by === 'spot' && last.left && last.at <= end - 60) continue
      if (last.day === day || saves[next]?.[by] === last[by]) add(last[by], seconds)
    }
  }
  // A place where the phone was never used has no circle.
  return new Map([...perPlace].filter(([, days]) => [...days.values()].some(seconds => seconds > 0)))
}

/**
 * What to draw for the chosen kind of data, highest first. `close` is true when the map is zoomed in far enough
 * for single places. Some data is only known for a whole day, and then it stays with whole areas.
 */
export function mapBubbles(model: Model, layer: Layer, close: boolean): Bubble[] {
  const { data, period: p, lastDay, areas, areaOfDay, areaOfSave, spots, spotOf, steps, screen, lastPlaceDay } = model
  const until = lastPlaceIn(p, lastDay, lastPlaceDay)
  const inPeriod = data.points.filter(point => point.day >= p.from && point.day <= until)
  const hasHours = data.screen.some(r => r.byHour && r.date >= p.from && r.date <= p.to)
  const useSpots = close && (layer === 'time' || layer === 'photos' || (layer === 'screen' && hasHours))

  const placeOf = (key: string) => (useSpots ? spotOf : areaOfSave).get(key)!

  const visits = new Map<string, { days: Set<DayKey>; photos: number }>()
  for (const point of inPeriod) {
    const id = placeOf(point.key)
    const v = visits.get(id) ?? { days: new Set<DayKey>(), photos: 0 }
    v.days.add(point.day)
    if (point.source === 'photo') v.photos++
    visits.set(id, v)
  }

  /** The value for each place, with the number of days it is really based on. */
  const values = new Map<string, Pick<Bubble, 'value' | 'shown' | 'days' | 'few'>>()
  const average = (id: string, days: number[], middle: (v: number[]) => number, show: (v: number) => string) => {
    const value = middle(days)
    values.set(id, { value, shown: `${show(value)} a day`, days: days.length, few: days.length < FEW_DAYS })
  }
  const perArea = (series: DayValue[]) => Map.groupBy(series.filter(d => d.date >= p.from && d.date <= p.to && areaOfDay.has(d.date)), d => areaOfDay.get(d.date)!)

  if (layer === 'time') visits.forEach((v, id) => values.set(id, { value: v.days.size, shown: counted(v.days.size, 'day'), days: v.days.size, few: false }))
  if (layer === 'photos') visits.forEach((v, id) => v.photos && values.set(id, { value: v.photos, shown: counted(v.photos, 'photo'), days: v.days.size, few: false }))
  if (layer === 'steps') perArea(steps).forEach((days, id) => average(id, days.map(d => d.value), median, v => `${formatCount(v)} steps`))
  if (layer === 'screen' && hasHours) screenByPlace(model, useSpots ? 'spot' : 'area').forEach((days, id) => average(id, [...days.values()], mean, formatDuration))
  if (layer === 'screen' && !hasHours) perArea(screen).forEach((days, id) => average(id, days.map(d => d.value), mean, formatDuration))

  const places = useSpots ? spots : new Map(areas.map(a => [a.id, a]))
  const areaNamed = new Map(areas.map(a => [a.id, a.ownName]))
  return [...values].flatMap(([id, v]): Bubble[] => {
    const place = places.get(id)
    const visit = visits.get(id)
    if (!place || !visit) return []
    const { lat, lon, name, named } = place
    return [{ id, kind: useSpots ? 'spot' : 'area', lat, lon, name, named, ownName: areaNamed.get(id) ?? named, ...v, lastDay: [...visit.days].sort().at(-1)! }]
  }).sort((a, b) => b.value - a.value)
}

/** Every single place of all time, the ones with the most days first. */
export const allPlaces = (model: Model) => mapBubbles({ ...model, period: period('all', model.lastDay, model.daysWithData[0] ?? model.lastDay) }, 'time', true)
