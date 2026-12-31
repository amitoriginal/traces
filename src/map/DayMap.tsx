import { Marker, type Map as MapView, type MapMouseEvent } from 'maplibre-gl'
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { distanceKm } from '../data/parse'
import { placeAt, type DayStory, type RoutePoint, type Stop } from '../stats/day'
import type { Camera } from '../stats/mapData'
import { ignoreSecondTap } from '../ui/doubleTap'
import { useKept } from '../ui/kept'
import { dotUnder } from './dots'
import { MapFrame } from './MapFrame'
import { together } from './together'
import { boundsOf, cameraOf, collection, draw, drawPhotos, hasSize, useBaseMap, type Position } from './useBaseMap'

const CLOSEST = 15
/** How close a tap on stops shown as one may zoom: as close as the map goes, so even stops a few steps apart come apart. */
const APART = 18
/** Between a name and the edge of the map, in px. */
const MARGIN = 4
const at = (p: { lat: number; lon: number }) => [p.lon, p.lat]
const line = (route: RoutePoint[]) => collection(route.length > 1 ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: route.map(at) } }] : [])

/** What the map needs of a day, or of a whole trip, whose days run on in one line of time. */
export type MapStory = Pick<DayStory, 'day' | 'route' | 'stops' | 'photoStops'>

interface DayMapProps {
  story: MapStory
  minute: number
  focus?: Position
  fine?: boolean
  /** The place that is open. That makes the panel below the map taller. */
  open?: string
  /** A tap on the number of a place, or on a photo that was taken there. */
  onStop: (stop: Stop) => void
}

/** The saves of a day or a trip in order. The line joins them; it is not the exact way that was taken. */
export default function DayMap({ story, minute, focus, fine = false, open, onStop }: DayMapProps) {
  const { day, route, stops, photoStops } = story
  const extent = useMemo(() => `${day}: ${route.length} places in ${boundsOf(route)}`, [day, route])
  // Whoever comes back from the page for a name, or from any other one, sees the part of the map that they had moved to.
  const [seen, setSeen] = useKept<{ extent: string; camera: Camera } | undefined>('part of the route', undefined)
  const [left] = useState(seen?.extent === extent ? seen : undefined)
  const base = useBaseMap(route, { closest: CLOSEST, scrollable: true, left: left?.camera })
  const { view, theme, fit, flyTo, reveal } = base
  const fitted = useRef(left?.extent)
  const visited = useRef<Position>(undefined)
  const focused = useRef<{ day: string; at: Position }>(undefined)
  const now = useRef<Marker>(null)
  const numbers = useRef<{ element: HTMLElement; id: string }[]>([])
  /** Whether someone looks at a part of the map. Until then, it shows the whole day. */
  const moved = useRef(left !== undefined)
  // Places visited twice keep one marker, with the number of the first visit.
  const places = useMemo(() => stops.filter((s, i) => stops.findIndex(other => other.spot.id === s.spot.id) === i), [stops])
  /** One dot for each photo. */
  const dots = useMemo(() => photoStops.flatMap(stop => stop.photos.map(at => ({ ...at, stop }))), [photoStops])
  /** The photo that was tapped last, unless a number was tapped after it. */
  const tapped = useRef<(typeof dots)[number]>(undefined)

  /** Marks the number whose place is open. One that stands for several places zooms in instead, so nothing says it is pressed. */
  const mark = useEffectEvent(() => {
    for (const { element, id } of numbers.current) {
      element.classList.toggle('open', id === open)
      if (element.classList.contains('group')) element.removeAttribute('aria-pressed')
      else element.setAttribute('aria-pressed', String(id === open))
    }
  })
  const choose = useEffectEvent((stop: Stop, dot?: (typeof dots)[number]) => {
    tapped.current = dot
    onStop(stop)
  })
  const remember = useEffectEvent((view: MapView) => { if (moved.current && hasSize(view)) setSeen({ extent, camera: cameraOf(view) }) })

  useEffect(() => {
    if (!view) return
    draw(view, 'route', line(route), [{ type: 'line', paint: { 'line-color': theme.axis, 'line-width': fine ? 2 : 3 }, layout: { 'line-cap': 'round', 'line-join': 'round' } } as never])
    // A light edge keeps the route readable on top of colored streets.
    const round = { 'line-cap': 'round', 'line-join': 'round' }
    draw(view, 'walked', line([]), [
      { type: 'line', paint: { 'line-color': '#ffffff', 'line-width': fine ? 5 : 8 }, layout: round } as never,
      { type: 'line', paint: { 'line-color': theme.places, 'line-width': fine ? 2.5 : 5 }, layout: round } as never,
    ])
    // The photos of the open place get a ring, as its number would.
    draw(view, 'open photos', collection([]), [{ type: 'circle', paint: { 'circle-color': theme.ink, 'circle-radius': 11 } } as never])
    drawPhotos(view, theme, dots)
    // The day is read again after any change, such as a new name. Only a different route moves the map.
    if (fitted.current !== extent) {
      fit(route, 0)
      moved.current = false
    }
    fitted.current = extent

    const markers = places.map(({ spot, lat, lon }, i) => {
      const element = document.createElement('button')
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
      // It starts with what is written on it, so Voice Control finds it by those words.
      element.setAttribute('aria-label', `${i + 1} ${spot.name}`)
      return { marker, element, more, lat, lon, shows, name: `${i + 1} ${spot.name}`, width: 0, height: 0, wider: [0, 0] as [number, number] }
    })
    numbers.current = markers.map(({ element }, i) => ({ element, id: places[i]!.spot.id }))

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
    // place that was tapped last, here or in the day's list, goes first, so it stays in sight with its own name.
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
      let isNew = false
      for (const [i, m] of markers.entries()) {
        const hidden = result.shownWith[i] !== i
        if ((m.element.style.visibility === 'hidden') !== hidden) m.element.style.visibility = hidden ? 'hidden' : ''
        const others = hidden ? 0 : result.more[i]!
        const more = others ? `+${others}` : ''
        if (m.more.textContent === more) continue
        isNew = true
        m.more.textContent = more
        m.element.classList.toggle('group', others > 0)
        m.element.setAttribute('aria-label', others ? `${m.shows} ${more}, zoom in on these ${others + 1} places` : m.name)
      }
      if (isNew) mark()
    }
    // Touch areas are larger than the numbers and can cover a neighbor, so the one nearest to the finger wins. Chrome names no
    // position for a key, and then it is the one that was pressed.
    const under = ({ clientX, clientY, detail, currentTarget }: MouseEvent) => {
      if (!detail) return { i: markers.findIndex(m => m.element === currentTarget), gap: 0 }
      const away = markers.map(({ element }) => {
        if (element.style.visibility) return Infinity
        const { left, right, top, bottom } = element.getBoundingClientRect()
        return Math.hypot(Math.max(left - clientX, clientX - right, 0), Math.max(top - clientY, clientY - bottom, 0))
      })
      const gap = Math.min(...away)
      return { i: away.indexOf(gap), gap }
    }
    const photoUnder = ({ clientX, clientY }: MouseEvent) => {
      const { left, top } = view.getContainer().getBoundingClientRect()
      return dotUnder(dots.map(({ lat, lon, stop }) => ({ ...view.project([lon, lat]), place: stop.spot.id })), { x: clientX - left, y: clientY - top })
    }
    /** Whether the map came as close as a tap brings it. Tilted, it steps back from there by up to 0.45 (`fit`). */
    const isClosest = () => view.getZoom() > APART - 0.5
    /** Opens the place of a photo. Where photos of several places lie on each other, they come apart first. */
    const pressPhoto = ({ index, others }: NonNullable<ReturnType<typeof photoUnder>>) => {
      const dot = dots[index]!
      if (!others.length || isClosest()) return choose(dot.stop, dot)
      moved.current = true
      fit([dot, ...others.map(i => dots[i]!)], 600, 0, APART)
    }
    const press = (event: MouseEvent) => {
      // The map would take it for a tap on a photo below.
      event.stopPropagation()
      // It would close the place again. A key is pressed on purpose, and the next one can be on another number.
      if (event.detail) ignoreSecondTap()
      const { i, gap } = under(event)
      const photo = event.detail ? photoUnder(event) : undefined
      if (photo && photo.gap < gap) return pressPhoto(photo)
      // Several places in one spot come apart when the map comes closer. As close as it goes, the first of them opens.
      if (!markers[i]!.more.textContent || isClosest()) return choose(places[i]!)
      moved.current = true
      fit(markers.filter((_, k) => shownWith[k] === i), 600, 0, APART)
    }
    for (const m of markers) m.element.addEventListener('click', press)
    const pressMap = ({ originalEvent }: MapMouseEvent) => {
      const photo = photoUnder(originalEvent)
      if (!photo) return
      ignoreSecondTap()
      pressPhoto(photo)
    }
    view.on('click', pressMap)
    arrange()
    mark()
    view.on('move', arrange)
    const byHand = (event: { originalEvent?: unknown }) => { if (event.originalEvent) moved.current = true }
    view.on('movestart', byHand)
    const rest = () => remember(view)
    view.on('moveend', rest)
    return () => {
      view.off('click', pressMap)
      view.off('move', arrange)
      view.off('movestart', byHand)
      view.off('moveend', rest)
      for (const m of markers) m.marker.remove()
    }
  }, [view, theme, day, extent, route, places, dots, fit, fine])

  useEffect(() => {
    if (!view) return
    const hasNumber = places.some(p => p.spot.id === open)
    draw(view, 'open photos', collection(dots.filter(d => !hasNumber && d.stop.spot.id === open).map(d => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: at(d) } }))), [])
  }, [view, theme, open, places, dots])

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
    moved.current = true
    flyTo(focus, CLOSEST + 0.5)
  }, [view, focus, flyTo, day])

  useEffect(() => {
    mark()
    const stop = places.find(p => p.spot.id === open)
    if (stop) focused.current = { day, at: stop }
    const photo = tapped.current?.stop.spot.id === open ? tapped.current : undefined
    // The panel below has just grown or shrunk. Everything stays in sight, or at least what was opened once someone moved the map.
    if (!moved.current) fit(route, 300)
    else if (photo ?? stop) reveal((photo ?? stop)!)
  }, [open, places, route, day, fit, reveal])

  return <MapFrame base={base} />
}
