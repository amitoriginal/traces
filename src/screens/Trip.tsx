import { useLayoutEffect, useMemo, useState } from 'react'
import { addDays, DAY_MINUTES, formatClock, formatDay, startOfDay } from '../data/dates'
import { nameTrip } from '../data/db'
import type { DayKey } from '../data/types'
import type { Model } from '../model'
import { lengthOf, type Trip } from '../stats/cities'
import { lastSeen } from '../stats/day'
import { aboutTotal, tellTrip, tripTitle, type DiaryDay } from '../stats/diary'
import { DayRow } from '../ui/DayRow'
import { counted, formatCount, formatKm, formatTimes, formatTripDays } from '../ui/format'
import { DayMap } from '../ui/Maps'
import { MoodSummary } from '../ui/Mood'
import { NameForm } from '../ui/NameForm'
import { OpenStop, useOpenStop } from '../ui/OpenStop'
import { Arrow, Facts, Head } from '../ui/parts'
import { Replay, useReplay } from '../ui/Replay'
import { runShortcut, SHOW_PHOTOS } from '../ui/shortcuts'
import { Stage } from '../ui/Stage'

/** A trip plays in this many steps of a tenth of a second, however long it was. */
const TICKS = 200

/** A whole trip: all its days on one map, which can be replayed, and then each of them. */
export function TripPage({ model, diary, trip, onTrip, onBack, onDay }: {
  model: Model
  diary: DiaryDay[]
  trip: Trip
  onTrip: (trip: Trip) => void
  onBack: () => void
  onDay: (day: DayKey) => void
}) {
  const story = useMemo(() => tellTrip(model, trip, diary), [model, trip, diary])
  const replay = useReplay(story.length, Math.max(10, Math.round(story.length / TICKS)))
  const [naming, setNaming] = useState(false)
  // Another trip starts afresh. The page itself stays, so the focus stays on the arrow that led to it.
  const [shown, setShown] = useState(trip.from)
  if (shown !== trip.from) {
    setShown(trip.from)
    replay.moveTo(story.length)
    setNaming(false)
  }
  // In braces, because newer browsers answer scrollTo with a promise, and React would take it for the effect's cleanup.
  useLayoutEffect(() => { scrollTo(0, 0) }, [])

  const { isSample } = model.data
  const at = model.trips.findIndex(t => t.from === trip.from)
  const [before, after] = [model.trips[at - 1], model.trips[at + 1]]
  const map = useMemo(() => ({ day: `trip from ${trip.from}`, route: story.route, stops: story.stops }), [trip.from, story])
  const open = useOpenStop(map)
  const count = lengthOf(trip)
  const where = trip.name ? tripTitle({ from: trip.from, to: trip.to }, model) : undefined
  const facts = [
    story.steps && [formatCount(story.steps.value), aboutTotal('steps', story.steps, count)],
    story.km && [formatKm(story.km.value), aboutTotal('on foot', story.km, count)],
    story.photos > 0 && [formatCount(story.photos), story.photos === 1 ? 'photo' : 'photos'],
  ].filter(f => f !== undefined && f !== false)
  const sayDay = (minute: number) => formatDay(addDays(trip.from, Math.floor(minute / DAY_MINUTES)), { day: 'numeric', month: 'short' })
  const sayTime = (minute: number) => `${formatClock(minute % DAY_MINUTES)} on ${sayDay(minute)}`

  return (
    <>
      <Head title="Trip" sample={isSample} onBack={onBack} />
      <Stage
        map={story.route.length > 0 && <DayMap story={map} minute={replay.minute} fine open={open.stop?.spot.id} isNaming={open.isNaming} onStop={open.toggle} />}
        top={(
          <div className="day-picker glass">
            <Arrow to="left" label="Earlier trip" isEnd={!before} onClick={() => onTrip(before!)} />
            <p className="day-title">{formatTripDays(trip, true)}</p>
            <Arrow to="right" label="Later trip" isEnd={!after} onClick={() => onTrip(after!)} />
          </div>
        )}
      >
        <div className="split trip-title">
          <div>
            <h2>{tripTitle(trip, model)}</h2>
            <p className="small">{[where, counted(count, 'day')].filter(Boolean).join(' · ')}</p>
          </div>
          {!isSample && !naming && <button className="text-button" onClick={() => setNaming(true)}>{trip.name ? 'Rename' : 'Name this trip'}</button>}
        </div>
        {naming && <NameForm current={trip.name ?? ''} placeholder="Paris, March" label="Name of the trip" onSave={name => nameTrip(trip, name)} onDone={() => setNaming(false)} />}
        <OpenStop open={open} spots={model.spots} say={(from, to) => formatTimes(from, to, sayDay)} canName={!isSample} />
        <Replay replay={replay} beginning={(story.route[0]?.minute ?? 0) - 30} what="trip" say={sayDay} />
        {replay.minute < story.length && <p className="card-note">{lastSeen(story, replay.minute, sayTime)}</p>}
      </Stage>

      {(facts.length > 0 || !isSample) && (
        <section className="card">
          {facts.length > 0 && <Facts facts={facts} />}
          {!isSample && <a className="button wide" href={runShortcut(SHOW_PHOTOS, startOfDay(trip.from))}>Open Photos at this trip</a>}
        </section>
      )}
      <section className="card">
        <div className="card-head"><h2>Day by day</h2></div>
        <MoodSummary days={story.days} />
        <ul className="list">{story.days.map(d => <DayRow key={d.day} line={d} onDay={onDay} />)}</ul>
      </section>
    </>
  )
}
