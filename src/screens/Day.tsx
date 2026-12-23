import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { addDays, formatClock, formatDay } from '../data/dates'
import { markDay, nameSpot, nameTrip, writeNote } from '../data/db'
import { KIND_NAMES, MARK_NAMES, MARKS } from '../data/entries'
import type { DayKey, DayMark } from '../data/types'
import type { Model } from '../model'
import { DAY_MINUTES, placeAt, tellDay, type DayStory, type Entry, type EntryKind } from '../stats/day'
import { Calendar } from '../ui/Calendar'
import { formatCount, formatDuration } from '../ui/format'
import { NameForm, NoteForm } from '../ui/NameForm'
import { Chevron, Select } from '../ui/parts'
import { Stage } from '../ui/Stage'

const DayMap = lazy(() => import('../map/DayMap'))

const KIND_COLORS: Record<EntryKind, string> = { stop: 'var(--places)', event: 'var(--events)', photos: 'var(--photos)', screen: 'var(--screen)' }
const PLAY_STEP = 10
const percent = (minutes: number) => `${(minutes / DAY_MINUTES) * 100}%`
const MARK_OPTIONS: [string, string][] = [['', 'None'], ...MARKS.map((m): [string, string] => [m, MARK_NAMES[m]])]
const shortDay = (day: DayKey) => formatDay(day, { day: 'numeric', month: 'short' })

/** The whole day at a glance: one row for places, one for meetings, one for screen time. */
function Lanes({ story, minute }: { story: DayStory; minute: number }) {
  const busiest = Math.max(...(story.hourly ?? []), 1)
  const lanes = [
    { name: 'Places', shown: story.stops.length > 0, parts: story.stops.map((s, i) => <i key={i} style={{ left: percent(s.from), width: percent(s.to - s.from), background: KIND_COLORS.stop }} />) },
    { name: 'Calendar', shown: story.events.length > 0, parts: story.events.map((e, i) => <i key={i} style={{ left: percent(e.from), width: percent(e.to - e.from), background: KIND_COLORS.event }} />) },
    { name: 'Screen', shown: Boolean(story.hourly), parts: story.hourly?.map((s, h) => s > 0 && <i key={h} className="hour" style={{ left: percent(h * 60), width: `calc(${percent(60)} - 1px)`, height: `${(s / busiest) * 100}%`, background: KIND_COLORS.screen }} />) },
  ].filter(l => l.shown)
  if (!lanes.length) return null
  return (
    <div className="lanes" aria-hidden="true">
      {lanes.map(l => <div key={l.name} className="lane"><span>{l.name}</span><div>{l.parts}<b style={{ left: percent(minute) }} /></div></div>)}
      <div className="lane hours"><span /><div>{[0, 6, 12, 18].map(h => <em key={h} style={{ left: percent(h * 60) }}>{formatClock(h * 60)}</em>)}</div></div>
    </div>
  )
}

/** The day in numbers, or nothing at all for a day that has none. */
function Facts({ story }: { story: DayStory }) {
  const { record, screenSeconds, weather, photos } = story
  const facts = [
    record?.steps !== undefined && [formatCount(record.steps), record.inProgress ? 'steps so far' : 'steps'],
    record?.distanceKm !== undefined && [`${record.distanceKm.toFixed(1)} km`, 'on foot'],
    screenSeconds !== undefined && [formatDuration(screenSeconds), 'on screen'],
    photos > 0 && [formatCount(photos), photos === 1 ? 'photo' : 'photos'],
    weather !== undefined && [weather, 'weather'],
  ].filter(f => f !== false)
  if (!facts.length && !story.allDay.length) return null
  return (
    <section className="card">
      {facts.length > 0 && <dl className="facts">{facts.map(([value, label]) => <div key={label}><dd>{value}</dd><dt>{label}</dt></div>)}</dl>}
      {story.allDay.length > 0 && <p className="card-note">All day: {story.allDay.join(', ')}</p>}
    </section>
  )
}

/** The kind of a place, unless its name already says it. */
function kindOf({ kind, spot }: Entry) {
  const name = kind === 'stop' && spot?.kind ? KIND_NAMES[spot.kind] : undefined
  return name && name.toLowerCase() !== spot!.name.toLowerCase() ? name : undefined
}

/** What the person wrote about this day, how they marked it, and the trip it belongs to. */
function DayNotes({ model, day }: { model: Model; day: DayKey }) {
  const own = model.notes.get(day)
  const trip = model.tripOf(day)
  const editable = !model.data.isSample
  const [writing, setWriting] = useState(false)
  const [naming, setNaming] = useState(false)
  if (!editable && !own && !trip?.name) return null
  const span = trip && (trip.from === trip.to ? shortDay(trip.from) : `${shortDay(trip.from)} to ${shortDay(trip.to)}`)
  return (
    <section className="card day-notes">
      <div className="card-head"><h2>Notes</h2></div>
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
      {trip && (editable || trip.name) && (
        <div className="trip">
          <div className="split">
            <span><b>{trip.name ?? 'A trip'}</b><small className="small">{span}</small></span>
            {editable && !naming && <button className="text-button" onClick={() => setNaming(true)}>{trip.name ? 'Rename' : 'Name this trip'}</button>}
          </div>
          {naming && <NameForm current={trip.name ?? ''} placeholder="Goa, March" label="Name of the trip" onSave={name => nameTrip(trip, name)} onDone={() => setNaming(false)} />}
        </div>
      )}
    </section>
  )
}

function Row({ entry, later, onChoose, naming, onName, canName }: {
  entry: Entry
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
          <span className="small">{[entry.until !== undefined && `until ${formatClock(entry.until)}`, kindOf(entry), entry.detail].filter(Boolean).join(' · ')}</span>
        </button>
        {canName && entry.spot && !naming && <button className="text-button" onClick={() => onName(true)}>{entry.spot.named ? 'Rename' : 'Name this place'}</button>}
        {naming && entry.spot && <NameForm current={entry.spot.named ? entry.spot.name : ''} currentKind={entry.spot.kind} withKind onSave={(name, kind) => nameSpot(entry.spot!, name, kind)} onDone={() => onName(false)} />}
      </div>
    </li>
  )
}

export function Day({ model, day, onDay, notes }: { model: Model; day: DayKey; onDay: (day: DayKey) => void; notes?: ReactNode }) {
  const { data, spots, spotOf, daysWithData } = model
  const story = useMemo(() => tellDay(data, day, spots, spotOf), [data, day, spots, spotOf])
  const [minute, setMinute] = useState(DAY_MINUTES)
  const [playing, setPlaying] = useState(false)
  const [focus, setFocus] = useState<Entry['at']>()
  // The row whose form is open, and its place. A new name can join the place with one nearby, which moves the rows up,
  // and then the form must not stay open under another place.
  const [naming, setNaming] = useState<{ row: string; spot: string }>()

  const [choosing, setChoosing] = useState(false)
  // The pressed day disappears with the calendar, so the date takes over. Otherwise VoiceOver starts again at the top.
  const title = useRef<HTMLButtonElement>(null)
  const closeCalendar = useCallback((refocus: boolean) => {
    setChoosing(false)
    if (refocus) title.current?.focus({ preventScroll: true })
  }, [])
  const withMap = useMemo(() => new Set(data.points.map(p => p.day)), [data])

  // Another day starts afresh, wherever it was chosen.
  const [shown, setShown] = useState(day)
  if (shown !== day) {
    setShown(day)
    setMinute(DAY_MINUTES)
    setPlaying(false)
    setNaming(undefined)
    setFocus(undefined)
    setChoosing(false)
  }

  // Ends by itself at midnight, so no timer keeps running in the background.
  const running = playing && minute < DAY_MINUTES
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setMinute(m => Math.min(DAY_MINUTES, m + PLAY_STEP)), 100)
    return () => clearInterval(timer)
  }, [running])

  const play = () => {
    if (running) return setPlaying(false)
    if (minute >= DAY_MINUTES) setMinute(Math.max(0, (story.entries[0]?.minute ?? 0) - 30))
    setPlaying(true)
  }

  const before = daysWithData.findLast(d => d < day)
  const after = daysWithData.find(d => d > day)
  const yearAgo = [addDays(day, -365), addDays(day, -364)].find(d => daysWithData.includes(d))
  const here = minute < DAY_MINUTES ? placeAt(story.route, minute) : undefined
  const saved = placeAt(story.route.filter(p => !p.photo), minute)
  const stopNow = story.stops.findLast(s => s.from <= minute)
  const hasAnything = story.entries.length > 0 || story.record || story.screenSeconds !== undefined || story.allDay.length > 0

  const map = story.route.length > 0 && (
    <Suspense fallback={<div className="map"><p className="map-message">Opening the map…</p></div>}>
      <DayMap story={story} minute={minute} focus={focus} />
    </Suspense>
  )
  const dates = (
    <>
      <div className="day-picker glass">
        <button onClick={() => before && onDay(before)} disabled={!before} aria-label="Earlier day"><Chevron to="left" /></button>
        <button ref={title} className="day-title" onClick={() => setChoosing(c => !c)} aria-expanded={choosing}>
          <span>{formatDay(day, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
          <Chevron />
        </button>
        <button onClick={() => after && onDay(after)} disabled={!after} aria-label="Later day"><Chevron to="right" /></button>
      </div>
      {choosing && <Calendar day={day} days={daysWithData} withMap={withMap} onPick={d => { closeCalendar(true); onDay(d) }} onClose={closeCalendar} />}
    </>
  )

  return (
    <>
      <Stage map={map || undefined} top={dates}>
        {!map && <p className="small">{hasAnything ? 'No places were saved on this day, so there is no map.' : 'Nothing was saved on this day.'}</p>}
        {story.entries.length > 0 && (
          <div className="scrub">
            <button onClick={play} aria-label={running ? 'Pause' : 'Play the day'}>
              <svg width="20" height="20" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><path d={running ? 'M4 3h3.500v12H4zM10.500 3H14v12h-3.500z' : 'M5 2.800v12.400L15 9z'} /></svg>
            </button>
            <input type="range" min={0} max={DAY_MINUTES} step={5} value={minute} onChange={e => { setPlaying(false); setMinute(Number(e.target.value)) }} aria-label="Time of day" aria-valuetext={minute < DAY_MINUTES ? formatClock(minute) : 'Whole day'} />
            <output>{minute < DAY_MINUTES ? formatClock(minute) : 'Whole day'}</output>
          </div>
        )}
        {hasAnything && <Lanes story={story} minute={minute} />}
        {minute < DAY_MINUTES && <p className="card-note">{stopNow && saved ? `Last saved place: ${stopNow.spot.name}, at ${formatClock(saved.minute)}` : here ? `Last photo at ${formatClock(here.minute)}` : 'No place saved yet at this time'}</p>}
      </Stage>
      {notes}

      {!hasAnything && <DayNotes key={day} model={model} day={day} />}
      {hasAnything && (
        <>
          <Facts story={story} />
          <DayNotes key={day} model={model} day={day} />

          {story.entries.length > 0 && (
            <section className="card">
              <div className="card-head"><h2>What happened</h2></div>
              <ol className="story">
                {story.entries.map(e => (
                  <Row
                    key={e.id}
                    entry={e}
                    later={e.minute > minute}
                    canName={e.kind === 'stop' && !data.isSample}
                    naming={naming?.row === e.id && naming.spot === e.spot?.id}
                    onName={open => setNaming(open && e.spot ? { row: e.id, spot: e.spot.id } : undefined)}
                    onChoose={() => {
                      setPlaying(false)
                      setMinute(e.minute)
                      if (e.at) setFocus({ ...e.at })
                      scrollTo({ top: 0, behavior: 'smooth' })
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
      {yearAgo && <button className="button wide" onClick={() => { onDay(yearAgo); scrollTo(0, 0) }}>See a year earlier</button>}
    </>
  )
}
