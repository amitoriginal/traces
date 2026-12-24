import { formatDay, minutesOf } from '../data/dates'
import type { DayKey } from '../data/types'
import type { Model } from '../model'
import { formatCount, formatDuration } from '../ui/format'
import { lastPlaceIn, mean, median, type DayValue, type Range } from './daily'

export type Layer = 'time' | 'steps' | 'screen' | 'photos'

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

/** With fewer days than this, an average says little. */
const FEW_DAYS = 7

const daysText = (n: number) => `${formatCount(n)} ${n === 1 ? 'day' : 'days'}`

/** When someone was last there. A year only knows its own days, and they may have been there since. */
export const lastVisit = ({ lastDay }: Pick<Bubble, 'lastDay'>, range: Range) =>
  typeof range === 'string' && range !== 'all'
    ? `Last in ${range} on ${formatDay(lastDay, { day: 'numeric', month: 'short' })}`
    : `Last on ${formatDay(lastDay, { day: 'numeric', month: 'short', year: 'numeric' })}`

/** Adds up screen time where it happened: each hour belongs to the last place saved before that hour ended. */
function screenByPlace(model: Model, placeOf: (pointKey: string) => string) {
  const { from, to } = model.period
  const perPlace = new Map<string, Map<DayKey, number>>()
  const savesOn = Map.groupBy(model.data.points.filter(p => p.day >= from && p.day <= to && p.source !== 'photo'), p => p.day)
  const recordsOn = Map.groupBy(model.data.screen.filter(r => r.date >= from && r.date <= to && r.byHour), r => r.date)
  for (const [day, records] of recordsOn) {
    const saves = (savesOn.get(day) ?? []).map(p => ({ minute: minutesOf(p.time, p.source === 'track'), place: placeOf(p.key) })).sort((a, b) => a.minute - b.minute)
    for (let h = 0; h < 24; h++) {
      const place = saves.findLast(s => s.minute < (h + 1) * 60)?.place
      const seconds = records.reduce((sum, r) => sum + r.byHour![h], 0)
      if (!place || !seconds) continue
      const days = perPlace.get(place) ?? new Map<DayKey, number>()
      days.set(day, (days.get(day) ?? 0) + seconds)
      perPlace.set(place, days)
    }
  }
  return perPlace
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

  if (layer === 'time') visits.forEach((v, id) => values.set(id, { value: v.days.size, shown: daysText(v.days.size), days: v.days.size, few: false }))
  if (layer === 'photos') visits.forEach((v, id) => v.photos && values.set(id, { value: v.photos, shown: `${formatCount(v.photos)} ${v.photos === 1 ? 'photo' : 'photos'}`, days: v.days.size, few: false }))
  if (layer === 'steps') perArea(steps).forEach((days, id) => average(id, days.map(d => d.value), median, v => `${formatCount(v)} steps`))
  if (layer === 'screen' && hasHours) screenByPlace(model, placeOf).forEach((days, id) => average(id, [...days.values()], mean, formatDuration))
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
