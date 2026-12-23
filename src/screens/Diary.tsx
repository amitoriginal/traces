import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { daysBetween, formatDay } from '../data/dates'
import { KIND_NAMES } from '../data/entries'
import type { DayKey } from '../data/types'
import type { Model } from '../model'
import type { Trip } from '../stats/cities'
import { daysAt, eventsFound, findDays, specialFor, tripTitle, type DiaryDay } from '../stats/diary'
import { DayRow } from '../ui/DayRow'
import { formatCount, formatTripDays } from '../ui/format'
import { Chevron, Choice, DIARY_PARTS, Head, Select } from '../ui/parts'
import type { DiaryView } from '../ui/place'
import { TripPage } from './Trip'

/** So many months are drawn at first, and again each time the end of the list comes near. Ten years at once take seconds. */
const MONTHS = 3
/** How far below the screen the next months are drawn already, in pixels, so scrolling never runs into the end. */
const AHEAD = 1600

const monthOf = (day: DayKey) => day.slice(0, 7)
const fullDate = (day: DayKey) => formatDay(day, { day: 'numeric', month: 'short', year: 'numeric' })
const counted = (n: number, word: string) => `${formatCount(n)} ${n === 1 ? word : `${word}s`}`

interface DiaryProps {
  model: Model
  view: DiaryView
  onView: (view: DiaryView) => void
  onDay: (day: DayKey) => void
  /** How far the list was scrolled, so it can be left for a day or a trip and found again as it was. */
  scrollRef: RefObject<number>
  notes: ReactNode
}

/** All days as a list to scroll and search, or one trip. */
export function Diary(props: DiaryProps) {
  const { model, view, onView, onDay } = props
  const diary = model.diary()
  const trip = view.trip ? model.tripOf(view.trip) : undefined
  if (!trip) return <DiaryList {...props} diary={diary} />
  return <TripPage key={trip.from} model={model} diary={diary} trip={trip} onTrip={t => onView({ ...view, trip: t.from })} onBack={() => onView({ ...view, trip: undefined })} onDay={onDay} />
}

/** A trip of several days, above the first of them that the list shows. */
const isLong = (trip: Trip) => trip.from !== trip.to

function Month({ month, days, text, model, onDay, onTrip }: { month: string; days: DiaryDay[]; text: string; model: Model; onDay: (day: DayKey) => void; onTrip: (trip: Trip) => void }) {
  // The days of a trip stand together below its name.
  const blocks: { trip?: Trip; days: DiaryDay[] }[] = []
  for (const d of days) {
    const trip = d.trip && isLong(d.trip) ? d.trip : undefined
    const last = blocks.at(-1)
    if (last && last.trip === trip) last.days.push(d)
    else blocks.push({ trip, days: [d] })
  }
  const rows = (list: DiaryDay[]) => list.map(d => <DayRow key={d.day} line={d} special={specialFor(d, text)} also={text ? eventsFound(d, text) : undefined} onDay={onDay} />)
  return (
    <section className="card month" data-month={month}>
      <h2>{formatDay(`${month}-01`, { month: 'long', year: 'numeric' })}</h2>
      {blocks.map(({ trip, days: list }) => (trip ? (
        <div key={list[0].day} className="trip-days">
          <button className="plain-row split" onClick={() => onTrip(trip)}>
            <span><b>{tripTitle(trip, model)}</b><small className="small">{formatTripDays(trip)}</small></span>
            <Chevron to="right" />
          </button>
          <ul className="list diary">{rows(list)}</ul>
        </div>
      ) : <ul key={list[0].day} className="list diary">{rows(list)}</ul>))}
    </section>
  )
}

function Trips({ trips, diary, model, onTrip }: { trips: Trip[]; diary: DiaryDay[]; model: Model; onTrip: (trip: Trip) => void }) {
  const photos = useMemo(() => {
    const count = new Map<Trip, number>()
    for (const d of diary) if (d.trip) count.set(d.trip, (count.get(d.trip) ?? 0) + d.photos)
    return count
  }, [diary])
  return [...Map.groupBy(trips, t => t.from.slice(0, 4))].map(([year, list]) => (
    <section key={year} className="card">
      <h2>{year}</h2>
      <ul className="list">
        {list.map(t => (
          <li key={t.from}>
            <button className="plain-row split" onClick={() => onTrip(t)}>
              <span>
                <b>{tripTitle(t, model)}</b>
                <small className="small">{[formatTripDays(t), counted(daysBetween(t.from, t.to) + 1, 'day'), photos.get(t) ? counted(photos.get(t)!, 'photo') : ''].filter(Boolean).join(' · ')}</small>
              </span>
              <Chevron to="right" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  ))
}

/** The name of the place whose days are shown, unless it is gone since other files were loaded. */
function placeShown({ areas, spots }: Model, place: DiaryView['place']) {
  if (!place) return undefined
  if (place.kind === 'area') return areas.find(a => a.id === place.id)?.name
  const spot = spots.get(place.id)
  const kind = spot?.kind && KIND_NAMES[spot.kind]
  return spot && (kind && kind.toLowerCase() !== spot.name.toLowerCase() ? `${spot.name}, ${kind}` : spot.name)
}

function DiaryList({ model, diary, view, onView, onDay, scrollRef, notes }: DiaryProps & { diary: DiaryDay[] }) {
  // The field answers every key at once. The list follows a moment later.
  const text = useDeferredValue(view.text).trim()
  const place = placeShown(model, view.place)
  const days = useMemo(() => {
    const there = place !== undefined && view.place ? daysAt(model, view.place) : undefined
    return findDays(there ? diary.filter(d => there.has(d.day)) : diary, text)
  }, [model, diary, place, view.place, text])
  const months = useMemo(() => [...Map.groupBy(days, d => monthOf(d.day))], [days])
  const trips = useMemo(() => [...new Set(days.flatMap(d => d.trip ?? []))], [days])
  const showsDays = view.part === 'days'

  const list = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLInputElement>(null)
  // Another search starts with the newest months again.
  const [drawn, setDrawn] = useState({ of: days, most: MONTHS })
  if (drawn.of !== days) setDrawn({ of: days, most: MONTHS })
  const { most } = drawn
  const drawMonths = (count: number) => setDrawn({ of: days, most: count })

  // Coming back from a day or a trip, the list grows until it reaches the place where it was left. It doubles each time,
  // because React stops a page that draws itself again and again.
  const goBackTo = useRef<number | 'done'>(undefined)
  useLayoutEffect(() => {
    if (goBackTo.current === 'done') return
    // Kept here, because the list below already notes where it is while it still grows.
    goBackTo.current ??= scrollRef.current
    if (showsDays && most < months.length && document.documentElement.scrollHeight < goBackTo.current + innerHeight) return drawMonths(most * 2)
    scrollTo(0, goBackTo.current)
    goBackTo.current = 'done'
  })

  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!end.current || most >= months.length) return
    // Made anew after every step, because it only speaks up when the end comes near, not when it is still near.
    const watcher = new IntersectionObserver(([entry]) => entry.isIntersecting && setDrawn(d => ({ ...d, most: d.most + MONTHS })), { rootMargin: `${AHEAD}px 0px` })
    watcher.observe(end.current)
    return () => watcher.disconnect()
  }, [most, months, showsDays])

  // Follows the list, so the menu at the top always says which month is on screen. It stops listening the moment the
  // list goes, because the next screen scrolls to its own top right after, and that isn't where the list was left.
  const [inView, setInView] = useState<string>()
  useLayoutEffect(() => {
    let frame = 0
    const look = () => {
      frame = 0
      scrollRef.current = scrollY
      const cards = [...(list.current?.querySelectorAll<HTMLElement>('[data-month]') ?? [])]
      setInView(cards.findLast(c => c.getBoundingClientRect().top < innerHeight / 3)?.dataset.month)
    }
    const moved = () => { frame ||= requestAnimationFrame(look) }
    moved()
    addEventListener('scroll', moved, { passive: true })
    return () => {
      removeEventListener('scroll', moved)
      cancelAnimationFrame(frame)
    }
  }, [scrollRef, months, showsDays])

  const goTo = (month: string) => {
    const at = months.findIndex(([m]) => m === month)
    // Drawn before the jump, with a few more below, so the chosen month can reach the top.
    if (at + MONTHS > most) flushSync(() => drawMonths(at + MONTHS))
    list.current?.querySelector(`[data-month="${month}"]`)?.scrollIntoView({ block: 'start' })
  }
  const onTrip = (trip: Trip) => onView({ ...view, trip: trip.from })
  const month = months.some(([m]) => m === inView) ? inView! : months[0]?.[0]
  const facts = days.length > 0 && [
    [formatCount(days.length), days.length === 1 ? 'day' : 'days'],
    [fullDate(days[0].day), days.length === 1 ? 'the only one' : 'the last one'],
    ...(days.length > 1 ? [[fullDate(days.at(-1)!.day), 'the first one']] : []),
  ]

  return (
    <>
      <Head title="Diary" sample={model.data.isSample}>
        {showsDays && months.length > 1 && <Select floating label="Month" value={month} options={months.map(([m]) => [m, formatDay(`${m}-01`, { month: 'short', year: 'numeric' })])} onChange={goTo} />}
      </Head>
      {notes}
      <form className="search glass" role="search" onSubmit={e => { e.preventDefault(); field.current?.blur() }}>
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="8.500" cy="8.500" r="5.500" /><path d="m13 13 4 4" /></svg>
        <input ref={field} type="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false} value={view.text} onChange={e => onView({ ...view, text: e.target.value })} placeholder="Places, trips, notes" aria-label="Search the diary" />
        {view.text && (
          <button type="button" aria-label="Clear the search" onClick={() => { onView({ ...view, text: '' }); field.current?.focus() }}>
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m5.500 5.500 9 9m0-9-9 9" /></svg>
          </button>
        )}
      </form>
      <Choice label="What to list" options={DIARY_PARTS} value={view.part} onChange={part => onView({ ...view, part })} />

      {(place !== undefined || text) && (
        <section className="card found" role="status">
          {place !== undefined && (
            <div className="split">
              <h2>{place}</h2>
              <button className="text-button" onClick={() => onView({ ...view, place: undefined })}>All days</button>
            </div>
          )}
          {facts ? <dl className="facts">{facts.map(([value, label]) => <div key={label}><dd>{value}</dd><dt>{label}</dt></div>)}</dl> : (
            <p>Nothing found{text && <> for “{text}”</>}. <span className="small">Single places can be found once they have a name, which you can give them on the Day and Map tabs.</span></p>
          )}
        </section>
      )}
      {showsDays
        ? <><div ref={list}>{months.slice(0, most).map(([m, list]) => <Month key={m} month={m} days={list} text={text} model={model} onDay={onDay} onTrip={onTrip} />)}</div><div ref={end} /></>
        : trips.length > 0
          ? <Trips trips={trips} diary={diary} model={model} onTrip={onTrip} />
          : days.length > 0 && <section className="card"><p>No trips here. <span className="small">A trip is one or more days in a row away from the cities you live in.</span></p></section>}
    </>
  )
}
