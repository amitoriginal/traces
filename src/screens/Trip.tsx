import { useLayoutEffect, useMemo, useState } from 'react'
import { addDays, DAY_MINUTES, formatClock, formatDay } from '../data/dates'
import { setTripDays } from '../data/db'
import type { DayKey } from '../data/types'
import type { Model } from '../model'
import { lastSeen } from '../stats/day'
import { tripCards } from '../stats/cards'
import { aboutTotal, tellTrip, tripTitle, type DiaryDay, type PlaceRef } from '../stats/diary'
import { changeTrip, endsFor, lengthOf, overlap, type Trip, type TripEnd } from '../stats/trips'
import { DayRow } from '../ui/DayRow'
import { counted, factsOf, formatCount, formatKm, formatTimes, formatTripDays } from '../ui/format'
import { useKept } from '../ui/kept'
import { DayMap } from '../ui/Maps'
import { MoodSummary } from '../ui/Mood'
import { NameButton, NotStored } from '../ui/NameForm'
import { OpenStop, useOpenStop } from '../ui/OpenStop'
import { Arrow, CardsRow, Facts, Head, Select } from '../ui/parts'
import { Replay, useReplay } from '../ui/Replay'
import { showPhotos } from '../ui/shortcuts'
import { Stage } from '../ui/Stage'
import type { ToName } from './NamePage'

/** A trip plays in this many steps of a tenth of a second, however long it was. */
const TICKS = 200

const sayEnd = (joining: string) => ({ day, joins }: TripEnd): [string, string] =>
  [day, `${formatDay(day, { weekday: 'short', day: 'numeric', month: 'short' })}${joins ? `, with ${joining}` : ''}`]

/** The first and the last day of a trip, each in a menu. A choice counts at once, and another one takes it back. */
function DaysForm({ model, trip, onStay }: {
  model: Model
  trip: Trip
  /** Called with a day that the trip has before and after the change, so the page can stay with it. */
  onStay: (day: DayKey) => void
}) {
  // The menus show a choice at once. The trip itself follows as soon as everything is worked out again, and then it counts.
  const [chosen, setChosen] = useState(trip)
  const [known, setKnown] = useState(trip)
  if (known !== trip) {
    setKnown(trip)
    setChosen(trip)
  }
  const [failed, setFailed] = useState(false)
  const ends = endsFor(model.trips, chosen, model.daysWithData)
  const choose = async (days: Trip) => {
    // Held down, a key chooses again before the last choice is worked out, and its days would be left over as a trip.
    if (chosen !== trip) return
    setChosen(days)
    onStay(days.from > trip.from ? days.from : trip.from)
    try {
      await setTripDays(changeTrip({ ...model, kept: model.data.tripDays }, trip, days))
      setFailed(false)
    } catch (error) {
      console.error('The days of the trip could not be stored', error)
      setChosen(trip)
      setFailed(true)
    }
  }
  return (
    <div className="name-form">
      <div className="split">
        <span className="small">First day</span>
        <Select label="First day" options={ends.first.map(sayEnd('earlier trip'))} value={chosen.from} onChange={day => void choose({ ...chosen, from: day })} />
      </div>
      <div className="split">
        <span className="small">Last day</span>
        <Select label="Last day" options={ends.last.map(sayEnd('later trip'))} value={chosen.to} onChange={day => void choose({ ...chosen, to: day })} />
      </div>
      {failed && <NotStored />}
    </div>
  )
}

/** A whole trip: all its days on one map, which can be replayed, and then each of them. */
export function TripPage({ model, diary, trip, today, onTrip, onCards, onBack, onDay, onPlace, onName }: {
  model: Model
  diary: DiaryDay[]
  trip: Trip
  today: DayKey
  /** Opens the trip that has this day. */
  onTrip: (day: DayKey) => void
  /** Opens the cards of this trip. */
  onCards: () => void
  onBack: () => void
  onDay: (day: DayKey) => void
  /** Opens all days at a place, also the ones of other trips. */
  onPlace: (place: PlaceRef) => void
  onName: (toName: ToName) => void
}) {
  const story = useMemo(() => tellTrip(model, trip, diary), [model, trip, diary])
  const hasCards = useMemo(() => tripCards(model, diary, trip, today).length > 0, [model, diary, trip, today])
  const replay = useReplay(`${trip.from} ${trip.to}`, story.length, Math.max(10, Math.round(story.length / TICKS)))
  const [changing, setChanging] = useKept('other days', false)
  // The page itself stays, so the focus stays on the arrow or the menu that led to another trip or other days.
  const [shown, setShown] = useState(trip)
  if (shown.from !== trip.from || shown.to !== trip.to) {
    setShown(trip)
    // With other days it is still the same trip, and its menus stay open.
    if (!overlap(shown, trip)) setChanging(false)
  }
  // In braces, because newer browsers answer scrollTo with a promise, and React would take it for the effect's cleanup.
  useLayoutEffect(() => { scrollTo(0, 0) }, [])

  const { isSample } = model.data
  const at = model.trips.findIndex(t => t.from === trip.from)
  const [before, after] = [model.trips[at - 1], model.trips[at + 1]]
  const map = useMemo(() => ({ day: `trip ${trip.from} ${trip.to}`, route: story.route, stops: story.stops, photoStops: story.photoStops }), [trip.from, trip.to, story])
  const open = useOpenStop(map)
  const count = lengthOf(trip)
  const where = trip.name ? tripTitle({ from: trip.from, to: trip.to }, model) : undefined
  const facts = factsOf([
    story.steps && [formatCount(story.steps.value), aboutTotal('steps', story.steps, count)],
    story.km && [formatKm(story.km.value), aboutTotal('on foot', story.km, count)],
    story.photos > 0 && [formatCount(story.photos), story.photos === 1 ? 'photo' : 'photos', isSample ? undefined : showPhotos(trip.from, 'trip')],
  ])
  const sayDay = (minute: number) => formatDay(addDays(trip.from, Math.floor(minute / DAY_MINUTES)), { day: 'numeric', month: 'short' })
  const sayTime = (minute: number) => `${formatClock(minute % DAY_MINUTES)} on ${sayDay(minute)}`

  return (
    <>
      <Head title="Trip" sample={isSample} onBack={onBack} />
      <Stage
        map={story.route.length > 0 && <DayMap story={map} minute={replay.minute} fine open={open.stop?.spot.id} onStop={open.toggle} />}
        top={(
          <div className="day-picker glass">
            <Arrow to="left" label="Earlier trip" isEnd={!before} onClick={() => onTrip(before!.from)} />
            <p className="day-title">{formatTripDays(trip, true)}</p>
            <Arrow to="right" label="Later trip" isEnd={!after} onClick={() => onTrip(after!.from)} />
          </div>
        )}
      >
        <div className="split trip-title">
          <div>
            <h2>{tripTitle(trip, model)}</h2>
            <p className="small">{[where, counted(count, 'day')].filter(Boolean).join(' · ')}</p>
          </div>
          {!isSample && <NameButton what="trip" named={Boolean(trip.name)} onClick={() => onName({ what: 'trip', of: trip })} />}
        </div>
        <OpenStop {...{ model, open, onPlace }} first={trip.from} say={(from, to) => formatTimes(from, to, sayDay)} onName={isSample ? undefined : spot => onName({ what: 'place', of: spot })} />
        <Replay replay={replay} beginning={(story.route[0]?.minute ?? 0) - 30} what="trip" say={sayDay} />
        {replay.minute < story.length && <p className="card-note">{lastSeen(story, replay.minute, sayTime)}</p>}
      </Stage>

      {facts.length > 0 && <section className="card"><Facts facts={facts} /></section>}
      {hasCards && <CardsRow of="Trip" onOpen={onCards} />}
      <section className="card">
        <div className="card-head">
          <h2>Day by day</h2>
          {!isSample && <button className="text-button" aria-expanded={changing} onClick={() => setChanging(!changing)}>{changing ? 'Done' : 'Change days'}</button>}
        </div>
        {changing && <DaysForm model={model} trip={trip} onStay={onTrip} />}
        <MoodSummary days={story.days} />
        <ul className="list">{story.days.map(d => <DayRow key={d.day} line={d} onDay={onDay} />)}</ul>
      </section>
    </>
  )
}
