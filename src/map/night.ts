import type { StyleSpecification } from 'maplibre-gl'

/** A color as hue in degrees, and saturation, lightness and opacity from 0 to 1. */
type Hsla = [hue: number, saturation: number, lightness: number, opacity: number]

const share = (text = '1') => (text.endsWith('%') ? parseFloat(text) / 100 : Number(text))

/** Reads the three ways in which map styles write colors. Any other text, such as "zoom", is none. */
function read(text: string): Hsla | undefined {
  const hsl = /^hsla?\(([^)]+)\)$/.exec(text)?.[1]?.split(/[\s,/]+/)
  if (hsl) return [parseFloat(hsl[0]!), share(hsl[1]), share(hsl[2]), share(hsl[3])]
  const rgb = /^rgba?\(([^)]+)\)$/.exec(text)?.[1]?.split(/[\s,/]+/)
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(text)?.[1]
  if (!rgb && !hex) return undefined
  const [r, g, b] = (rgb ? rgb.map(Number) : hex!.match(hex!.length === 3 ? /./g : /../g)!.map(part => parseInt(part.padStart(2, part), 16))).map(value => value / 255) as [number, number, number]
  const [most, least] = [Math.max(r, g, b), Math.min(r, g, b)]
  const [lightness, spread] = [(most + least) / 2, most - least]
  if (!spread) return [0, 0, lightness, share(rgb?.[3])]
  const hue = most === r ? (g - b) / spread : most === g ? (b - r) / spread + 2 : (r - g) / spread + 4
  return [(hue * 60 + 360) % 360, spread / (1 - Math.abs(2 * lightness - 1)), lightness, share(rgb?.[3])]
}

type Color = [hue: number, saturation: number, lightness: number]
type Turn = (...color: Color) => Color

/** The two that keep a color of their own. Deep enough that the app's own colors stand out from them, 3 to 1. */
const PARK: Color = [156, 0.4, 0.2]
const WATER: Color = [215, 0.54, 0.27]
/** Everything else is blue-gray. */
const HUE = 212

const isPark = (h: number, s: number) => s > 0.1 && h > 65 && h < 175
const isWater = (h: number, s: number) => s > 0.2 && h > 180 && h < 260

/** Land and buildings: the darker by day, the lighter at night. So buildings still stand out from the land. */
const area: Turn = (h, s, l) => (isPark(h, s) ? PARK : isWater(h, s) ? WATER : [HUE, 0.26, 0.24 + (1 - l) * 0.3])
/**
 * Streets are lighter than the land, and main roads, which are yellow and orange by day, the lightest. The edges of streets
 * lie between the two, because from afar the map draws small streets as edges only. Borders are dark by day, and light at night.
 */
const line: Turn = (h, s, l) => (isPark(h, s) || isWater(h, s) ? area(h, s, l) : [HUE, 0.18, l > 0.95 ? 0.42 : s > 0.8 ? (l < 0.8 ? 0.58 : 0.5) : l > 0.6 ? 0.34 : 0.6])
const words: Turn = (h, s, l) => [HUE, isWater(h, s) ? 0.7 : 0.25, 0.96 - l * 0.2]
/** The edge around words is as light as the land by day, and darker than it at night. */
const edge: Turn = () => [HUE, 0.3, 0.15]

const TURNS: Record<string, Turn> = {
  'background-color': area, 'fill-color': area, 'fill-outline-color': area, 'fill-extrusion-color': area,
  'line-color': line, 'text-color': words, 'text-halo-color': edge,
}
const byZoom = (far: number, much: number, near: number, more: number) => ['interpolate', ['linear'], ['zoom'], far, much, near, more]
/** Pictures can't be colored anew, only shown grayer and fainter: the relief from afar, and the patterns of wetland and squares. */
const RELIEF = { 'raster-brightness-max': 0.35, 'raster-saturation': -1, 'raster-opacity': byZoom(0, 0.15, 6, 0) }
const PATTERN = { 'fill-opacity': 0.06 }
/** The names of streets have no edge by day. At night they are light on light streets, so they need one. */
const EDGE = { 'text-halo-color': '#fff', 'text-halo-width': 1 }
/** By day, parks, woods and meadows shine through more or less. In dark colors the faint ones could not be told from the land. */
const GREEN = { 'fill-opacity': byZoom(7, 0.3, 11, 0.85) }

/** A color can stand deep inside a rule, such as one that changes it with the zoom. */
function turned(value: unknown, turn: Turn): unknown {
  if (Array.isArray(value)) return value.map(part => turned(part, turn))
  const color = typeof value === 'string' && read(value)
  if (!color) return value
  const [hue, saturation, lightness, opacity] = color
  const [h, s, l] = turn(hue, saturation, lightness)
  return `hsla(${h}, ${(s * 100).toFixed(1)}%, ${(l * 100).toFixed(1)}%, ${opacity})`
}

/**
 * The street map for dark mode: the same map in dark colors. OpenFreeMap has a dark style of its own, but its
 * streets and names are faint, and it has no buildings in 3D. This one asks the map service for nothing else, and works by the kind of layer, so
 * it goes on working when a layer is added there.
 */
export function atNight(style: StyleSpecification): StyleSpecification {
  const layers = style.layers.map(layer => {
    const day: Record<string, unknown> = { ...(layer.paint && 'text-color' in layer.paint && EDGE), ...layer.paint }
    const night = Object.fromEntries(Object.entries(day).map(([key, value]) => [key, TURNS[key] ? turned(value, TURNS[key]) : value]))
    const fill = typeof day['fill-color'] === 'string' && read(day['fill-color'])
    return { ...layer, paint: { ...night, ...(layer.type === 'raster' && RELIEF), ...('fill-pattern' in day && PATTERN), ...(fill && isPark(fill[0], fill[1]) && GREEN) } }
  })
  return { ...style, layers: layers as StyleSpecification['layers'] }
}
