import { Marker, type Map as MapView } from 'maplibre-gl'
import { useEffect, useEffectEvent, useRef } from 'react'
import type { Bubble, MapWindow } from '../stats/mapData'
import { DOUBLE_TAP, ignoreSecondTap } from '../ui/doubleTap'
import { MapFrame } from './MapFrame'
import { placeNames, type Box } from './names'
import { usePin } from './pin'
import { cameraOf, covered, drawPhotos, hasSize, useBaseMap, type Position } from './useBaseMap'

/** From this zoom on, a city no longer fits on the screen, so single places are more useful than whole areas. */
const CLOSE_ZOOM = 8.5
const CLOSEST = 11
const [SMALLEST, LARGEST] = [18, 64]
/** Between a name and the edge of the screen. */
const MARGIN = 6
/** The scale changes its width while zooming, but never takes more than this. */
const SCALE_WIDTH = 92
/** A name that moves further than this has changed sides, and fades in there. */
const JUMP = 12
/** The height of a name, which grows with the text size of the phone. */
const nameHeight = () => 1.2 * parseFloat(getComputedStyle(document.documentElement).fontSize)

interface DataMapProps {
  bubbles: Bubble[]
  /** All areas of the chosen period. The map moves to show them when they change. */
  areas: (Position & { id: string })[]
  color: string
  chosen?: string
  /** Whether the form of the chosen place is open, which makes the panel below the map taller. */
  isNaming?: boolean
  /** Whether something stands below the map all the time. When that changes, the same places need to fit into another height. */
  hasPanel?: boolean
  /** The part that was on screen when someone left this map. It stays there until the areas change. */
  left?: MapWindow
  focus?: { lat: number; lon: number }
  /** How far the map zooms in on a single one of them. */
  closest?: number
  /** Whether a pin stands in the middle, to choose any spot by moving the map. `onMove` tells where it is. */
  hasPin?: boolean
  photos?: Position[]
  onChoose: (bubble: Bubble) => void
  /** A tap beside every circle. */
  onLeave?: () => void
  onMove: (window: MapWindow) => void
}

/** Circles whose area shows the value, so twice the value looks twice as large. */
export default function DataMap({ bubbles, areas, color, chosen, isNaming = false, hasPanel = false, left, focus, closest = CLOSEST, hasPin = false, photos, onChoose, onLeave, onMove }: DataMapProps) {
  const base = useBaseMap(areas, { closest, left: left?.camera })
  const { view, theme, streets, fit, flyTo, reveal } = base
  const { pin, read } = usePin(view)
  const report = useEffectEvent((view: MapView) => {
    const b = view.getBounds()
    onMove({ close: view.getZoom() >= CLOSE_ZOOM, west: b.getWest(), south: b.getSouth(), east: b.getEast(), north: b.getNorth(), camera: cameraOf(view), ...(hasPin && { pin: read(view) }) })
  })
  const choose = useEffectEvent(onChoose)
  /** Until it is clear that a tap beside the circles wasn't the first one of a double tap. */
  const leaving = useRef<ReturnType<typeof setTimeout>>(undefined)
  const leave = useEffectEvent(() => onLeave?.())
  const extent = `${hasPanel} ${areas.map(a => a.id).sort().join()}`
  const fitted = useRef(left && extent)
  const visited = useRef<Position>(undefined)
  const revealed = useRef<string>(undefined)

  useEffect(() => {
    if (!view) return
    const moved = () => { if (hasSize(view)) report(view) }
    moved()
    view.on('moveend', moved)
    // The circles keep their taps to themselves, so this is one beside them. A double tap zooms in, and that closes nothing.
    const stay = () => clearTimeout(leaving.current)
    const beside = () => {
      stay()
      leaving.current = setTimeout(leave, DOUBLE_TAP)
    }
    view.on('click', beside)
    view.on('zoomstart', stay)
    return () => {
      stay()
      view.off('moveend', moved)
      view.off('click', beside)
      view.off('zoomstart', stay)
    }
  }, [view])

  useEffect(() => {
    if (!view || !areas.length || fitted.current === extent) return
    // The first time too, because the period can change while the map is still opening.
    fit(areas, fitted.current === undefined ? 0 : 400, nameHeight())
    fitted.current = extent
  }, [view, areas, extent, fit])

  useEffect(() => {
    if (!view) return
    const top = Math.max(...bubbles.map(b => b.value), 1)
    const elements: HTMLElement[] = []
    const names: { name: HTMLElement; i: number; place?: { x: number; y: number } }[] = []
    const radii: number[] = []
    // Touch areas are larger than small circles and can cover a neighbor. The circle seen under the finger wins, and
    // the topmost of several.
    const under = ({ clientX, clientY }: MouseEvent) => {
      const at = elements.findLastIndex(e => {
        const box = e.getBoundingClientRect()
        return Math.hypot(clientX - (box.x + box.width / 2), clientY - (box.y + box.height / 2)) <= box.width / 2
      })
      return at < 0 ? undefined : at
    }
    // Largest first, so small circles lie on top and can always be tapped.
    const markers = bubbles.map((bubble, i) => {
      const size = Math.max(SMALLEST, LARGEST * Math.sqrt(bubble.value / top))
      radii.push(size / 2)
      const element = document.createElement('button')
      element.className = `bubble${bubble.id === chosen ? ' chosen' : ''}`
      element.style.cssText = `width:${size}px;height:${size}px;--bubble:${color};z-index:${i + 1}`
      element.setAttribute('aria-label', `${bubble.name}: ${bubble.shown}`)
      element.setAttribute('aria-pressed', String(bubble.id === chosen))
      // The street map already writes the names of cities, but it does not know the person's own names.
      if (bubble.ownName || (i < 8 && bubble.kind === 'area' && !streets)) {
        const name = document.createElement('span')
        name.textContent = bubble.name
        element.append(name)
        names.push({ name, i })
      }
      element.addEventListener('click', event => {
        event.stopPropagation()
        const tapped = bubbles[under(event) ?? i]
        if (!tapped) return
        clearTimeout(leaving.current)
        if (event.detail) ignoreSecondTap()
        choose(tapped)
      })
      elements.push(element)
      return new Marker({ element }).setLngLat([bubble.lon, bubble.lat]).addTo(view)
    })
    // The chosen place keeps its name in any case, and then the largest ones.
    names.sort((a, b) => Number(bubbles[b.i]!.id === chosen) - Number(bubbles[a.i]!.id === chosen))
    const sizes = names.map(({ name }) => ({ width: name.offsetWidth, height: name.offsetHeight }))
    let room: Box
    let floating: Box[]
    let arranged = false
    const measure = () => {
      const map = view.getContainer()
      const { top, bottom } = covered(map)
      room = { left: MARGIN, right: map.clientWidth - MARGIN, top, bottom: map.clientHeight - bottom }
      const box = map.getBoundingClientRect()
      floating = [...map.querySelectorAll('.maplibregl-ctrl')].map(control => {
        const part = control.getBoundingClientRect()
        const [left, top] = [part.left - box.left, part.top - box.top]
        const width = control.classList.contains('maplibregl-ctrl-scale') ? SCALE_WIDTH : part.width
        return { left, right: left + width, top, bottom: top + part.height }
      })
    }
    const arrange = () => {
      const circles = bubbles.map((b, i) => {
        const { x, y } = view.project([b.lon, b.lat])
        return { x, y, radius: radii[i]! }
      })
      const places = placeNames(names.map((n, i) => ({ circle: circles[n.i]!, ...sizes[i]!, wanted: bubbles[n.i]!.ownName || bubbles[n.i]!.id === chosen })), circles, room, floating)
      names.forEach((n, i) => {
        const [before, place] = [n.place, places[i]]
        n.place = place
        n.name.hidden = !place
        if (!place) return
        n.name.style.translate = `${Math.round(place.x)}px ${Math.round(place.y)}px`
        if (arranged && (!before || Math.hypot(place.x - before.x, place.y - before.y) > JUMP)) n.name.animate({ opacity: [0, 1] }, 180)
      })
      arranged = true
    }
    measure()
    arrange()
    view.on('movestart', measure)
    view.on('move', arrange)
    return () => {
      view.off('movestart', measure)
      view.off('move', arrange)
      markers.forEach(m => m.remove())
    }
  }, [view, streets, bubbles, color, chosen])

  useEffect(() => {
    // The panel grows with the details of a place, and must not cover the circle they belong to. Opened again later, it can
    // have moved.
    if (!chosen) revealed.current = undefined
    const place = bubbles.find(b => b.id === chosen), panel = `${chosen} ${isNaming}`
    if (!view || !place || revealed.current === panel) return
    revealed.current = panel
    reveal(place)
  }, [view, bubbles, chosen, isNaming, reveal])

  useEffect(() => {
    // Once for each tap, and not again when the map is replaced.
    if (!view || !focus || visited.current === focus) return
    visited.current = focus
    flyTo(focus, closest)
  }, [view, focus, flyTo, closest])

  useEffect(() => { if (view && photos) drawPhotos(view, theme, photos) }, [view, theme, photos])

  return <MapFrame base={base}>{hasPin && <div ref={pin} className="map-pin" aria-hidden="true"><svg viewBox="0 0 32 42"><path d="M16 1.500C8 1.500 1.500 8 1.500 16 1.500 26.500 16 40.500 16 40.500S30.500 26.500 30.500 16C30.500 8 24 1.500 16 1.500z" /><circle cx="16" cy="16" r="5" /></svg></div>}</MapFrame>
}
