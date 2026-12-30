import { readFileSync } from 'node:fs'
import type { StyleSpecification } from 'maplibre-gl'
import { describe, expect, it } from 'vitest'
import { atNight } from '../src/map/night'

const style = (...layers: object[]) => ({ version: 8, sources: {}, layers: [...layers, { id: 'signs', type: 'symbol' }] }) as unknown as StyleSpecification
/** What a kind of layer looks like at night, with this color by day. */
const paint = (type: string, paint: object) => atNight(style({ id: 'it', type, paint })).layers[0]!.paint as Record<string, unknown>
const parts = (color: unknown) => /^hsla\((\d+), ([\d.]+)%, ([\d.]+)%, ([\d.]+)\)$/.exec(String(color))!.slice(1).map(Number) as [number, number, number, number]
const lightness = (color: unknown) => parts(color)[2]
const land = paint('background', { 'background-color': '#f8f4f0' })['background-color']
const fill = (color: string) => paint('fill', { 'fill-color': color })['fill-color']
const street = (color: string) => paint('line', { 'line-color': color })['line-color']

/** How bright a color looks, written as "hsla(…)" or "#rrggbb", as the web's guidelines for contrast measure it. */
const bright = (color: unknown) => {
  const hex = String(color).match(/[\da-f]{2}/g)
  const [h, s, l] = String(color).startsWith('#') ? [0, 0, 0] : parts(color).map((value, i) => (i ? value / 100 : value)) as [number, number, number]
  const [r, g, b] = [0, 8, 4].map((n, i) => {
    const at = (n + h / 30) % 12
    const value = String(color).startsWith('#') ? parseInt(hex![i]!, 16) / 255 : l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(at - 3, 9 - at, 1))
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const contrast = (one: unknown, other: unknown) => {
  const [low, high] = [bright(one), bright(other)].sort((a, b) => a - b) as [number, number]
  return (high + 0.05) / (low + 0.05)
}

describe('the street map at night', () => {
  it('has the same colors, however they are written', () => {
    const [short, ...others] = ['#fff', '#ffffff', 'rgb(255, 255, 255)', 'rgba(255,255,255,1)', 'hsl(0, 0%, 100%)', 'hsla(0,0%,100%,1)'].map(color => paint('background', { 'background-color': color })['background-color'])
    expect(short).toBe('hsla(212, 26.0%, 24.0%, 1)')
    expect(new Set(others)).toEqual(new Set([short]))
  })

  it('has blue-gray land, blue water and green parks, and keeps what shines through', () => {
    expect(parts(land)[0]).toBe(212)
    for (const water of ['rgb(158,189,255)', '#a0c8f0']) expect(fill(water)).toBe('hsla(215, 54.0%, 27.0%, 1)')
    for (const park of ['#d8e8c8', 'rgba(176, 213, 154, 1)', 'hsl(75,37%,81%)', '#DEE3CD']) expect(fill(park)).toBe('hsla(156, 40.0%, 20.0%, 1)')
    // Rivers from afar are lines, and have the color of lakes.
    expect(street('#a0c8f0')).toBe(fill('#a0c8f0'))
    expect(fill('hsla(35,57%,88%,0.49)')).toMatch(/^hsla\(212, .*, 0\.49\)$/)
    expect(fill('rgba(0, 0, 255, 0.4)')).toMatch(/^hsla\(215, .*, 0\.4\)$/)
  })

  it('has light names, streets lighter than the land, and main roads the lightest', () => {
    const building = paint('fill-extrusion', { 'fill-extrusion-color': 'hsl(35,8%,85%)' })['fill-extrusion-color']
    const [edge, small, main, motorway] = ['#cfcdca', '#fff', '#fea', '#fc8'].map(color => lightness(street(color))) as [number, number, number, number]
    expect(street('#e9ac77')).toBe(street('#cfcdca'))
    const order = [lightness(land), lightness(building), edge, small, main, motorway]
    expect(order).toEqual([...order].sort((a, b) => a - b))
    expect(new Set(order).size).toBe(6)
    // Black by day, the gray of small streets, the brown of footpaths, and the blue of lakes and stations.
    for (const color of ['#000', '#666', 'hsl(30,23%,62%)', '#495e91', '#2e5a80']) {
      const { 'text-color': name, 'text-halo-color': around } = paint('symbol', { 'text-color': color, 'text-halo-color': '#fff' })
      for (const ground of [land, building, around, fill('#d8e8c8'), fill('#a0c8f0')]) expect(contrast(name, ground), color).toBeGreaterThan(4.5)
    }
  })

  it('gives names an edge that have none by day, and leaves the others theirs', () => {
    expect(paint('symbol', { 'text-color': '#666' })).toMatchObject({ 'text-halo-color': 'hsla(212, 30.0%, 15.0%, 1)', 'text-halo-width': 1 })
    expect(paint('symbol', { 'text-color': '#666', 'text-halo-color': 'rgba(255,255,255,0.7)', 'text-halo-width': 1.5 })).toMatchObject({ 'text-halo-color': 'hsla(212, 30.0%, 15.0%, 0.7)', 'text-halo-width': 1.5 })
    expect(paint('symbol', { 'icon-opacity': 0.5 })).toEqual({ 'icon-opacity': 0.5 })
  })

  it('lets the colors of places, steps, screen time and photos stand out from land, parks and water', () => {
    const dark = readFileSync('src/styles.css', 'utf8').split('@media (prefers-color-scheme: dark)')[1]!
    for (const name of ['places', 'steps', 'screen', 'photos']) {
      const color = new RegExp(`--${name}: (#[\\da-f]{6});`).exec(dark)![1]
      for (const ground of [land, fill('#d8e8c8'), fill('#a0c8f0')]) expect(contrast(color, ground), name).toBeGreaterThanOrEqual(3)
    }
  })

  it('turns a color inside a rule, and leaves the rule and all other values as they are', () => {
    const width = ['interpolate', ['linear'], ['zoom'], 5, 0, 7, 1]
    expect(paint('line', { 'line-color': ['interpolate', ['linear'], ['zoom'], 5, '#000000', 6, '#ffffff'], 'line-width': width })).toEqual({
      'line-color': ['interpolate', ['linear'], ['zoom'], 5, 'hsla(212, 18.0%, 60.0%, 1)', 6, 'hsla(212, 18.0%, 42.0%, 1)'],
      'line-width': width,
    })
  })

  it('shows pictures grayer and fainter, and every wood and meadow as clearly as a park', () => {
    expect(paint('raster', { 'raster-opacity': 0.6 })).toMatchObject({ 'raster-saturation': -1, 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 0, 0.15, 6, 0] })
    expect(paint('fill', { 'fill-pattern': 'wetland', 'fill-opacity': 0.8 })).toEqual({ 'fill-pattern': 'wetland', 'fill-opacity': 0.06 })
    const [meadow, park] = [{ 'fill-color': 'rgba(176, 213, 154, 1)', 'fill-opacity': 0.3 }, { 'fill-color': '#d8e8c8', 'fill-opacity': 0.7 }].map(day => paint('fill', day))
    expect(meadow).toEqual(park)
    expect(paint('fill', { 'fill-color': '#a0c8f0', 'fill-opacity': 0.7 })['fill-opacity']).toBe(0.7)
  })

  it('leaves the style by day as it was', () => {
    const day = style({ id: 'land', type: 'background', paint: { 'background-color': '#f8f4f0' } })
    const before = structuredClone(day)
    atNight(day)
    expect(day).toEqual(before)
  })
})
