import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react'
import { formatDay } from '../data/dates'
import { nameArea, nameSpot } from '../data/db'
import { KIND_NAMES } from '../data/entries'
import type { DayKey } from '../data/types'
import type { MapWindow } from '../map/DataMap'
import type { Model } from '../model'
import type { Range } from '../stats/daily'
import { daysAt, type PlaceRef } from '../stats/diary'
import { lastVisit, mapBubbles, type Bubble, type Layer } from '../stats/mapData'
import { LensRow } from '../ui/LensRow'
import { NameForm } from '../ui/NameForm'
import { Card } from '../ui/parts'
import { Stage } from '../ui/Stage'
import { UnnamedCard } from './NamePlaces'

const DataMap = lazy(() => import('../map/DataMap'))
const MOST_CIRCLES = 40
const MOST_ROWS = 12

const LAYERS: Record<Layer, { name: string; title: string; color: string; note: string; empty: string }> = {
  time: { name: 'Time', title: 'Where you spent your days', color: 'var(--places)', note: 'Days with at least one save there.', empty: 'No places in this period.' },
  steps: { name: 'Steps', title: 'Where you walk most', color: 'var(--steps)', note: 'The middle value for days spent mostly there. Steps are known per day, so this always shows whole areas.', empty: 'No days with both steps and places in this period.' },
  screen: { name: 'Screen', title: 'Where you use your phone', color: 'var(--screen)', note: 'The average for days you were there.', empty: 'No screen time with places in this period. For single places, save screen time hour by hour.' },
  photos: { name: 'Photos', title: 'Where you took photos', color: 'var(--photos)', note: 'Photos that have a location.', empty: 'No photo locations in this period.' },
}

const fullDay = (day: DayKey) => formatDay(day, { day: 'numeric', month: 'short', year: 'numeric' })
const dayCount = (b: Bubble) => `${b.days} ${b.days === 1 ? 'day' : 'days'}`
/** What a row adds to the name and the number. Many places without a name are called the same, so they say when it was. */
const rowNote = (b: Bubble, range: Range) => [b.few && `${dayCount(b)}, too few to rely on`, b.kind === 'spot' && !b.named && lastVisit(b, range)].filter(Boolean).join('. ')

/** What someone is looking at. The app keeps it, so the Map shows it again when they come back to it. */
export interface MapView { layer: Layer; pick?: PlaceRef }
export const FIRST_VIEW: MapView = { layer: 'time' }

export function MapScreen({ model, view, onView, onDay, onPlace, onNaming, notes }: {
  model: Model
  view: MapView
  onView: (view: MapView) => void
  onDay: (day: DayKey) => void
  onPlace: (place: PlaceRef) => void
  onNaming: () => void
  notes?: ReactNode
}) {
  const { layer, pick } = view
  const [seen, setSeen] = useState<MapWindow>()
  // The map moves to the place that was open when it was left.
  const [focus, setFocus] = useState<{ lat: number; lon: number } | undefined>(() => pick && (pick.kind === 'spot' ? model.spots.get(pick.id) : model.areas.find(a => a.id === pick.id)))
  const [naming, setNaming] = useState(false)

  const close = seen?.close ?? false
  const areas = useMemo(() => mapBubbles(model, 'time', false), [model])
  const all = useMemo(() => mapBubbles(model, layer, close), [model, layer, close])
  // Single places are limited to what is on screen, so a city's own places are never crowded out by others.
  const bubbles = useMemo(() => all.filter(b => b.kind === 'area' || !seen || (b.lon >= seen.west && b.lon <= seen.east && b.lat >= seen.south && b.lat <= seen.north)).slice(0, MOST_CIRCLES), [all, seen])
  // Looked up apart from the circles, because a chosen area stays open while the map zooms in to single places.
  const chosen = useMemo(() => pick && mapBubbles(model, layer, pick.kind === 'spot').find(b => b.id === pick.id), [model, layer, pick])
  // All of them, whatever the period, because a first and a last visit are only true over all time.
  const visits = useMemo(() => (pick ? [...daysAt(model, pick)].sort() : []), [model, pick])
  const about = LAYERS[layer]
  const kind = chosen?.kind === 'spot' ? model.spots.get(chosen.id)?.kind : undefined
  const shownKind = kind && KIND_NAMES[kind].toLowerCase() !== chosen!.name.toLowerCase() ? `${KIND_NAMES[kind]}, ` : ''

  const choose = (bubble: Bubble) => {
    onView({ layer, pick: { id: bubble.id, kind: bubble.kind } })
    setNaming(false)
  }

  return (
    <>
      <Stage
        map={(
          <Suspense fallback={<div className="map"><p className="map-message">Opening the map…</p></div>}>
            <DataMap bubbles={bubbles} areas={areas} color={about.color} chosen={chosen?.id} focus={focus} onChoose={choose} onMove={setSeen} />
          </Suspense>
        )}
        top={<LensRow className="range layers glass" label="Show on the map" value={layer} onChange={next => onView({ ...view, layer: next })} items={(Object.keys(LAYERS) as Layer[]).map(key => ({ key, content: <><i style={{ background: LAYERS[key].color }} />{LAYERS[key].name}</> }))} />}
      >
        {chosen ? (
          <div>
            <div className="split">
              <div>
                <h2>{chosen.name}</h2>
                <p className="small">{shownKind}{chosen.shown}{layer !== 'time' && `, over ${dayCount(chosen)}`}{chosen.few && ', too few to rely on'}</p>
              </div>
              {!model.data.isSample && !naming && <button className="text-button" onClick={() => setNaming(true)}>{chosen.named ? 'Rename' : chosen.kind === 'area' ? 'Name this area' : 'Name this place'}</button>}
            </div>
            {naming && (
              <NameForm
                current={chosen.named ? chosen.name : ''}
                currentKind={kind}
                withKind={chosen.kind === 'spot'}
                placeholder={chosen.kind === 'area' ? 'Home town, work city…' : undefined}
                onSave={(name, k) => (chosen.kind === 'area' ? nameArea(chosen, name) : nameSpot(chosen, name, k))}
                onDone={() => setNaming(false)}
              />
            )}
            {visits.length > 1 && <p className="small">First on {fullDay(visits[0])}, last on {fullDay(visits.at(-1)!)}</p>}
            {visits.length > 1
              ? <button className="button wide" onClick={() => onPlace(pick!)}>See all {visits.length} days here</button>
              : <button className="button wide" onClick={() => onDay(chosen.lastDay)}>Replay {fullDay(chosen.lastDay)}</button>}
          </div>
        ) : (
          <p className="small">{bubbles.length ? `${close || layer === 'steps' ? 'Tap a circle for details.' : 'Tap a circle for details, or zoom in to see single places.'}` : all.length ? 'Nothing here. Move the map or zoom out.' : about.empty}</p>
        )}
      </Stage>
      {notes}

      {bubbles.length > 0 && (
        <Card title={about.title} note={about.note}>
          <ul className="list">
            {bubbles.slice(0, MOST_ROWS).map(b => (
              <li key={b.id}>
                <button className="plain-row split" onClick={() => { choose(b); setFocus({ lat: b.lat, lon: b.lon }); scrollTo({ top: 0, behavior: 'smooth' }) }}>
                  <span>{b.name}{rowNote(b, model.range) && <small className="small">{rowNote(b, model.range)}</small>}</span><b>{b.shown}</b>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <UnnamedCard model={model} onNaming={onNaming} />
    </>
  )
}
