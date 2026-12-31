import type { FeatureCollection, Position } from 'geojson'

const TURN = 360
/** Longitude and latitude on a flat map of the world that is 1 wide and 1 high. The poles would lie infinitely far away. */
const flatX = (lon: number) => lon / TURN
const flatY = (lat: number) => {
  const phi = (Math.max(-85, Math.min(85, lat)) * Math.PI) / 180
  return 0.5 - Math.log(Math.tan(Math.PI / 4 + phi / 2)) / (2 * Math.PI)
}
const latOf = (y: number) => ((2 * Math.atan(Math.exp((0.5 - y) * 2 * Math.PI)) - Math.PI / 2) * 180) / Math.PI

/** So many degrees fit from left to right at least, so there is a coast on most of them, and no square says much. */
const LEAST_WIDE = 36

export interface Fit {
  /** Where a place lies, in the unit of the size. */
  place: (lat: number, lon: number) => { x: number; y: number }
  /** What lies at a spot of the map. */
  at: (x: number, y: number) => { lat: number; lon: number }
}

/** A map of this size with all of the places on it, and free space around them. A trip across the Pacific doesn't go around the world. */
export function fitMap(places: { lat: number; lon: number }[], { width, height, edge }: { width: number; height: number; edge: number }): Fit {
  const lons = places.map(p => p.lon).sort((a, b) => a - b)
  // The widest stretch without any place lies outside of the map.
  const starts = lons.map((lon, i) => ({ lon, gap: lon - (i ? lons[i - 1]! : lons.at(-1)! - TURN) }))
  const west = starts.reduce((widest, s) => (s.gap > widest.gap ? s : widest)).lon
  const near = (lon: number) => (lon < west ? lon + TURN : lon)
  const [xs, ys] = [places.map(p => flatX(near(p.lon))), places.map(p => flatY(p.lat))]
  const middle = (all: number[]) => (Math.min(...all) + Math.max(...all)) / 2
  const span = (all: number[]) => Math.max(...all) - Math.min(...all) || Number.EPSILON
  const scale = Math.min((width - 2 * edge) / span(xs), (height - 2 * edge) / span(ys), width / flatX(LEAST_WIDE))
  const left = width / 2 - middle(xs) * scale
  const top = height / 2 - middle(ys) * scale
  return {
    place: (lat, lon) => ({ x: left + flatX(near(lon)) * scale, y: top + flatY(lat) * scale }),
    at: (x, y) => ({ lat: latOf((y - top) / scale), lon: ((x - left) / scale) * TURN }),
  }
}

/** Whether a line to the east crosses the ring an odd number of times. */
const isInside = (ring: Position[], lon: number, lat: number) => {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [[x1, y1], [x2, y2]] = [ring[i] as [number, number], ring[j] as [number, number]]
    if (y1 > lat !== y2 > lat && lon < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) inside = !inside
  }
  return inside
}

/**
 * Which squares of a map are land, row by row. All countries count as one, and no border is drawn: where one runs is disputed
 * in many places, and this map is for others.
 */
export function landCells(world: FeatureCollection, at: Fit['at'], columns: number, rows: number): { x: number; y: number }[] {
  const lands = world.features.flatMap(({ geometry: g }) => (g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : [])).map(rings => {
    const [outline] = rings as [Position[]]
    let [west, east, south, north] = [Infinity, -Infinity, Infinity, -Infinity]
    for (const [lon, lat] of outline as [number, number][]) {
      west = Math.min(west, lon)
      east = Math.max(east, lon)
      south = Math.min(south, lat)
      north = Math.max(north, lat)
    }
    return { rings, west, east, south, north }
  })
  const isLand = (lat: number, lon: number) => lands.some(({ rings, west, east, south, north }) => (
    // The world repeats to both sides, for places on both sides of where its map ends.
    lat >= south && lat <= north && [-2, -1, 0, 1, 2].some(turn => {
      const there = lon + turn * TURN
      return there >= west && there <= east && rings.filter(ring => isInside(ring, there, lat)).length % 2 === 1
    })
  ))
  return Array.from({ length: columns * rows }, (_, i) => ({ x: i % columns, y: Math.floor(i / columns) })).filter(({ x, y }) => {
    const { lat, lon } = at(x + 0.5, y + 0.5)
    return isLand(lat, lon)
  })
}
