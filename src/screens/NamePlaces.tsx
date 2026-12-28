import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { formatDay } from '../data/dates'
import { nameSpot, skipPlace } from '../data/db'
import { distanceKm } from '../data/parse'
import type { DayKey } from '../data/types'
import type { Model } from '../model'
import { period } from '../stats/daily'
import { tripTitle } from '../stats/diary'
import { mapBubbles, type Bubble } from '../stats/mapData'
import { namesNear } from '../stats/spots'
import { unnamedPlaces, type Unnamed } from '../stats/unnamed'
import { counted, formatTripDays } from '../ui/format'
import { DOUBLE_TAP } from '../ui/doubleTap'
import { DataMap } from '../ui/Maps'
import { NameForm } from '../ui/NameForm'
import { Arrow, Card, Head } from '../ui/parts'
import { Stage } from '../ui/Stage'
import { StoredHere } from '../ui/stored'

/** Close enough to see single houses and the names of shops. */
const STREET = 16
/** Places with a name show around the one in question, as far as they help to tell where it is. */
const NEARBY_KM = 30

const dateOf = (day: DayKey) => formatDay(day, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

/** What the Map says about places without a name, and the way to name them one after the other. */
export function UnnamedCard({ model, onNaming }: { model: Model; onNaming: () => void }) {
  const { skipped } = useContext(StoredHere)
  const count = useMemo(() => unnamedPlaces(model, skipped).length, [model, skipped])
  if (!count || model.data.isSample) return null
  return (
    <Card title="Places without a name">
      <p className="small">{count === 1 ? 'One place has' : `${counted(count, 'place')} have`} no name yet. The diary can find a place once it has one.{count > 1 && ' The ones with the most days come first, and you can stop at any time.'}</p>
      <div className="stack"><button className="button" onClick={onNaming}>Name {count === 1 ? 'it' : 'them'}</button></div>
    </Card>
  )
}

/** The places to name, in one order for as long as someone names them, and which of them is next. */
export interface Row { places: Unnamed[]; at: number }

/**
 * The places without a name, one after the other on the map, the ones with the most days first. The row is made once and
 * kept by the app. So it doesn't move along under someone's finger, not even when one of them gets its name on its own
 * day, and a way back leads to the same place.
 */
export function NamePlaces({ model, row, onRow, onBack, onDay }: { model: Model; row?: Row; onRow: (row: Row) => void; onBack: () => void; onDay: (day: DayKey) => void }) {
  const { skipped } = useContext(StoredHere)
  useEffect(() => { if (!row) onRow({ places: unnamedPlaces(model, skipped), at: 0 }) }, [row, model, skipped, onRow])
  return (
    <>
      <Head title="Name places" onBack={onBack} />
      {row && <Places model={model} row={row} onRow={onRow} onBack={onBack} onDay={onDay} />}
    </>
  )
}

function Places({ model, row, onRow, onBack, onDay }: { model: Model; row: Row; onRow: (row: Row) => void; onBack: () => void; onDay: (day: DayKey) => void }) {
  const { places: queue, at } = row
  const here = queue[at] as Unnamed | undefined
  const spot = here && (model.spots.get(model.spotOf.get(here.save) ?? '') ?? here.spot)

  // Places with a name stay on the map around it, because what lies next door helps to tell where it is.
  const all = useMemo(() => mapBubbles({ ...model, period: period('all', model.lastDay, model.daysWithData[0] ?? model.lastDay) }, 'time', true), [model])
  const bubbles = useMemo((): Bubble[] => {
    if (!here || !spot) return []
    const { lat, lon, name, named } = here.spot
    const own: Bubble = { id: here.spot.id, kind: 'spot', lat, lon, name: spot.named ? spot.name : name, named: spot.named || named, ownName: spot.named, value: here.days.length, shown: counted(here.days.length, 'day'), days: here.days.length, few: false, lastDay: here.days.at(-1)! }
    return [...all.filter(b => b.named && b.id !== spot.id && distanceKm(b.lat, b.lon, lat, lon) <= NEARBY_KM), own]
  }, [all, here, spot])
  const area = useMemo(() => (here ? [here.spot] : []), [here])

  /** Set once a place was said to need no name. What is still typed there no longer counts then. */
  const [isAside, setAside] = useState(false)
  const move = (to: number) => {
    setAside(false)
    onRow({ places: queue, at: to })
  }
  // Each place has a form of its own, and the focus would be lost with its Save button. After the last place, everything
  // but the title of the page is gone.
  const title = useRef<HTMLHeadingElement>(null)
  const cameAt = useRef(0)
  // Before anyone sees the next place, because a second tap can come right then.
  useLayoutEffect(() => { cameAt.current = performance.now() }, [at])
  const next = (fromForm = false) => {
    move(at + 1)
    if (at + 1 === queue.length) document.querySelector('h1')?.focus({ preventScroll: true })
    else if (fromForm) title.current?.focus({ preventScroll: true })
  }

  if (!here || !spot) {
    return (
      <Card title={queue.length ? 'That was the last one' : 'No place is waiting for a name'}>
        <p className="small">New places will show up here. You can change a name at any time in the Day or Map tab.</p>
        <div className="stack"><button className="button main" onClick={onBack}>Done</button></div>
      </Card>
    )
  }

  const { days, photos } = here
  const trip = days.length === 1 ? model.tripOf(days[0]!) : undefined
  return (
    <Stage
      map={<DataMap bubbles={bubbles} areas={area} closest={STREET} color="var(--places)" chosen={here.spot.id} onChoose={() => {}} onMove={() => {}} />}
      top={(
        <div className="day-picker glass">
          <Arrow to="left" label="Place before" isEnd={at === 0} onClick={() => move(at - 1)} />
          <p className="day-title" aria-live="polite">{at + 1} of {queue.length}</p>
          <Arrow to="right" label="Next place" onClick={() => next()} />
        </div>
      )}
    >
      {/* Read out by a screen reader when it changes: the next place, or the name that was just saved. */}
      <h2 ref={title} tabIndex={-1} aria-live="polite">{spot.name}</h2>
      <p className="small">
        {days.length === 1 ? `Once, on ${dateOf(days[0]!)}` : `${counted(days.length, 'day')}, ${formatTripDays({ from: days[0]!, to: days.at(-1)! }, true)}`}
        {photos > 0 && `, with ${counted(photos, 'photo')}`}{trip && `. Trip: ${tripTitle(trip, model)}`}
      </p>
      {/* The next place has the same buttons in the same spots, so a double tap would answer for it too. */}
      <div onClickCapture={e => { if (e.timeStamp - cameAt.current < DOUBLE_TAP) { e.preventDefault(); e.stopPropagation() } }}>
        <NameForm
          key={here.spot.id}
          current={spot.named ? spot.name : ''}
          currentKind={spot.kind}
          withKind
          known={namesNear(model.spots, { ...here.spot, name: spot.name })}
          focus={false}
          keep={!isAside}
          // Another name is for this place alone. A new kind also counts for the ones that share its name.
          onSave={(name, kind) => nameSpot(name === spot.name ? spot : here.spot, name, kind)}
          onDone={() => next(true)}
        />
        <div className="choices">
          <button className="button" onClick={() => onDay(days.at(-1)!)}>Open {days.length === 1 ? 'that' : 'last'} day</button>
          {spot.named
            ? <button className="button" onClick={() => next()}>Next place</button>
            : <button className="button" onClick={async () => { setAside(true); await skipPlace(here.spot); next() }}>Needs no name</button>}
        </div>
      </div>
    </Stage>
  )
}
