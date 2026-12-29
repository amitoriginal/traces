import type { StyleSpecification } from 'maplibre-gl'
import { describe, expect, it } from 'vitest'
import { atNight } from '../src/map/night'

const style = (...layers: object[]) => ({ version: 8, sources: {}, layers: [...layers, { id: 'signs', type: 'symbol' }] }) as unknown as StyleSpecification
/** What a kind of layer looks like at night, with this color by day. */
const paint = (type: string, paint: object) => atNight(style({ id: 'it', type, paint })).layers[0]!.paint as Record<string, unknown>
const lightness = (color: unknown) => Number(/ ([\d.]+)%, [\d.]+\)$/.exec(String(color))![1])

describe('the street map at night', () => {
  it('has the same colors, however they are written', () => {
    const [short, ...others] = ['#fff', '#ffffff', 'rgb(255, 255, 255)', 'rgba(255,255,255,1)', 'hsl(0, 0%, 100%)', 'hsla(0,0%,100%,1)'].map(color => paint('background', { 'background-color': color })['background-color'])
    expect(short).toBe('hsla(0, 0.0%, 7.5%, 1)')
    expect(new Set(others)).toEqual(new Set([short]))
  })

  it('keeps the hue and what shines through', () => {
    expect(paint('fill', { 'fill-color': 'rgba(0, 0, 255, 0.4)' })['fill-color']).toMatch(/^hsla\(240, .*, 0\.4\)$/)
    expect(paint('fill', { 'fill-color': '#d8e8c8' })['fill-color']).toMatch(/^hsla\(90, /)
    expect(paint('fill', { 'fill-color': 'hsla(35,57%,88%,0.49)' })['fill-color']).toMatch(/^hsla\(35, .*, 0\.49\)$/)
  })

  it('has light names on dark land, and streets between the two', () => {
    const land = lightness(paint('background', { 'background-color': '#f8f4f0' })['background-color'])
    const building = lightness(paint('fill-extrusion', { 'fill-extrusion-color': 'hsl(35,8%,85%)' })['fill-extrusion-color'])
    const street = lightness(paint('line', { 'line-color': '#fff' })['line-color'])
    const { 'text-color': name, 'text-halo-color': edge } = paint('symbol', { 'text-color': '#000', 'text-halo-color': '#fff' })
    expect(land).toBeLessThan(building)
    expect(building).toBeLessThan(street - 15)
    expect(street).toBeLessThan(lightness(name) - 40)
    expect(lightness(edge)).toBeLessThan(10)
    // The gray names of small streets too.
    expect(lightness(paint('symbol', { 'text-color': '#666' })['text-color'])).toBeGreaterThan(70)
  })

  it('turns a color inside a rule, and leaves the rule and all other values as they are', () => {
    const width = ['interpolate', ['linear'], ['zoom'], 5, 0, 7, 1]
    expect(paint('line', { 'line-color': ['interpolate', ['linear'], ['zoom'], 5, '#000000', 6, '#ffffff'], 'line-width': width })).toEqual({
      'line-color': ['interpolate', ['linear'], ['zoom'], 5, 'hsla(0, 0.0%, 75.0%, 1)', 6, 'hsla(0, 0.0%, 37.0%, 1)'],
      'line-width': width,
    })
  })

  it('shows pictures darker or fainter', () => {
    expect(paint('raster', { 'raster-opacity': 0.6 })).toEqual({ 'raster-opacity': 0.6, 'raster-brightness-max': 0.35, 'raster-saturation': -0.4 })
    expect(paint('fill', { 'fill-pattern': 'wetland', 'fill-opacity': 0.8 })).toEqual({ 'fill-pattern': 'wetland', 'fill-opacity': 0.06 })
  })

  it('leaves the style by day as it was', () => {
    const day = style({ id: 'land', type: 'background', paint: { 'background-color': '#f8f4f0' } })
    const before = structuredClone(day)
    atNight(day)
    expect(day).toEqual(before)
  })
})
