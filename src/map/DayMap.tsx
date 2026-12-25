import type { Feature, FeatureCollection } from 'geojson'
import { Marker } from 'maplibre-gl'
import { useEffect, useMemo, useRef } from 'react'
import { distanceKm } from '../data/parse'
import { placeAt, type DayStory, type RoutePoint } from '../stats/day'
import { MapFrame } from './MapFrame'
import { together } from './together'
import { boundsOf, draw, useBaseMap, type Position } from './useBaseMap'

const CLOSEST = 15
/** How close a tap on stops shown as one may zoom: as close as the map goes, so even stops a few steps apart come apart. */
const APART = 18
/** Between a name and the edge of the map, in px. */
const MARGIN = 4
const at = (p: { lat: number; lon: number }) => [p.lon, p.lat]
const collection = (features: Feature[]): FeatureCollection => ({ type: 'FeatureCollection', features })
const line = (route: RoutePoint[]) => collection(route.length > 1 ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: route.map(at) } }] : [])

/** What the map needs of a day, or of a whole trip, whose days run on in one line of time. */
export type MapStory = Pick<DayStory, 'day' | 'route' | 'stops'>

/** The saves of a day or a trip in order. The line joins them; it is not the exact way that was taken. */
export default function DayMap({ story, minute, focus, fine = false }: { story: MapStory; minute: number; focus?: Position; fine?: boolean }) {
  const { day, route, stops } = story
  const base = useBaseMap(route, { closest: CLOSEST, scrollable: true })
  const { view, theme, fit, flyTo } = base
  const fitted = useRef<string>(undefined)
  const visited = useRef<Position>(undefined)
  const focused = useRef<{ day: string; at: Position }>(undefined)
  const now = useRef<Marker>(null)
  // Places visited twice keep one marker, with the number of the first visit.
  const places = useMemo(() => stops.filter((s, i) => stops.findIndex(other => other.spot.id === s.spot.id) === i), [stops])

  useEffect(() => {
    if (!view) return
    draw(view, 'route', line(route), [{ type: 'line', paint: { 'line-color': theme.axis, 'line-width': fine ? 2 : 3 }, layout: { 'line-cap': 'round', 'line-join': 'round' } } as never])
    // A light edge keeps the route readable on top of colored streets.
    const round = { 'line-cap': 'round', 'line-join': 'round' }
    draw(view, 'walked', line([]), [
      { type: 'line', paint: { 'line-color': '#ffffff', 'line-width': fine ? 5 : 8 }, layout: round } as never,
      { type: 'line', paint: { 'line-color': theme.places, 'line-width': fine ? 2.5 : 5 }, layout: round } as never,
    ])
    draw(view, 'photos', collection(route.filter(p => p.photo).map((p): Feature => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: at(p) } }))), [
      { type: 'circle', paint: { 'circle-color': theme.photos, 'circle-radius': 6, 'circle-stroke-color': theme.surface, 'circle-stroke-width': 2 } } as never,
    ])
    // The day is read again after any change, such as a new name. Only a different route moves the map.
    const extent = `${day}: ${route.length} places in ${boundsOf(route)}`
    if (fitted.current !== extent) fit(route, 0)
    fitted.current = extent

    const markers = places.map(({ spot, lat, lon }, i) => {
      const element = document.createElement('div')
      element.className = 'stop-marker'
      const number = document.createElement('b')
      number.textContent = String(i + 1)
      const name = document.createElement('span')
      name.textContent = spot.named ? spot.name : ''
      const more = document.createElement('span')
      more.className = 'more'
      // The spaces aren't drawn between flex items, but screen readers and Voice Control read "1 Home +2" with them.
      element.append(number, ' ', name, ' ', more)
      const marker = new Marker({ element, anchor: 'left', offset: [-11, 0] }).setLngLat([lon, lat]).addTo(view)
      const shows = spot.named ? `${i + 1} ${spot.name}` : String(i + 1)
      return { marker, element, more, lat, lon, shows, width: 0, height: 0, wider: [0, 0] as [number, number] }
    })

    // Sizes are read for all markers together, so the page is laid out three times and not three times for each marker.
    const measure = () => {
      for (const m of markers) m.more.textContent = ''
      for (const m of markers) {
        m.width = m.element.offsetWidth
        m.height = m.element.offsetHeight
      }
      for (const [k, count] of ['+9', '+99'].entries()) {
        for (const m of markers) m.more.textContent = count
        for (const m of markers) m.wider[k] = m.element.offsetWidth - m.width
      }
      for (const m of markers) m.more.textContent = ''
    }

    // On a day with a journey the map shows both cities, and one city's stops would lie on top of each other. Markers
    // that would cover one another show as one, which says how many more are there and zooms in on them at a tap. The
    // place last tapped in the day's list goes first, so it stays in sight with its own name.
    let shownWith = markers.map((_, i) => i)
    const arrange = () => {
      if (!markers[0]) return
      if (!markers[0].width) measure()
      const room = view.getContainer().clientWidth - MARGIN
      const footprints = markers.map(m => {
        const { x, y } = view.project([m.lon, m.lat])
        // A name that would run out of the picture on the right stands on the left of its number, if there is room.
        const toLeft = x - 11 + m.width > room && x + 11 - m.width >= MARGIN
        m.element.classList.toggle('to-left', toLeft)
        return { x: toLeft ? x + 11 - m.width : x - 11, y, width: m.width, height: m.height, wider: m.wider, toLeft }
      })
      const target = focused.current?.day === day ? focused.current.at : undefined
      const away = (i: number) => (target ? distanceKm(markers[i]!.lat, markers[i]!.lon, target.lat, target.lon) : i)
      const first = markers.reduce((best, _, i) => (away(i) < away(best) ? i : best), 0)
      const result = together(footprints, [first, ...markers.map((_, i) => i).filter(i => i !== first)])
      shownWith = result.shownWith
      for (const [i, m] of markers.entries()) {
        const hidden = result.shownWith[i] !== i
        if ((m.element.style.visibility === 'hidden') !== hidden) m.element.style.visibility = hidden ? 'hidden' : ''
        const others = hidden ? 0 : result.more[i]!
        const more = others ? `+${others}` : ''
        if (m.more.textContent === more) continue
        m.more.textContent = more
        m.element.classList.toggle('group', others > 0)
        if (others) {
          m.element.setAttribute('role', 'button')
          // It starts with what is written on it, so Voice Control finds it by those words.
          m.element.setAttribute('aria-label', `${m.shows} ${more}, zoom in on these ${others + 1} places`)
          m.element.tabIndex = 0
        } else {
          m.element.removeAttribute('role')
          m.element.removeAttribute('aria-label')
          m.element.removeAttribute('tabindex')
        }
      }
    }
    const zoomIn = (event: Event) => {
      const i = markers.findIndex(m => m.element === event.currentTarget)
      if (!markers[i]?.more.textContent) return
      if (event instanceof KeyboardEvent && event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      fit(markers.filter((_, k) => shownWith[k] === i), 600, 0, APART)
    }
    for (const m of markers) {
      m.element.addEventListener('click', zoomIn)
      m.element.addEventListener('keydown', zoomIn)
    }
    arrange()
    view.on('move', arrange)
    return () => {
      view.off('move', arrange)
      for (const m of markers) m.marker.remove()
    }
  }, [view, theme, day, route, places, fit, fine])

  useEffect(() => {
    if (!view) return
    draw(view, 'walked', line(route.filter(p => p.minute <= minute)), [])
    const here = placeAt(route, minute)
    if (!here) {
      now.current?.remove()
      return
    }
    if (!now.current) {
      const element = document.createElement('div')
      element.className = 'now-marker'
      now.current = new Marker({ element })
    }
    now.current.setLngLat([here.lon, here.lat]).addTo(view)
  }, [view, theme, route, minute])

  useEffect(() => {
    // Once for each tap, and not again when the map is replaced.
    if (!view || !focus || visited.current === focus) return
    visited.current = focus
    focused.current = { day, at: focus }
    flyTo(focus, CLOSEST + 0.5)
  }, [view, focus, flyTo, day])

  return <MapFrame base={base} />
}
