import type { Feature, FeatureCollection } from 'geojson'
import { addProtocol, AttributionControl, LngLat, LngLatBounds, Map as MapView, ScaleControl, setWorkerUrl, type GeoJSONSource, type LayerSpecification, type MapOptions, type StyleSpecification } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { feature } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import worldUrl from 'world-atlas/countries-50m.json?url'
import { useTheme, type Theme } from '../charts/theme'
import { useSetting } from '../data/settings'
import type { Camera } from '../stats/mapData'
import { BEND, bendUnderGlass } from './bend'
import { atNight } from './night'
import { forFlatMap } from './world'

setWorkerUrl(workerUrl)

/** The only outside address this app may contact, and only while the street map is switched on (see vite.config.ts). */
const STREETS_HOST = 'https://tiles.openfreemap.org/'
const STREETS_URL = `${STREETS_HOST}styles/liberty`
const STREETS_TIMEOUT = 8000
/** For the first piece of the street map. Many are on their way at once, so on a weak connection none of them is early. */
const TILES_TIMEOUT = 30_000
/** On a train the connection is often there but answers nothing. After this long, outlines show with the person's places. */
const PATIENCE = 1500
/** A phone that took the graphics away gives them back within a moment. After this long, a new map asks for its own. */
const GRAPHICS_TIMEOUT = 3000
/** How far a map zooms. The first is low enough to fit the whole world on a phone. */
const [FARTHEST, CLOSEST] = [-0.6, 18]
/** Free space around the places, when the map moves to show them. */
const EDGE = 44
/**
 * The credits show at first and fold into a small button after this time, or at the first touch, click or scroll on the
 * map. OpenStreetMap's rules name five seconds. The owner chose one second on 21 December 2026, knowing that.
 */
const CREDITS_TIME = 1000

/**
 * The map library loads its data in a background worker, which the page's security rule does not cover. With an address
 * type of its own, every request comes back to the page, where that rule does apply. An altered map can name any server.
 */
const VIA_PAGE = 'via-page'
addProtocol(VIA_PAGE, async ({ url, type }, { signal }) => {
  const address = url.slice(VIA_PAGE.length + 3)
  if (!address.startsWith(STREETS_HOST)) throw new Error('Only the street map may be contacted')
  const response = await fetch(address, { signal, redirect: 'error', referrerPolicy: 'no-referrer' })
  if (!response.ok) throw new Error(`Street map answered ${response.status}`)
  return { data: type === 'json' ? await response.json() : await response.arrayBuffer() }
})

export interface Position { lat: number; lon: number }

export const collection = (features: Feature[]): FeatureCollection => ({ type: 'FeatureCollection', features })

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
 * settings, next to the street map switch.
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

/**
 * Runs something once the app was on the screen for so long. In the background a phone gets no answers and no graphics, so
 * the time starts again when someone comes back.
 */
function afterWatching(time: number, run: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined
  const stop = () => {
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', start)
  }
  const start = () => {
    clearTimeout(timer)
    if (!document.hidden) timer = setTimeout(() => { stop(); run() }, time)
  }
  document.addEventListener('visibilitychange', start)
  start()
  return stop
}

const within = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value))

export const boundsOf = (places: Position[]) => places.reduce((box, p) => box.extend([p.lon, p.lat]), new LngLatBounds())

/** How much of the map is covered by the controls above it and by the panel below it. Without one, it fades out there. */
export function covered(map: HTMLElement) {
  const box = map.getBoundingClientRect()
  const stage = map.closest('.stage')
  const parts = (names: string) => [...stage?.querySelectorAll(names) ?? []].map(part => part.getBoundingClientRect())
  return {
    top: Math.max(0, ...parts('.stage-top, .map-buttons > :not(.round)').map(part => part.bottom - box.top)),
    bottom: Math.max(stage ? parseFloat(getComputedStyle(stage).getPropertyValue('--fade-out')) : 0, ...parts('.stage-panel, .map-notice').map(part => box.bottom - part.top)),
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
  /** Where someone left the map who comes back to it. Without it, the map begins with all places. */
  left?: Camera
}

export const cameraOf = (map: MapView): Camera => ({ center: map.getCenter().toArray(), zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() })

export function useBaseMap(places: Position[], { closest, scrollable = false, left }: BaseMapOptions): BaseMap {
  const box = useRef<HTMLDivElement>(null)
  const staysLight = useSetting('lightMap')
  const theme = useTheme(staysLight)
  const wanted = useSetting('streets')
  const flat = useSetting('flat')
  const [view, setView] = useState<MapView>()
  /** `waiting`: outlines show for now, because the street map hasn't answered yet. */
  const [state, setState] = useState<'opening' | 'waiting' | 'outlines' | 'streets' | 'unavailable' | 'failed'>('opening')
  /** How the next map begins: with streets that came late, or without them, because they never came. Otherwise it asks. */
  const beginning = useRef<StyleSpecification | 'without streets'>(undefined)
  const tilted = useRef(false)
  const tiltedByHand = useRef(false)
  const camera = useRef(left)
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => setAttempt(n => n + 1), [])

  // A map that replaces another one, such as when streets are turned on, stays at the same place.
  const startsAt = useEffectEvent((): Partial<MapOptions> => camera.current ?? (places.length ? { bounds: boundsOf(places), fitBoundsOptions: { padding: 48, maxZoom: closest } } : {}))

  /** Without waiting for both, a map would open and give way to another one at once. */
  const isKnown = wanted !== undefined && staysLight !== undefined
  useEffect(() => {
    if (!isKnown) return
    let closed = false
    let map: MapView | undefined
    let ready = false
    let credits: ReturnType<typeof setTimeout> | undefined
    /** End the waiting for the first piece of the street map, and for graphics that the phone took away. */
    let noTiles: (() => void) | undefined
    let noGraphics: (() => void) | undefined
    let unlisten: (() => void) | undefined
    const startAgain = (how: StyleSpecification | 'without streets') => {
      if (closed) return
      beginning.current = how
      retry()
    }
    const open = async () => {
      const how = beginning.current
      beginning.current = undefined
      const asked = !wanted || how === 'without streets' ? undefined : how ? Promise.resolve(how) : streetStyle().catch(error => {
        console.warn('The street map did not answer, so outlines are shown', error)
        return undefined
      })
      const answer = await Promise.race([asked, new Promise<'late'>(tell => { setTimeout(tell, PATIENCE, 'late') })])
      const isLate = answer === 'late'
      const streets = isLate ? undefined : answer
      const style = streets ? (theme.dark ? atNight(streets) : streets) : outlineStyle(theme, await loadWorld())
      if (closed || !box.current) return
      map = new MapView({
        container: box.current,
        style,
        ...startsAt(),
        minZoom: FARTHEST,
        maxZoom: CLOSEST,
        // By itself, the library zooms in until the world is as high as the map. Then a third of it is out of sight, and with
        // it a trip to the other side.
        transformConstrain: ({ lng, lat }, zoom) => ({ center: new LngLat(within(lng, -180, 180), within(lat, -85, 85)), zoom: within(zoom, FARTHEST, CLOSEST) }),
        maxPitch: 70,
        renderWorldCopies: false,
        attributionControl: false,
        cooperativeGestures: scrollable,
        transformRequest: url => ({ url: `${VIA_PAGE}://${url}` }),
      })
      if (streets) map.addControl(new AttributionControl({ compact: true }), 'bottom-right')
      map.addControl(new ScaleControl({ maxWidth: 80 }), 'bottom-left')
      const opened = map
      // Comes when the map can be drawn on, and again when the phone took the graphics away in the background and gave them back.
      // It doesn't wait for the streets themselves, so the person's own places show at once on a slow connection.
      map.on('style.load', () => {
        if (closed) return
        noGraphics?.()
        if (!opened.getLayer(BEND)) opened.addLayer(bendUnderGlass())
        ready = true
        setState(now => (isLate ? (now === 'unavailable' ? now : 'waiting') : streets ? 'streets' : wanted ? 'unavailable' : 'outlines'))
        setView(opened)
      })
      // Nothing may be drawn until the graphics are back, or it would be all that is left of the map (see `draw`).
      map.on('webglcontextlost', () => {
        if (closed) return
        setView(undefined)
        noGraphics?.()
        noGraphics = afterWatching(GRAPHICS_TIMEOUT, retry)
      })
      if (isLate) void asked?.then(late => { if (late) startAgain(late); else if (!closed) setState('unavailable') })
      if (streets) {
        // The style can come through and the streets not. An empty map would say nothing about it.
        let [arrived, missed] = [false, false]
        const isStreets = (id?: string) => id !== undefined && opened.getSource(id)?.type === 'vector'
        const giveUp = () => { if (!arrived) startAgain('without streets') }
        map.on('sourcedata', event => { if (isStreets(event.sourceId) && event.tile?.state === 'loaded') arrived = true })
        map.on('error', event => {
          console.warn('The street map', event.error)
          if (isStreets((event as { sourceId?: string }).sourceId)) missed = true
        })
        map.on('idle', () => { if (missed) giveUp() })
        noTiles = afterWatching(TILES_TIMEOUT, giveUp)
      }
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
      noTiles?.()
      noGraphics?.()
      unlisten?.()
      if (map && ready) camera.current = cameraOf(map)
      setView(undefined)
      map?.remove()
    }
  }, [theme, closest, scrollable, isKnown, wanted, attempt, retry])

  useEffect(() => {
    if (state !== 'unavailable') return
    addEventListener('online', retry)
    return () => removeEventListener('online', retry)
  }, [state, retry])

  // The notice without a connection makes room for itself, and the library learns later that the map grew with it. A map that
  // isn't fitted, because someone comes back to it, stood too high until then and jumped. On a busy phone that took a second.
  useEffect(() => void view?.resize(), [view, state])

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
    // The library learns a moment later that its room has grown, such as for a panel with more lines.
    view.resize()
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
    const move = () => {
      // As in `fit`: with a taller panel the map gets taller too, and the library would only learn that after this.
      view.resize()
      const { top, bottom } = covered(view.getContainer())
      const { y } = view.project([place.lon, place.lat])
      const [first, last] = [top + EDGE, view.getContainer().clientHeight - bottom - EDGE]
      const past = y > last ? y - last : Math.min(0, y - first)
      if (past) view.panBy([0, past], { duration: 300 })
    }
    // The map can be on its way to that very place, as when places are named one after the other. Moving it now would stop
    // it halfway, and the place would stay out of sight.
    if (view.isMoving()) view.once('moveend', move)
    else move()
  }, [view])

  return {
    box, view, theme, fit, flyTo, reveal, retry,
    streets: Boolean(view) && state === 'streets',
    unavailable: Boolean(view) && state === 'unavailable',
    message: state === 'failed' ? 'The map could not be shown.' : view ? undefined : 'Opening the map…',
  }
}

/** A page that closes takes the size of its map away first. The map reports that as a move, but without a size it shows no place at all. */
export const hasSize = (view: MapView) => view.getContainer().clientHeight > 0

/** Puts features on the map, or replaces them when they are already there. */
export function draw(view: MapView, id: string, data: FeatureCollection, layers: Omit<LayerSpecification, 'id' | 'source'>[]) {
  // Without its graphics, the map has no style or an unfinished one. Adding to it would start an empty one, or throw. The glass
  // is on the map whenever it can be drawn on, and everything is drawn again once the graphics are back.
  if (!view.getLayer(BEND)) return
  const source = view.getSource<GeoJSONSource>(id)
  if (source) {
    source.setData(data)
    return
  }
  view.addSource(id, { type: 'geojson', data })
  layers.forEach((layer, i) => view.addLayer({ ...layer, id: `${id}-${i}`, source: id } as LayerSpecification, view.getLayer(BEND) && BEND))
}

/** A dot for each photo. */
export const drawPhotos = (view: MapView, theme: Theme, photos: Position[]) =>
  draw(view, 'photos', collection(photos.map(({ lat, lon }): Feature => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [lon, lat] } }))), [
    { type: 'circle', paint: { 'circle-color': theme.photos, 'circle-radius': 6, 'circle-stroke-color': theme.surface, 'circle-stroke-width': 2 } } as never,
  ])
