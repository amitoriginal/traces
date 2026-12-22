import type { FeatureCollection } from 'geojson'
import { addProtocol, AttributionControl, LngLatBounds, Map as MapView, ScaleControl, setWorkerUrl, type GeoJSONSource, type LayerSpecification, type MapOptions, type StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { useCallback, useEffect, useRef, useState } from 'react'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import worldUrl from 'world-atlas/countries-50m.json?url'
import { useTheme, type Theme } from '../charts/theme'
import { useSetting } from '../data/settings'
import { BEND, bendUnderGlass } from './bend'
import { forFlatMap } from './world'

setWorkerUrl(workerUrl)

/** The only outside address this app may contact, and only while the street map is switched on (see vite.config.ts). */
const STREETS_HOST = 'https://tiles.openfreemap.org/'
const STREETS_URL = `${STREETS_HOST}styles/liberty`
const STREETS_TIMEOUT = 8000
/** Free space around the places, when the map moves to show them. */
const EDGE = 44
/**
 * The credits show at first and fold into a small button after this time, or at the first touch, click or scroll on the
 * map. OpenStreetMap's rules name five seconds. The owner chose one second on 21 December 2026, knowing that.
 */
const CREDITS_TIME = 1000

/**
 * The map library loads tiles in a background worker, which the page's security rule does not cover. With an
 * address type of its own, the request comes back to the page, where that rule does apply.
 */
const VIA_PAGE = 'via-page'
addProtocol(VIA_PAGE, async ({ url }, { signal }) => {
  const address = url.slice(VIA_PAGE.length + 3)
  if (!address.startsWith(STREETS_HOST)) throw new Error('Only the street map may be contacted')
  const response = await fetch(address, { signal, redirect: 'error', referrerPolicy: 'no-referrer' })
  if (!response.ok) throw new Error(`Street map answered ${response.status}`)
  return { data: await response.arrayBuffer() }
})

export interface Position { lat: number; lon: number }

let world: Promise<FeatureCollection> | undefined

/** Country outlines that ship with the app. */
function loadWorld() {
  world ??= fetch(worldUrl)
    .then(response => response.json())
    .then((topology: Topology<{ countries: GeometryCollection }>) => forFlatMap(feature(topology, topology.objects.countries) as FeatureCollection))
  world.catch(() => (world = undefined))
  return world
}

/** The outlines are rough: close up they can put a coastal city in the sea. So they fade out before that shows. */
const fade = (far: unknown, near: unknown) => ['interpolate', ['linear'], ['zoom'], 7.5, far, 9, near] as never

const outlineStyle = (theme: Theme, countries: FeatureCollection): StyleSpecification => ({
  version: 8,
  sources: { world: { type: 'geojson', data: countries } },
  layers: [
    { id: 'water', type: 'background', paint: { 'background-color': fade(theme.water, theme.land) } },
    { id: 'land', type: 'fill', source: 'world', paint: { 'fill-color': theme.land, 'fill-opacity': fade(1, 0) } },
    { id: 'borders', type: 'line', source: 'world', paint: { 'line-color': theme.border, 'line-width': 0.8, 'line-opacity': fade(1, 0) } },
  ],
})

/**
 * The credits on the map: only the two its data needs. OpenFreeMap calls its own name optional, and it is named in the
 * Data tab, next to the street map switch.
 */
const CREDITS = '<a href="https://www.openmaptiles.org/" target="_blank">© OpenMapTiles</a> <a href="https://www.openstreetmap.org/copyright" target="_blank">© OpenStreetMap</a>'

async function streetStyle(): Promise<StyleSpecification> {
  // Always asks the server. A remembered copy would hide that there is no connection, and leave the map empty.
  const response = await fetch(STREETS_URL, { cache: 'no-cache', signal: AbortSignal.timeout(STREETS_TIMEOUT) })
  if (!response.ok) throw new Error(`Street map answered ${response.status}`)
  const style: StyleSpecification = await response.json()
  // Credits written into the style win over the longer ones the tiles bring along.
  for (const source of Object.values(style.sources)) if (source.type === 'vector') source.attribution = CREDITS
  return style
}

export const boundsOf = (places: Position[]) => places.reduce((box, p) => box.extend([p.lon, p.lat]), new LngLatBounds())

/** How much of the map is covered by the controls above it and by the panel below it. */
export function covered(map: HTMLElement) {
  const box = map.getBoundingClientRect()
  const stage = map.closest('.stage')
  const parts = (names: string) => [...stage?.querySelectorAll(names) ?? []].map(part => part.getBoundingClientRect())
  return {
    top: Math.max(0, ...parts('.stage-top, .map-buttons > :not(.round)').map(part => part.bottom - box.top)),
    bottom: Math.max(0, ...parts('.stage-panel, .map-notice').map(part => box.bottom - part.top)),
  }
}

/** Looks straight down from afar and tilts while coming closer, so buildings stand up where they are drawn. */
const tiltAt = (zoom: number) => Math.round(Math.min(1, Math.max(0, (zoom - 9.5) / 3.5)) * 55)

export interface BaseMap {
  box: React.RefObject<HTMLDivElement | null>
  /** The map once it can be drawn on. A new one is made when the colors or the kind of map change. */
  view: MapView | undefined
  theme: Theme
  message: string | undefined
  /** Whether streets are really shown: switched on, and the map service answered. */
  streets: boolean
  unavailable: boolean
  /** Asks the street map again after it did not answer. */
  retry: () => void
  /** Moves the map to show all places. `below` is free space for what stands under the lowest one, such as its name. */
  fit: (places: Position[], duration: number, below?: number, nearest?: number) => void
  flyTo: (place: Position, zoom: number) => void
  /** Moves the map just enough that a place does not hide behind the controls or the panel. */
  reveal: (place: Position) => void
}

interface BaseMapOptions {
  /** How far the map may zoom in by itself. */
  closest: number
  /** Leaves one finger to the page, so a swipe on the map scrolls on. Two fingers move the map. */
  scrollable?: boolean
}

export function useBaseMap(places: Position[], { closest, scrollable = false }: BaseMapOptions): BaseMap {
  const box = useRef<HTMLDivElement>(null)
  const theme = useTheme()
  const wanted = useSetting('streets')
  const flat = useSetting('flat')
  const [view, setView] = useState<MapView>()
  const [state, setState] = useState<'opening' | 'outlines' | 'streets' | 'unavailable' | 'failed'>('opening')
  const start = useRef(places)
  const tilted = useRef(false)
  const tiltedByHand = useRef(false)
  const camera = useRef<Pick<MapOptions, 'center' | 'zoom' | 'bearing' | 'pitch'>>(undefined)
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => setAttempt(n => n + 1), [])

  useEffect(() => {
    start.current = places
  }, [places])

  useEffect(() => {
    if (wanted === undefined) return
    let closed = false
    let map: MapView | undefined
    let ready = false
    let credits: ReturnType<typeof setTimeout> | undefined
    let unlisten: (() => void) | undefined
    const open = async () => {
      const streets = wanted ? await streetStyle().catch(error => {
        console.warn('The street map did not answer, so outlines are shown', error)
        return undefined
      }) : undefined
      const style = streets ?? outlineStyle(theme, await loadWorld())
      if (closed || !box.current) return
      map = new MapView({
        container: box.current,
        style,
        // A map that replaces another one, such as when streets are turned on, stays at the same place.
        ...(camera.current ?? (start.current.length ? { bounds: boundsOf(start.current), fitBoundsOptions: { padding: 48, maxZoom: closest } } : {})),
        minZoom: -0.6, // Low enough to fit the whole world on a phone.
        maxZoom: 18,
        maxPitch: 70,
        renderWorldCopies: false,
        attributionControl: false,
        cooperativeGestures: scrollable,
        transformRequest: (url, type) => (type === 'Tile' ? { url: `${VIA_PAGE}://${url}` } : { url }),
      })
      if (streets) map.addControl(new AttributionControl({ compact: true }), 'bottom-right')
      map.addControl(new ScaleControl({ maxWidth: 80 }), 'bottom-left')
      const opened = map
      // Also when the phone took the graphics memory away in the background, and the map starts its drawing again.
      map.on('style.load', () => { if (!opened.getLayer(BEND)) opened.addLayer(bendUnderGlass()) })
      // Does not wait for the streets themselves, so the person's own places show at once on a slow connection.
      map.once('style.load', () => {
        if (closed) return
        ready = true
        setState(streets ? 'streets' : wanted ? 'unavailable' : 'outlines')
        setView(opened)
      })
      const container = opened.getContainer()
      const fold = () => container.querySelector('.maplibregl-compact-show')?.classList.remove('maplibregl-compact-show')
      // A tap on the credits' own button opens and closes them, so it is left to that button.
      const touched = (event: Event) => { if (!(event.target as Element | null)?.closest?.('.maplibregl-ctrl-attrib')) fold() }
      container.addEventListener('pointerdown', touched)
      container.addEventListener('wheel', touched, { passive: true })
      // The time counts from when the credits appear, which is when the map's data has said who made it.
      const appear = new MutationObserver(() => {
        if (!container.querySelector('.maplibregl-compact-show')) return
        appear.disconnect()
        credits = setTimeout(fold, CREDITS_TIME)
      })
      appear.observe(container, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] })
      unlisten = () => {
        appear.disconnect()
        container.removeEventListener('pointerdown', touched)
        container.removeEventListener('wheel', touched)
      }
    }
    open().catch(error => {
      console.error('The map could not start', error)
      if (!closed) setState('failed')
    })
    return () => {
      closed = true
      clearTimeout(credits)
      unlisten?.()
      if (map && ready) camera.current = { center: map.getCenter(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() }
      setView(undefined)
      map?.remove()
    }
  }, [theme, closest, scrollable, wanted, attempt])

  useEffect(() => {
    if (state !== 'unavailable') return
    addEventListener('online', retry)
    return () => removeEventListener('online', retry)
  }, [state, retry])

  const in3D = state === 'streets' && flat === false
  useEffect(() => {
    tilted.current = in3D
    tiltedByHand.current = false
    if (!view) return
    const settle = () => view.easeTo({ pitch: in3D ? tiltAt(view.getZoom()) : 0, ...(in3D ? {} : { bearing: 0 }), duration: 400 })
    settle()
    // Only follows zooming by hand. Other moves set the tilt themselves, and a tilt chosen by hand stays.
    const zoomed = (event: { originalEvent?: unknown }) => {
      if (in3D && event.originalEvent && !tiltedByHand.current) settle()
    }
    const pitched = (event: { originalEvent?: unknown }) => {
      if (event.originalEvent) tiltedByHand.current = true
    }
    view.on('zoomend', zoomed)
    view.on('pitchstart', pitched)
    const turning = [view.dragRotate, view.touchPitch] as const
    turning.forEach(t => (in3D ? t.enable() : t.disable()))
    if (in3D) view.touchZoomRotate.enableRotation()
    else view.touchZoomRotate.disableRotation()
    return () => {
      view.off('zoomend', zoomed)
      view.off('pitchstart', pitched)
    }
  }, [view, in3D])

  const fit = useCallback((targets: Position[], duration: number, below = 0, nearest = closest) => {
    if (!view || !targets.length) return
    const { top, bottom } = covered(view.getContainer())
    // With little room left, a smaller margin is better than places that are not shown at all.
    const edge = Math.max(0, Math.min(EDGE, (view.getContainer().clientHeight - top - bottom - below) / 4))
    const target = view.cameraForBounds(boundsOf(targets), { padding: { top: top + edge, bottom: bottom + below + edge, left: EDGE, right: EDGE }, maxZoom: nearest, bearing: view.getBearing() })
    if (target?.zoom === undefined) return
    tiltedByHand.current = false
    // A tilted view shows less at the bottom and sides, so it steps back a little.
    const pitch = tilted.current ? tiltAt(target.zoom) : 0
    view.easeTo({ center: target.center, zoom: target.zoom - (pitch / 55) * 0.45, pitch, duration })
  }, [view, closest])

  const flyTo = useCallback((place: Position, zoom: number) => {
    if (!view) return
    tiltedByHand.current = false
    const to = Math.max(view.getZoom(), zoom)
    const { top, bottom } = covered(view.getContainer())
    view.flyTo({ center: [place.lon, place.lat], zoom: to, pitch: tilted.current ? tiltAt(to) : 0, offset: [0, (top - bottom) / 2], duration: 900 })
  }, [view])

  const reveal = useCallback((place: Position) => {
    if (!view) return
    const { top, bottom } = covered(view.getContainer())
    const { y } = view.project([place.lon, place.lat])
    const [first, last] = [top + EDGE, view.getContainer().clientHeight - bottom - EDGE]
    const past = y > last ? y - last : Math.min(0, y - first)
    if (past) view.panBy([0, past], { duration: 300 })
  }, [view])

  return {
    box, view, theme, fit, flyTo, reveal, retry,
    streets: Boolean(view) && state === 'streets',
    unavailable: Boolean(view) && state === 'unavailable',
    message: state === 'failed' ? 'The map could not start here.' : view ? undefined : 'Opening the map…',
  }
}

/** Puts features on the map, or replaces them when they are already there. */
export function draw(view: MapView, id: string, data: FeatureCollection, layers: Omit<LayerSpecification, 'id' | 'source'>[]) {
  const source = view.getSource<GeoJSONSource>(id)
  if (source) {
    source.setData(data)
    return
  }
  view.addSource(id, { type: 'geojson', data })
  layers.forEach((layer, i) => view.addLayer({ ...layer, id: `${id}-${i}`, source: id } as LayerSpecification, view.getLayer(BEND) && BEND))
}
