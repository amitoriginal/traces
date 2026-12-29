import { useMemo, useState, type ReactNode } from 'react'
import { formatDay } from '../data/dates'
import { nameArea } from '../data/db'
import { kindBeside } from '../data/entries'
import type { DayKey } from '../data/types'
import type { Model } from '../model'
import { isCalendar, type Range } from '../stats/daily'
import { daysAt, placeNow, soFar, yearsOf, type PlaceRef } from '../stats/diary'
import { inSight, isOn, LAYERS, mapBubbles, MOST_CIRCLES, type Bubble, type Layer, type MapWindow } from '../stats/mapData'
import type { Trip } from '../stats/trips'
import { sayKnown, sayPlaced, tellPeriod, type PeriodStory } from '../stats/year'
import { counted, factsOf, formatCount, formatKm } from '../ui/format'
import { glideTo } from '../ui/glide'
import { useKept } from '../ui/kept'
import { LensRow } from '../ui/LensRow'
import { DataMap } from '../ui/Maps'
import { NameButton, NameForm } from '../ui/NameForm'
import { Card, Facts, Head, MonthPicker, RangePicker, TAB_NAMES } from '../ui/parts'
import type { MapView } from '../ui/place'
import { PlaceRows } from '../ui/PlaceRows'
import { SpotForm } from '../ui/SpotForm'
import { Stage } from '../ui/Stage'
import { UnnamedCard } from './NamePlaces'
import { Recap, RecapList } from './Recap'

const MOST_ROWS = 12

const ABOUT: Record<Layer, { name: string; title: string; color: string; note: string; empty: string }> = {
  time: { name: 'Time', title: 'Where you spent your days', color: 'var(--places)', note: 'Days with a save or a photo there.', empty: 'No places in this period.' },
  steps: { name: 'Steps', title: 'Where you walk most', color: 'var(--steps)', note: 'The middle value for days spent mostly there. Steps are known per day, so this always shows whole areas.', empty: 'No days with both steps and places in this period.' },
  screen: { name: 'Screen', title: 'Where you use your phone', color: 'var(--screen)', note: 'The average for days you were there.', empty: 'No screen time with places in this period. For single places, save screen time hour by hour.' },
  photos: { name: 'Photos', title: 'Where you took photos', color: 'var(--photos)', note: 'Photos that have a location.', empty: 'No photo locations in this period.' },
}

/** What a year or a month adds up to. */
const numbersOf = ({ steps, km, photos, away }: PeriodStory) => factsOf([
  steps && [formatCount(steps.value), soFar('steps', steps)],
  // Said once, because both are saved together.
  km && [formatKm(km.value), steps ? 'on foot' : soFar('on foot', km)],
  photos > 0 && [formatCount(photos), photos === 1 ? 'photo' : 'photos'],
  away > 0 && [formatCount(away), away === 1 ? 'day away' : 'days away'],
])

const fullDay = (day: DayKey) => formatDay(day, { day: 'numeric', month: 'short', year: 'numeric' })

interface MapProps {
  model: Model
  view: MapView
  today: DayKey
  /** With a place whose name is being typed, that place stays open. */
  onRange: (range: Range, keepsPlace: boolean) => void
  onView: (view: MapView) => void
  /** Opens a list, or a place from one, on top of what is shown, and leaves it again. */
  onOpen: (view: MapView) => void
  onBack: () => void
  onDay: (day: DayKey) => void
  onTrip: (trip: Trip) => void
  onPlace: (place: PlaceRef) => void
  onNaming: () => void
  notes?: ReactNode
}

/** All places on a map. A year or a month also has its numbers, trips and highlights, and pages with all of them. */
export function MapScreen(props: MapProps) {
  const { model, view, today, onOpen, onBack, onDay, onTrip } = props
  const { range } = model
  const story = useMemo(() => (isCalendar(range) ? tellPeriod(model, range, model.diary(), today) : undefined), [model, range, today])
  if (!view.list || !story || !isCalendar(range)) return <PlacesMap {...props} story={story} />
  const { layer, list, seen } = view
  const places = inSight(mapBubbles(model, layer, seen?.close ?? false), seen)
  return <RecapList {...{ list, model, range, story, places, today, onDay, onTrip, onBack }} {...ABOUT[layer]} onChoose={({ id, kind }) => onOpen({ layer, opened: range, pick: { id, kind } })} />
}

function PlacesMap({ model, view, story, onRange, onView, onOpen, onBack, onDay, onTrip, onPlace, onNaming, notes }: MapProps & { story?: PeriodStory }) {
  const { layer } = view
  const pick = useMemo(() => placeNow(model, view.pick), [model, view.pick])
  const [seen, setSeen] = useKept<MapWindow | undefined>('part of the map', undefined)
  const [left] = useState(seen)
  // A map that opens with a place from a list moves there, and one that someone comes back to stays as they left it.
  const [focus, setFocus] = useState<{ lat: number; lon: number } | undefined>(() => {
    const place = pick && (pick.kind === 'spot' ? model.spots.get(pick.id) : model.areas.find(a => a.id === pick.id))
    return place && left && isOn(left, place) ? undefined : place
  })
  /** The place whose name is being typed. It stays open in a period that doesn't have it, so nothing typed is lost. */
  const [naming, setNaming] = useState<Bubble>()

  const close = seen?.close ?? false
  const areas = useMemo(() => mapBubbles(model, 'time', false), [model])
  const all = useMemo(() => mapBubbles(model, layer, close), [model, layer, close])
  const here = useMemo(() => inSight(all, seen), [all, seen])
  const bubbles = useMemo(() => here.slice(0, MOST_CIRCLES), [here])
  // Looked up apart from the circles, because a chosen area stays open while the map zooms in to single places.
  const found = useMemo(() => pick && mapBubbles(model, layer, pick.kind === 'spot').find(b => b.id === pick.id), [model, layer, pick])
  const chosen = found ?? (pick && naming)
  // All of them, whatever the period, because a first and a last visit are only true over all time.
  const visits = useMemo(() => (pick ? [...daysAt(model, pick)].sort() : []), [model, pick])
  const about = ABOUT[layer]
  const { range } = model
  const spot = chosen?.kind === 'spot' ? model.spots.get(chosen.id) : undefined
  const shownKind = spot && kindBeside(spot)

  const choose = (bubble?: Bubble) => {
    onView({ ...view, pick: bubble && { id: bubble.id, kind: bubble.kind } })
    setNaming(undefined)
  }
  const leave = () => { if (chosen && !naming) choose() }
  const showRange = (range: Range) => onRange(range, naming !== undefined)
  const showOnMap = (bubble: Bubble) => {
    choose(bubble)
    setFocus({ lat: bubble.lat, lon: bubble.lon })
    glideTo(0)
  }
  const numbers = story ? numbersOf(story) : []
  // The list of places says for how many days they are known. Without it, the numbers do, because days away come from places.
  const known = story && [sayKnown(story), !here.length && story.placed > 0 && sayPlaced(story)].filter(Boolean).join(' ')
  // Only what someone can't see. Who has files of their own knows the circles from the sample.
  const hint = here.length > MOST_CIRCLES ? `These are the ${MOST_CIRCLES} places with the most. Zoom in to see the others.`
    : !all.length ? about.empty : !bubbles.length ? 'Nothing here. Move the map or zoom out.'
      : model.data.isSample ? `Tap a circle for details${close || layer === 'steps' ? '' : ', or zoom in to see single places'}.` : undefined

  return (
    <>
      <Head title={TAB_NAMES.map} sample={model.data.isSample} onBack={view.opened === undefined ? undefined : onBack}>
        <RangePicker value={range} years={yearsOf(model.daysWithData)} onChange={showRange} />
        {isCalendar(range) && <MonthPicker value={range} days={model.daysWithData} onChange={showRange} />}
      </Head>
      <Stage
        map={(
          <DataMap
            {...{ bubbles, areas, left, focus }}
            color={about.color}
            chosen={chosen?.id}
            isNaming={naming !== undefined}
            hasPanel={numbers.length > 0}
            // Another tap on a circle closes its place, and so does one beside it, but never while its name is being typed.
            onChoose={bubble => (bubble.id === chosen?.id ? leave() : choose(bubble))}
            onLeave={leave}
            onMove={setSeen}
          />
        )}
        top={<LensRow className="range layers glass" label="Show on the map" value={layer} onChange={next => onView({ ...view, layer: next })} items={LAYERS.map(key => ({ key, content: <><i style={{ background: ABOUT[key].color }} />{ABOUT[key].name}</> }))} />}
      >
        {chosen ? (
          <div>
            <div className="split trip-title">
              <div>
                <h2>{chosen.name}</h2>
                <p className="small">{shownKind && `${shownKind}, `}{chosen.shown}{layer !== 'time' && `, over ${counted(chosen.days, 'day')}`}{chosen.few && ', too few to rely on'}</p>
              </div>
              {!model.data.isSample && !naming && <NameButton what={chosen.kind === 'area' ? 'area' : 'place'} named={chosen.named} onClick={() => setNaming(chosen)} />}
            </div>
            {naming && (spot
              ? <SpotForm spot={spot} spots={model.spots} onDone={() => setNaming(undefined)} />
              : <NameForm current={chosen.named ? chosen.name : ''} placeholder="Home town, work city…" onSave={name => nameArea(chosen, name)} onDone={() => setNaming(undefined)} />
            )}
            {visits.length > 1 && <p className="small">First on {fullDay(visits[0]!)}, last on {fullDay(visits.at(-1)!)}</p>}
            {visits.length > 1
              ? <button className="button wide" onClick={() => onPlace(pick!)}>See all {formatCount(visits.length)} days here</button>
              : <button className="button wide" onClick={() => onDay(chosen.lastDay)}>Open {fullDay(chosen.lastDay)}</button>}
          </div>
        ) : (numbers.length > 0 || hint) && (
          <div>
            {numbers.length > 0 && <Facts facts={numbers} />}
            {known && <p className="small">{known}</p>}
            {hint && <p className="small">{hint}</p>}
          </div>
        )}
      </Stage>
      {notes}

      {story && isCalendar(range)
        ? <Recap {...{ model, range, story, onDay, onTrip }} {...about} places={here} onChoose={showOnMap} onList={list => onOpen({ ...view, list, seen })} />
        : bubbles.length > 0 && <Card title={about.title} note={about.note}><PlaceRows places={bubbles.slice(0, MOST_ROWS)} range={range} onChoose={showOnMap} /></Card>}
      <UnnamedCard model={model} onNaming={onNaming} />
    </>
  )
}
