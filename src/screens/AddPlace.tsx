import { useEffect, useEffectEvent, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type InputHTMLAttributes } from 'react'
import { formatFullDay } from '../data/dates'
import { removeAddedPlace, saveAddedPlace } from '../data/db'
import { kindBeside, NAME_LENGTH } from '../data/entries'
import type { AddedPlace, DayKey } from '../data/types'
import type { Model } from '../model'
import { placesToChoose, savedAround, wrongTimes } from '../stats/added'
import { plain } from '../stats/diary'
import { allPlaces, inSight, MOST_CIRCLES, type MapWindow } from '../stats/mapData'
import { placeAtPin } from '../stats/spots'
import { useKept } from '../ui/kept'
import { DataMap } from '../ui/Maps'
import { keepDraft } from '../ui/drafts'
import { NotStored } from '../ui/NameForm'
import { Chevron, Head } from '../ui/parts'
import { PlaceRows } from '../ui/PlaceRows'
import { SearchField } from '../ui/SearchField'
import { Stage } from '../ui/Stage'

/** Close enough to see single houses. */
const STREET = 16
/** From this zoom on, a pin can be put on the right spot. Further away, the width of a finger is a whole part of a city. */
const CLOSE_ENOUGH = 13

interface Position { lat: number; lon: number }

/** Adding a place to a day by hand, or changing one that was added, and how far someone has come with it. */
export interface Adding {
  day: DayKey
  step: 'list' | 'map' | 'times'
  /** The place that was chosen. */
  at?: Position
  /** What is being changed, instead of adding something new. */
  changed?: AddedPlace
  /** How many pages lie on top of the day by now. Saving leads back past all of them. */
  depth: number
}

interface StepProps {
  model: Model
  day: DayKey
  onChoose: (at: Position) => void
  onBack: () => void
}

/** A place that no shortcut has saved, in three steps that each lie on top of the last one: which place, where it is if it's a new one, and when. */
export function AddPlace({ model, adding, today, onOpen, onBack, onDone }: {
  model: Model
  adding: Adding
  today: DayKey
  onOpen: (next: Pick<Adding, 'step' | 'at'>) => void
  onBack: () => void
  /** It was saved or removed, so all pages about it close. */
  onDone: () => void
}) {
  const { day, step, at, changed } = adding
  const place = changed ?? at
  const choose = ({ lat, lon }: Position) => onOpen({ step: 'times', at: { lat, lon } })
  if (step === 'times' && place) return <Times {...{ model, day, place, changed, today, onBack, onDone }} />
  if (step === 'map') return <PinMap {...{ model, day, onBack }} onChoose={choose} />
  return <PlaceList {...{ model, day, onBack }} onChoose={choose} onMap={() => onOpen({ step: 'map' })} />
}

function PlaceList({ model, day, onChoose, onMap, onBack }: StepProps & { onMap: () => void }) {
  const [text, setText] = useKept('search', '')
  const places = useMemo(() => placesToChoose(model, day), [model, day])
  const found = places.filter(b => plain(b.name).includes(plain(text.trim())))
  return (
    <>
      <Head title="Add a place" onBack={onBack} />
      {places.length > 0 && <SearchField label="Search your places" placeholder="Your places" value={text} onChange={setText} />}
      <section className="card">
        <div className="card-head"><h2>Where were you on {formatFullDay(day)}?</h2></div>
        <PlaceRows
          places={found}
          range="all"
          first={<button className="plain-row split" onClick={onMap}><span>Choose on the map<small className="small">For a place that isn’t in this list</small></span><Chevron to="right" /></button>}
          onChoose={onChoose}
        />
        {!places.length && <p className="card-note">Places that you give a name are listed here.</p>}
        {places.length > 0 && !found.length && <p className="card-note" role="status">None of your places is called that.</p>}
      </section>
    </>
  )
}

/** Any spot on the map. The pin stays in the middle and the map moves under it, so no finger covers it. */
function PinMap({ model, day, onChoose, onBack }: StepProps) {
  const all = useMemo(() => allPlaces(model), [model])
  const [areas, photos] = useMemo(() => {
    const around = savedAround(model.data.points, day)
    return [around.map(({ key, lat, lon }) => ({ id: key, lat, lon })), around.filter(p => p.source === 'photo' && p.day === day)]
  }, [model, day])
  const [seen, setSeen] = useKept<MapWindow | undefined>('part of the map', undefined)
  const [left] = useState(seen)
  const [focus, setFocus] = useState<Position>()
  const bubbles = useMemo(() => (seen ? inSight(all, seen).slice(0, MOST_CIRCLES) : []), [all, seen])
  const pin = seen?.pin
  const known = useMemo(() => pin && placeAtPin(model.spots.values(), pin), [model, pin])
  const isClose = (seen?.camera?.zoom ?? 0) >= CLOSE_ENOUGH
  return (
    <>
      <Head title="Choose on the map" onBack={onBack} />
      <Stage
        map={<DataMap {...{ bubbles, areas, photos, left, focus }} hasPin hasPanel closest={STREET} color="var(--places)" onChoose={onChoose} onMove={setSeen} />}
        top={<p className="day-title glass">{formatFullDay(day)}</p>}
      >
        <h2 aria-live="polite">{known?.spot.name ?? 'A new place'}</h2>
        <p className="small">Move the map to put the pin on the right spot, or tap one of your places.</p>
        {isClose || !pin
          ? <button className="button main wide" disabled={!pin} onClick={() => onChoose(known?.at ?? { lat: Number(pin!.lat.toFixed(5)), lon: Number(pin!.lon.toFixed(5)) })}>Use this spot</button>
          : <button className="button main wide" onClick={() => setFocus({ ...pin })}>Zoom in here</button>}
      </Stage>
    </>
  )
}

const TimeField = ({ label, ...field }: { label: string } & InputHTMLAttributes<HTMLInputElement>) => (
  <label className="split time-field"><span>{label}</span><input type="time" {...field} /></label>
)

/** When someone was there, for a place that is added or changed. A place without a name can get one here too. */
function Times({ model, day, place, changed, today, onBack, onDone }: {
  model: Model
  day: DayKey
  place: Position
  changed?: AddedPlace
  today: DayKey
  onBack: () => void
  onDone: () => void
}) {
  const known = useMemo(() => placeAtPin(model.spots.values(), place)?.spot, [model, place])
  const [name, setName] = useState('')
  const [from, setFrom] = useState(changed?.from ?? '')
  const [to, setTo] = useState(changed?.to ?? '')
  // Made once, so a second tap on Save writes the same place again and not another one.
  const [id] = useState(() => changed?.id ?? new Date().toISOString())
  const [wrong, setWrong] = useState<string>()
  const [failed, setFailed] = useState(false)
  // Someone can swipe back while it is being stored, and then nothing is left to close.
  const isHere = useRef(false)
  useEffect(() => {
    isHere.current = true
    return () => { isHere.current = false }
  }, [])
  const store = async (change: Promise<unknown>) => {
    setFailed(false)
    try {
      await change
      if (isHere.current) onDone()
    } catch (error) {
      console.error('The place could not be stored', error)
      setFailed(true)
    }
  }
  // What was wrong is being put right, so nothing says it any more.
  const change = (set: (text: string) => void) => (event: ChangeEvent<HTMLInputElement>) => {
    set(event.target.value)
    setWrong(undefined)
  }
  const problem = () => wrongTimes(from, to, day === today ? new Date().toTimeString().slice(0, 5) : undefined)
  const write = () => saveAddedPlace({ id, day, lat: place.lat, lon: place.lon, from, ...(to && { to }) }, name.trim(), known)
  const save = (event: FormEvent) => {
    event.preventDefault()
    const now = problem()
    setWrong(now)
    if (!now) void store(write())
  }
  // A new version loads the page again, and then what was entered would be gone. Going back throws it away, as Save is there for the rest.
  const keep = useEffectEvent(async () => {
    const isChanged = Boolean(name.trim()) || from !== (changed?.from ?? '') || to !== (changed?.to ?? '')
    if (isChanged && !problem()) await write()
  })
  useEffect(() => keepDraft(() => keep()), [])
  return (
    <>
      <Head title={changed ? 'Change a place' : 'Set the times'} onBack={onBack} />
      <section className="card">
        <h2>{known?.name ?? 'A new place'}</h2>
        <p className="small">{[known && kindBeside(known), formatFullDay(day)].filter(Boolean).join(' · ')}</p>
        <form className="name-form" noValidate onSubmit={save}>
          {!known?.named && <div className="name-row"><input value={name} onChange={e => setName(e.target.value)} placeholder="Name (optional)" aria-label="Name" maxLength={NAME_LENGTH} /></div>}
          <TimeField label="Arrived" value={from} onChange={change(setFrom)} />
          <TimeField label="Left, if you know it" value={to} onChange={change(setTo)} />
          {wrong && <p className="small" role="alert">{wrong}</p>}
          {failed && <NotStored />}
          <button className="button main wide">Save</button>
          {changed && <button type="button" className="button danger wide" onClick={() => void store(removeAddedPlace(changed.id))}>Remove this place</button>}
        </form>
      </section>
    </>
  )
}
