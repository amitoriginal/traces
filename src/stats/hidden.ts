import { distanceKm } from '../data/parse'
import type { DayKey, Hidden } from '../data/types'
import type { Model } from '../model'
import { AREA_KM, type Area } from './areas'
import { SPOT_KM, type Spot } from './spots'

type HiddenPlace = Extract<Hidden, { kind: unknown }>

function closest<T extends { lat: number; lon: number }>(places: Iterable<T>, { lat, lon }: HiddenPlace, within: number): T | undefined {
  let best: T | undefined
  let bestKm = within
  for (const place of places) {
    const km = distanceKm(place.lat, place.lon, lat, lon)
    if (km <= bestKm) [best, bestKm] = [place, km]
  }
  return best
}

/**
 * The area or the single place that a hidden one is today. Only its position is kept, as with names, because the middle of
 * an area moves a little with every loaded file. It is the closest one and not everything around it: a café can be next
 * door to home, and hiding it must not hide every day at home.
 */
export const hiddenArea = (areas: Area[], hidden: HiddenPlace) => (hidden.kind === 'area' ? closest(areas, hidden, AREA_KM) : undefined)
export const hiddenSpot = (spots: Map<string, Spot>, hidden: HiddenPlace) => (hidden.kind === 'spot' ? closest(spots.values(), hidden, SPOT_KM) : undefined)

/** Everything that was hidden, found again among what is loaded now. The days at a place are the ones that the Map counts. */
export function hiddenNow({ data, areas, spots, areaOfSave, spotOf }: Pick<Model, 'data' | 'areas' | 'spots' | 'areaOfSave' | 'spotOf'>) {
  const places = data.hidden.filter(h => 'kind' in h)
  const hiddenAreas = places.flatMap(h => hiddenArea(areas, h) ?? [])
  const hiddenSpots = new Set(places.flatMap(h => hiddenSpot(spots, h)?.id ?? []))
  const areaIds = new Set(hiddenAreas.map(a => a.id))
  const days = new Set<DayKey>()
  if (places.length) for (const p of data.points) if (areaIds.has(areaOfSave.get(p.key)!) || hiddenSpots.has(spotOf.get(p.key)!)) days.add(p.day)
  return {
    areas: hiddenAreas,
    spots: hiddenSpots,
    isDay: (day: DayKey) => days.has(day) || data.hidden.some(h => 'from' in h && day >= h.from && day <= h.to),
  }
}
