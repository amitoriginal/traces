import { useMemo, useRef, useState, type ReactNode } from 'react'
import { DAY_MINUTES, formatClock, formatFullDay } from '../data/dates'
import { writeNote } from '../data/db'
import { kindBeside } from '../data/entries'
import type { AddedPlace, DayKey } from '../data/types'
import type { Model } from '../model'
import { lastSeen, tellDay, type DayStory, type Entry, type EntryKind } from '../stats/day'
import { tripTitle, type PlaceRef } from '../stats/diary'
import type { Special } from '../stats/special'
import { Calendar } from '../ui/Calendar'
import { Star } from '../ui/DayRow'
import { factsOf, formatCount, formatDuration, formatKm, formatTimes, formatTripDays } from '../ui/format'
import { glideTo } from '../ui/glide'
import { useKept } from '../ui/kept'
import { DayMap } from '../ui/Maps'
import { Face, MoodPicker } from '../ui/Mood'
import { NameButton, NoteForm } from '../ui/NameForm'
import { OnThisDay } from '../ui/OnThisDay'
import { OpenStop, useOpenStop } from '../ui/OpenStop'
import { Arrow, Chevron, Facts, Hours, SymbolButton } from '../ui/parts'
import { Replay, useReplay } from '../ui/Replay'
import { showPhotos } from '../ui/shortcuts'
import { Stage } from '../ui/Stage'
import type { ToName } from './NamePage'

const KIND_COLORS: Record<EntryKind, string> = { moment: 'var(--moments)', stop: 'var(--places)', event: 'var(--events)', photos: 'var(--photos)', screen: 'var(--screen)' }
const PLAY_STEP = 10
/** Of more things that made a day different, only the most special ones are named. */
const MOST_SPECIAL = 3
const percent = (minutes: number) => `${(minutes / DAY_MINUTES) * 100}%`

/** The whole day at a glance: one row each for Sleep mode, places, meetings and screen time. */
function Lanes({ story, minute }: { story: DayStory; minute: number }) {
  const busiest = Math.max(...(story.hourly ?? []), 1)
  const lanes = [
    { name: 'Sleep mode', shown: story.sleeps.length > 0, parts: story.sleeps.map((s, i) => <i key={i} style={{ left: percent(s.from), width: percent(s.to - s.from), background: KIND_COLORS.moment }} />) },
    { name: 'Places', shown: story.stops.length > 0, parts: story.stops.map((s, i) => <i key={i} style={{ left: percent(s.from), width: percent(s.to - s.from), background: KIND_COLORS.stop }} />) },
    { name: 'Calendar', shown: story.events.length > 0, parts: story.events.map((e, i) => <i key={i} style={{ left: percent(e.from), width: percent(e.to - e.from), background: KIND_COLORS.event }} />) },
    { name: 'Screen', shown: Boolean(story.hourly), parts: story.hourly?.map((s, h) => s > 0 && <i key={h} className="hour" style={{ left: percent(h * 60), width: `calc(${percent(60)} - 1px)`, height: `${(s / busiest) * 100}%`, background: KIND_COLORS.screen }} />) },
  ].filter(l => l.shown)
  if (!lanes.length) return null
  return (
    <div className="lanes" aria-hidden="true">
      {lanes.map(l => <div key={l.name} className="lane"><span>{l.name}</span><div>{l.parts}<b style={{ left: percent(minute) }} /></div></div>)}
      <div className="lane"><span /><Hours /></div>
    </div>
  )
}

/** The day in numbers, and the way to its photos. Nothing at all for a day without either. */
function DayFacts({ story, isSample }: { story: DayStory; isSample: boolean }) {
  const { record, screenSeconds, weather, photos } = story
  const facts = factsOf([
    record?.steps !== undefined && [formatCount(record.steps), record.inProgress ? 'steps so far' : 'steps'],
    record?.distanceKm !== undefined && [formatKm(record.distanceKm), 'on foot'],
    screenSeconds !== undefined && [formatDuration(screenSeconds), 'on screen'],
    photos > 0 && [formatCount(photos), photos === 1 ? 'photo' : 'photos', isSample ? undefined : showPhotos(story.day, 'day')],
    weather !== undefined && [weather, 'weather'],
  ])
  if (!facts.length && !story.allDay.length) return null
  return (
    <section className="card">
      {facts.length > 0 && <Facts facts={facts} />}
      {story.allDay.length > 0 && <p className="card-note">All day: {story.allDay.join(', ')}</p>}
    </section>
  )
}

/** What made this day different from the ones before. Most days have nothing to say here. */
function Different({ specials }: { specials: Special[] }) {
  if (!specials.length) return null
  return (
    <section className="card">
      <div className="card-head"><h2>What made it different</h2></div>
      <ul className="list">
        {specials.slice(0, MOST_SPECIAL).map(s => <li key={s.kind} className="finding"><Star /><div><h3>{s.title}</h3>{s.detail && <p>{s.detail}</p>}</div></li>)}
      </ul>
    </section>
  )
}

/** What the person said about this day: how it was and what they wrote. And the trip it belongs to. */
function DayNotes({ model, day, onTrip, onName }: { model: Model; day: DayKey; onTrip: (day: DayKey) => void; onName: (toName: ToName) => void }) {
  const own = model.notes.get(day)
  const trip = model.tripOf(day)
  const editable = !model.data.isSample
  const [writing, setWriting] = useState(false)
  if (!editable && !own && !trip) return null
  return (
    <section className="card day-notes">
      <div className="card-head">
        <h2>Notes</h2>
        {editable ? <MoodPicker day={day} mood={own?.mood} /> : own?.mood && <Face mood={own.mood} named />}
      </div>
      {writing ? <NoteForm current={own?.note ?? ''} onSave={note => writeNote(day, note)} onDone={() => setWriting(false)} /> : (
        <>
          {own?.note && <p className="day-note">{own.note}</p>}
          {editable && <button className="text-button" onClick={() => setWriting(true)}>{own?.note ? 'Edit the note' : 'Add a note'}</button>}
        </>
      )}
      {trip && (
        <div className="trip">
          <div className="split">
            <span><b>{tripTitle(trip, model)}</b><small className="small">{trip.from === trip.to ? 'A trip of one day' : `Trip, ${formatTripDays(trip)}`}</small></span>
            {editable && <NameButton what="trip" named={Boolean(trip.name)} onClick={() => onName({ what: 'trip', of: trip })} />}
          </div>
          {trip.from !== trip.to && <button className="text-button" onClick={() => onTrip(day)}>See the whole trip</button>}
        </div>
      )}
    </section>
  )
}

function Row({ entry, later, onChoose, onName, canName, onChange }: {
  entry: Entry
  later: boolean
  onChoose: () => void
  onName: (toName: ToName) => void
  canName: boolean
  /** Leads to all that can be changed about a place that was added by hand: its name, its times, and whether it stays. */
  onChange: (added: AddedPlace) => void
}) {
  return (
    <li className={later ? 'later' : undefined}>
      <time>{formatClock(entry.minute)}</time>
      <i style={{ background: KIND_COLORS[entry.kind] }} />
      <div>
        {/* A pencil stands beside the row, and the words for a missing name below it. */}
        <div className={entry.added || entry.spot?.named ? 'split' : undefined}>
          <button className="plain-row" onClick={onChoose}>
            <h3>{entry.title}</h3>
            <span className="small">{[entry.until !== undefined && `until ${formatClock(entry.until)}`, entry.kind === 'stop' && entry.spot && kindBeside(entry.spot), entry.detail, entry.added && 'Added by you'].filter(Boolean).join(' · ')}</span>
          </button>
          {entry.added
            ? <SymbolButton symbol="pencil" label="Change this place" onClick={() => onChange(entry.added!)} />
            : canName && entry.spot && <NameButton what="place" named={entry.spot.named} onClick={() => onName({ what: 'place', of: entry.spot! })} />}
        </div>
      </div>
    </li>
  )
}

export function Day({ model, day, today, onDay, onOpen, onTrip, onPlace, onName, onAdd, notes }: {
  model: Model
  day: DayKey
  /** Given when the newest day is shown, as when the app opens, or today itself. Then the memories are those of today. */
  today?: DayKey
  onDay: (day: DayKey) => void
  /** Opens another day on top of this one, from which someone can come back. */
  onOpen: (day: DayKey) => void
  onTrip: (day: DayKey) => void
  /** Opens all days at a place. */
  onPlace: (place: PlaceRef) => void
  onName: (toName: ToName) => void
  /** Adds a place that no shortcut has saved, or changes one that was added. */
  onAdd: (changed?: AddedPlace) => void
  notes?: ReactNode
}) {
  const { data, spots, spotOf, openDays, lastLoaded } = model
  const story = useMemo(() => tellDay(data, day, spots, spotOf), [data, day, spots, spotOf])
  const replay = useReplay(day, DAY_MINUTES, PLAY_STEP)
  const { minute } = replay
  const [focus, setFocus] = useState<Entry['at']>()
  const open = useOpenStop(story)

  const [choosing, setChoosing] = useState(false)
  // The pressed day disappears with the calendar, so the date takes over. Otherwise VoiceOver starts again at the top.
  const title = useRef<HTMLButtonElement>(null)
  const closeCalendar = (refocus: boolean) => {
    setChoosing(false)
    if (refocus) title.current?.focus({ preventScroll: true })
  }
  const withMap = useMemo(() => new Set(data.points.map(p => p.day)), [data])

  // Another day starts afresh, wherever it was chosen.
  const [shown, setShown] = useState(day)
  if (shown !== day) {
    setShown(day)
    setFocus(undefined)
    setChoosing(false)
  }

  const before = openDays.findLast(d => d < day)
  const after = openDays.find(d => d > day)
  const [eachHour, setEachHour] = useKept('each hour on screen', false)
  const entries = eachHour ? story.entries.flatMap(e => e.hours ?? [e]) : story.entries
  const specials = useMemo(() => model.diary().find(d => d.day === day)?.specials ?? [], [model, day])
  const hasAnything = story.entries.length > 0 || story.record || story.screenSeconds !== undefined || story.allDay.length > 0

  const sayNoMap = hasAnything ? 'No places were saved on this day, so there is no map.'
    : day > lastLoaded ? 'No files are loaded for this day yet.' : 'Nothing was saved on this day.'

  const map = story.route.length > 0 && <DayMap story={story} minute={minute} focus={focus} open={open.stop?.spot.id} onStop={open.toggle} />
  const dates = (
    <>
      <div className="day-picker glass">
        <Arrow to="left" label="Earlier day" isEnd={!before} onClick={() => onDay(before!)} />
        <button ref={title} className="day-title" onClick={() => setChoosing(c => !c)} aria-expanded={choosing}>
          <span>{formatFullDay(day)}</span>
          <Chevron />
        </button>
        <Arrow to="right" label="Later day" isEnd={!after} onClick={() => onDay(after!)} />
      </div>
      {choosing && <Calendar day={day} days={openDays} withMap={withMap} onPick={d => { closeCalendar(true); onDay(d) }} onClose={closeCalendar} />}
    </>
  )

  return (
    <>
      <Stage map={map || undefined} top={dates}>
        {!map && <p className="small">{sayNoMap}</p>}
        <OpenStop {...{ model, open, onPlace }} first={story.day} say={formatTimes} onName={data.isSample ? undefined : spot => onName({ what: 'place', of: spot })} />
        {story.entries.length > 0 && <Replay replay={replay} beginning={story.entries[0]!.minute - 30} what="day" say={formatClock} />}
        {hasAnything && <Lanes story={story} minute={minute} />}
        {minute < DAY_MINUTES && <p className="card-note">{lastSeen(story, minute, formatClock)}</p>}
      </Stage>
      {notes}
      {today && <OnThisDay key={`memories of ${today}`} model={model} date={today} onDay={onOpen} />}

      {hasAnything && <DayFacts story={story} isSample={data.isSample} />}
      <Different specials={specials} />
      <DayNotes key={`notes of ${day}`} model={model} day={day} onTrip={onTrip} onName={onName} />

      {(story.entries.length > 0 || !data.isSample) && (
        <section className="card">
          <div className="card-head">
            <h2>What happened</h2>
            <div className="card-tools">
              {story.entries.some(e => e.hours) && <button className="text-button" onClick={() => setEachHour(!eachHour)}>{eachHour ? 'Show less' : 'Show each hour'}</button>}
              {!data.isSample && entries.length > 0 && <SymbolButton symbol="plus" label="Add a place" onClick={() => onAdd()} />}
            </div>
          </div>
          {!entries.length && (
            <>
              <p className="small">Were you somewhere that Traces doesn’t know about?</p>
              <button className="text-button" onClick={() => onAdd()}>Add a place</button>
            </>
          )}
          <ol className="story">
            {entries.map(e => (
              <Row
                key={e.id}
                entry={e}
                later={e.minute > minute}
                // Once for each place, where it comes up first. The same button under every visit would only repeat itself.
                // One that was added has a pencil of its own, which changes more than the name.
                canName={e.kind === 'stop' && !data.isSample && entries.find(o => o.kind === 'stop' && !o.added && o.spot?.id === e.spot?.id) === e}
                onName={onName}
                onChange={onAdd}
                onChoose={() => {
                  // The map goes there, so what is open below it must not be about another place.
                  if (e.spot?.id !== open.stop?.spot.id) open.close()
                  replay.moveTo(e.minute)
                  if (e.at) setFocus({ ...e.at })
                  glideTo(0)
                }}
              />
            ))}
          </ol>
        </section>
      )}

      {!story.hourly && story.topApps.length > 0 && (
        <section className="card">
          <div className="card-head"><h2>Most used apps</h2></div>
          <p className="small">{story.topApps.map(a => `${a.app} ${formatDuration(a.seconds)}`).join(', ')}</p>
        </section>
      )}
      {!today && <OnThisDay key={`memories of ${day}`} model={model} date={day} withOrdinary onDay={onOpen} />}
    </>
  )
}
