import { useMemo, useRef, useState, type ReactNode } from 'react'
import { DAY_MINUTES, formatClock, formatDay, startOfDay } from '../data/dates'
import { markDay, nameTrip, writeNote } from '../data/db'
import { kindBeside, MARK_NAMES, MARKS } from '../data/entries'
import type { DayKey, DayMark } from '../data/types'
import type { Model } from '../model'
import { lastSeen, tellDay, type DayStory, type Entry, type EntryKind } from '../stats/day'
import { tripTitle } from '../stats/diary'
import type { Special } from '../stats/special'
import type { Spot } from '../stats/spots'
import { Calendar } from '../ui/Calendar'
import { Star } from '../ui/DayRow'
import { formatCount, formatDuration, formatKm, formatTimes, formatTripDays } from '../ui/format'
import { glideTo } from '../ui/glide'
import { useKept } from '../ui/kept'
import { DayMap } from '../ui/Maps'
import { Face, MoodRow } from '../ui/Mood'
import { NameForm, NoteForm } from '../ui/NameForm'
import { OnThisDay } from '../ui/OnThisDay'
import { OpenStop, useOpenStop } from '../ui/OpenStop'
import { Arrow, Chevron, Facts, Hours, Select } from '../ui/parts'
import { Replay, useReplay } from '../ui/Replay'
import { runShortcut, SHOW_PHOTOS } from '../ui/shortcuts'
import { SpotForm } from '../ui/SpotForm'
import { Stage } from '../ui/Stage'

const KIND_COLORS: Record<EntryKind, string> = { moment: 'var(--moments)', stop: 'var(--places)', event: 'var(--events)', photos: 'var(--photos)', screen: 'var(--screen)' }
const PLAY_STEP = 10
/** Of more things that made a day different, only the most special ones are named. */
const MOST_SPECIAL = 3
const percent = (minutes: number) => `${(minutes / DAY_MINUTES) * 100}%`
const MARK_OPTIONS: [string, string][] = [['', 'None'], ...MARKS.map((m): [string, string] => [m, MARK_NAMES[m]])]

/** The whole day at a glance: one row each for sleep, places, meetings and screen time. */
function Lanes({ story, minute }: { story: DayStory; minute: number }) {
  const busiest = Math.max(...(story.hourly ?? []), 1)
  const lanes = [
    { name: 'Sleep', shown: story.sleeps.length > 0, parts: story.sleeps.map((s, i) => <i key={i} style={{ left: percent(s.from), width: percent(s.to - s.from), background: KIND_COLORS.moment }} />) },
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
function DayFacts({ story, withPhotos }: { story: DayStory; withPhotos: boolean }) {
  const { record, screenSeconds, weather, photos } = story
  const facts = [
    record?.steps !== undefined && [formatCount(record.steps), record.inProgress ? 'steps so far' : 'steps'],
    record?.distanceKm !== undefined && [formatKm(record.distanceKm), 'on foot'],
    screenSeconds !== undefined && [formatDuration(screenSeconds), 'on screen'],
    photos > 0 && [formatCount(photos), photos === 1 ? 'photo' : 'photos'],
    weather !== undefined && [weather, 'weather'],
  ].filter(f => f !== false)
  if (!facts.length && !story.allDay.length && !withPhotos) return null
  return (
    <section className="card">
      {facts.length > 0 && <Facts facts={facts} />}
      {story.allDay.length > 0 && <p className="card-note">All day: {story.allDay.join(', ')}</p>}
      {withPhotos && <a className="button wide" href={runShortcut(SHOW_PHOTOS, startOfDay(story.day))}>Open Photos at this day</a>}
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

/** What the person said about this day: how it was, what they wrote and how they marked it. And the trip it belongs to. */
function DayNotes({ model, day, onTrip }: { model: Model; day: DayKey; onTrip: (day: DayKey) => void }) {
  const own = model.notes.get(day)
  const trip = model.tripOf(day)
  const editable = !model.data.isSample
  const [writing, setWriting] = useState(false)
  const [naming, setNaming] = useState(false)
  if (!editable && !own && !trip) return null
  return (
    <section className="card day-notes">
      <div className="card-head"><h2>Notes</h2></div>
      {editable ? <MoodRow day={day} mood={own?.mood} /> : own?.mood && <p className="mood split"><span>Mood</span><Face mood={own.mood} named /></p>}
      {writing ? <NoteForm current={own?.note ?? ''} onSave={note => writeNote(day, note)} onDone={() => setWriting(false)} /> : (
        <>
          {own?.note && <p className="day-note">{own.note}</p>}
          {editable && <button className="text-button" onClick={() => setWriting(true)}>{own?.note ? 'Edit the note' : 'Add a note'}</button>}
        </>
      )}
      {editable ? (
        <div className="split mark">
          <span>Mark the day</span>
          <Select label="Mark the day" options={MARK_OPTIONS} value={own?.mark ?? ''} onChange={v => markDay(day, (v || undefined) as DayMark | undefined)} />
        </div>
      ) : own?.mark && <p className="split mark"><span>Marked as</span><b>{MARK_NAMES[own.mark]}</b></p>}
      {trip && (
        <div className="trip">
          <div className="split">
            <span><b>{tripTitle(trip, model)}</b><small className="small">{trip.from === trip.to ? 'A trip of one day' : `Trip, ${formatTripDays(trip)}`}</small></span>
            {editable && !naming && <button className="text-button" onClick={() => setNaming(true)}>{trip.name ? 'Rename' : 'Name this trip'}</button>}
          </div>
          {naming && <NameForm current={trip.name ?? ''} placeholder="Paris, March" label="Name of the trip" onSave={name => nameTrip(trip, name)} onDone={() => setNaming(false)} />}
          {trip.from !== trip.to && <button className="text-button" onClick={() => onTrip(day)}>See the whole trip</button>}
        </div>
      )}
    </section>
  )
}

function Row({ entry, spots, later, onChoose, naming, onName, canName }: {
  entry: Entry
  /** All places, for the names they have. */
  spots: Map<string, Spot>
  later: boolean
  onChoose: () => void
  naming: boolean
  onName: (open: boolean) => void
  canName: boolean
}) {
  return (
    <li className={later ? 'later' : undefined}>
      <time>{formatClock(entry.minute)}</time>
      <i style={{ background: KIND_COLORS[entry.kind] }} />
      <div>
        <button className="plain-row" onClick={onChoose}>
          <h3>{entry.title}</h3>
          <span className="small">{[entry.until !== undefined && `until ${formatClock(entry.until)}`, entry.kind === 'stop' && entry.spot && kindBeside(entry.spot), entry.detail].filter(Boolean).join(' · ')}</span>
        </button>
        {canName && entry.spot && !naming && <button className="text-button" onClick={() => onName(true)}>{entry.spot.named ? 'Rename' : 'Name this place'}</button>}
        {naming && entry.spot && <SpotForm spot={entry.spot} spots={spots} onDone={() => onName(false)} />}
      </div>
    </li>
  )
}

export function Day({ model, day, today, onDay, onOpen, onTrip, notes }: {
  model: Model
  day: DayKey
  /** Given when the newest day is shown, as when the app opens, or today itself. Then the memories are those of today. */
  today?: DayKey
  onDay: (day: DayKey) => void
  /** Opens another day on top of this one, from which someone can come back. */
  onOpen: (day: DayKey) => void
  onTrip: (day: DayKey) => void
  notes?: ReactNode
}) {
  const { data, spots, spotOf, openDays, lastLoaded } = model
  const story = useMemo(() => tellDay(data, day, spots, spotOf), [data, day, spots, spotOf])
  const replay = useReplay(DAY_MINUTES, PLAY_STEP)
  const { minute } = replay
  const [focus, setFocus] = useState<Entry['at']>()
  const open = useOpenStop(story)
  // The row whose form is open, and its place. A new name can join the place with one nearby, which moves the rows up,
  // and then the form must not stay open under another place.
  const [naming, setNaming] = useState<{ row: string; spot: string }>()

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
    replay.moveTo(DAY_MINUTES)
    setNaming(undefined)
    setFocus(undefined)
    setChoosing(false)
    open.setNaming(false)
  }

  const before = openDays.findLast(d => d < day)
  const after = openDays.find(d => d > day)
  const [eachHour, setEachHour] = useKept('each hour on screen', false)
  const entries = eachHour ? story.entries.flatMap(e => e.hours ?? [e]) : story.entries
  const specials = useMemo(() => model.diary().find(d => d.day === day)?.specials ?? [], [model, day])
  const hasAnything = story.entries.length > 0 || story.record || story.screenSeconds !== undefined || story.allDay.length > 0

  const sayNoMap = hasAnything ? 'No places were saved on this day, so there is no map.'
    : day > lastLoaded ? 'No files are loaded for this day yet.' : 'Nothing was saved on this day.'

  const map = story.route.length > 0 && <DayMap story={story} minute={minute} focus={focus} open={open.stop?.spot.id} isNaming={open.isNaming} onStop={open.toggle} />
  const dates = (
    <>
      <div className="day-picker glass">
        <Arrow to="left" label="Earlier day" isEnd={!before} onClick={() => onDay(before!)} />
        <button ref={title} className="day-title" onClick={() => setChoosing(c => !c)} aria-expanded={choosing}>
          <span>{formatDay(day, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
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
        <OpenStop open={open} spots={spots} say={formatTimes} canName={!data.isSample} onNaming={() => setNaming(undefined)} />
        {story.entries.length > 0 && <Replay replay={replay} beginning={story.entries[0]!.minute - 30} what="day" say={formatClock} />}
        {hasAnything && <Lanes story={story} minute={minute} />}
        {minute < DAY_MINUTES && <p className="card-note">{lastSeen(story, minute, formatClock)}</p>}
      </Stage>
      {notes}
      {today && <OnThisDay key={`memories of ${today}`} model={model} date={today} onDay={onOpen} />}

      {!hasAnything && <DayNotes key={`notes of ${day}`} model={model} day={day} onTrip={onTrip} />}
      {hasAnything && (
        <>
          <DayFacts story={story} withPhotos={!data.isSample} />
          <Different specials={specials} />
          <DayNotes key={`notes of ${day}`} model={model} day={day} onTrip={onTrip} />

          {story.entries.length > 0 && (
            <section className="card">
              <div className="card-head">
                <h2>What happened</h2>
                {story.entries.some(e => e.hours) && <button className="text-button" onClick={() => setEachHour(!eachHour)}>{eachHour ? 'Show less' : 'Show each hour'}</button>}
              </div>
              <ol className="story">
                {entries.map(e => (
                  <Row
                    key={e.id}
                    entry={e}
                    spots={spots}
                    later={e.minute > minute}
                    // Once for each place, where it comes up first. The same button under every visit would only repeat itself.
                    canName={e.kind === 'stop' && !data.isSample && entries.find(o => o.kind === 'stop' && o.spot?.id === e.spot?.id) === e}
                    naming={naming?.row === e.id && naming.spot === e.spot?.id}
                    onName={is => {
                      // One form at a time. A second one for the same place would still hold what the first one has changed.
                      open.setNaming(false)
                      setNaming(is && e.spot ? { row: e.id, spot: e.spot.id } : undefined)
                    }}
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
        </>
      )}
      {!today && <OnThisDay key={`memories of ${day}`} model={model} date={day} withOrdinary onDay={onOpen} />}
    </>
  )
}
