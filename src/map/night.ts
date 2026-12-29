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

type Turn = (saturation: number, lightness: number) => [saturation: number, lightness: number]

/** Land, water and buildings: the lighter by day, the darker at night, with only a hint of their color. */
const area: Turn = (s, l) => [s * 0.4, 0.075 + (1 - l) * 0.38]
/** Streets are light by day and stand out from the land. So they do at night. Borders are dark by day, and light at night. */
const line: Turn = (s, l) => [s * 0.3, l > 0.6 ? l * 0.37 : (1 - l) * 0.75]
const words: Turn = (s, l) => [s * 0.6, 0.94 - l * 0.45]
/** The edge around words is as light as the land by day, and as dark at night. */
const edge: Turn = s => [s * 0.4, 0.07]

const TURNS: Record<string, Turn> = {
  'background-color': area, 'fill-color': area, 'fill-outline-color': area, 'fill-extrusion-color': area,
  'line-color': line, 'text-color': words, 'text-halo-color': edge,
}
/** Pictures can't be colored anew, only shown darker or fainter: the relief from afar, and the patterns of wetland and squares. */
const PICTURES = { raster: { 'raster-brightness-max': 0.35, 'raster-saturation': -0.4 }, 'fill-pattern': { 'fill-opacity': 0.06 } }

/** A color can stand deep inside a rule, such as one that changes it with the zoom. */
function turned(value: unknown, turn: Turn): unknown {
  if (Array.isArray(value)) return value.map(part => turned(part, turn))
  const color = typeof value === 'string' && read(value)
  if (!color) return value
  const [hue, saturation, lightness, opacity] = color
  const [s, l] = turn(saturation, lightness)
  return `hsla(${hue.toFixed()}, ${(s * 100).toFixed(1)}%, ${(l * 100).toFixed(1)}%, ${opacity})`
}

/**
 * The street map for dark mode: the same map in dark colors. OpenFreeMap has a dark style of its own, but its
 * streets and names are faint, and it has no buildings in 3D. This one asks the map service for nothing else, and works by the kind of layer, so
 * it goes on working when a layer is added there.
 */
export function atNight(style: StyleSpecification): StyleSpecification {
  const layers = style.layers.map(layer => {
    const paint = Object.entries(layer.paint ?? {}).map(([key, value]) => [key, TURNS[key] ? turned(value, TURNS[key]) : value] as const)
    return { ...layer, paint: { ...Object.fromEntries(paint), ...(layer.type === 'raster' && PICTURES.raster), ...(layer.paint && 'fill-pattern' in layer.paint && PICTURES['fill-pattern']) } }
  })
  return { ...style, layers: layers as StyleSpecification['layers'] }
}
