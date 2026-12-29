import { useContext, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { formatDay } from '../data/dates'
import { kindBeside } from '../data/entries'
import type { DayKey } from '../data/types'
import type { Model } from '../model'
import type { Trip } from '../stats/cities'
import type { Calendar } from '../stats/daily'
import { daysAt, eventsFound, findDays, placeNow, specialFor, tripTitle, yearsOf, type DiaryDay } from '../stats/diary'
import { compareYears } from '../stats/year'
import { DayRow } from '../ui/DayRow'
import { formatCount, formatTripDays } from '../ui/format'
import { KeptHere } from '../ui/kept'
import { MoodSummary } from '../ui/Mood'
import { Chevron, Choice, DIARY_PARTS, Facts, Head, Select } from '../ui/parts'
import type { DiaryView } from '../ui/place'
import { TripRows } from '../ui/TripRows'
import { YearBars } from '../ui/YearBars'
import { TripPage } from './Trip'

/** So many months are drawn at first, and again each time the end of the list comes near. Ten years at once take seconds. */
const MONTHS = 3
/** How far below the screen the next months are drawn already, in pixels, so scrolling never runs into the end. */
const AHEAD = 1600

const monthOf = (day: DayKey) => day.slice(0, 7)
const fullDate = (day: DayKey) => formatDay(day, { day: 'numeric', month: 'short', year: 'numeric' })

interface DiaryProps {
  model: Model
  view: DiaryView
  onView: (view: DiaryView) => void
  /** Opens a trip on top of what is shown, and leaves it again. */
  onOpen: (view: DiaryView) => void
  onBack: () => void
  /** Opens a year or a month on the Map. */
  onPeriod: (period: Calendar) => void
  onDay: (day: DayKey) => void
  /** How far the list was scrolled, so it can be left for a day or a trip and found again as it was. */
  scrollRef: RefObject<number>
  notes: ReactNode
}

/** All days as a list to scroll and search, or one trip. */
export function Diary(props: DiaryProps) {
  const { model, view, onView, onBack, onDay } = props
  const diary = model.diary()
  const place = useMemo(() => placeNow(model, view.place), [model, view.place])
  const trip = view.trip ? model.tripOf(view.trip) : undefined
  if (trip) return <TripPage model={model} diary={diary} trip={trip} onTrip={t => onView({ ...view, trip: t.from })} onBack={onBack} onDay={onDay} />
  // A list of its own for each place, so going back from one to all days finds the place where that one was left.
  return <DiaryList key={place ? `${place.kind} ${place.id}` : 'all'} {...props} view={{ ...view, place }} diary={diary} />
}

/** A trip of several days, above the first of them that the list shows. */
const isLong = (trip: Trip) => trip.from !== trip.to

/** A heading that opens a year or a month on the Map. */
const OpensPeriod = ({ children, label, onClick }: { children: string; label?: string; onClick: () => void }) => (
  <h2><button className="plain-row split title-row" aria-label={label} onClick={onClick}><span>{children}</span><Chevron to="right" /></button></h2>
)

function Month({ month, days, text, model, onDay, onTrip, onMonth }: { month: string; days: DiaryDay[]; text: string; model: Model; onDay: (day: DayKey) => void; onTrip: (trip: Trip) => void; onMonth: () => void }) {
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
      <OpensPeriod onClick={onMonth}>{formatDay(`${month}-01`, { month: 'long', year: 'numeric' })}</OpensPeriod>
      {blocks.map(({ trip, days: list }) => (trip ? (
        <div key={list[0]!.day} className="trip-days">
          <button className="plain-row split" onClick={() => onTrip(trip)}>
            <span><b>{tripTitle(trip, model)}</b><small className="small">{formatTripDays(trip)}</small></span>
            <Chevron to="right" />
          </button>
          <ul className="list">{rows(list)}</ul>
        </div>
      ) : <ul key={list[0]!.day} className="list">{rows(list)}</ul>))}
    </section>
  )
}

/** The trips of each year, below a heading that opens the year itself. A year without any trip has one too. */
function Trips({ trips, years, diary, model, onTrip, onYear }: { trips: Trip[]; years: string[]; diary: DiaryDay[]; model: Model; onTrip: (trip: Trip) => void; onYear: (year: string) => void }) {
  const byYear = Map.groupBy(trips, t => t.from.slice(0, 4))
  const withPlaces = new Set([...model.areaOfDay.keys()].map(day => day.slice(0, 4)))
  const sayNone = (year: string) => {
    // Without any place, nobody knows whether there were trips.
    if (!withPlaces.has(year)) return 'No places are known.'
    // Each trip is listed once, but the Map has it for this year too.
    const over = trips.find(t => t.from < year && t.to >= year)
    return over ? `Only the trip over New Year, listed under ${over.from.slice(0, 4)}.` : 'No trips.'
  }
  return years.map(year => (
    <section key={year} className="card">
      <OpensPeriod label={`The year ${year}`} onClick={() => onYear(year)}>{year}</OpensPeriod>
      {byYear.has(year) ? <TripRows trips={byYear.get(year)!} diary={diary} model={model} onTrip={onTrip} /> : <p className="small">{sayNone(year)}</p>}
    </section>
  ))
}

/** The name of the place whose days are shown, unless it is gone since other files were loaded. */
function placeShown({ areas, spots }: Model, place: DiaryView['place']) {
  if (!place) return undefined
  if (place.kind === 'area') return areas.find(a => a.id === place.id)?.name
  const spot = spots.get(place.id)
  return spot && [spot.name, kindBeside(spot)].filter(Boolean).join(', ')
}

function DiaryList({ model, diary, view, onView, onOpen, onPeriod, onDay, scrollRef, notes }: DiaryProps & { diary: DiaryDay[] }) {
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
  // The row that was tapped, and where it stood on the screen. A name that was given on its day can stand in hundreds of
  // rows above it, and then the same number of pixels leads to another month.
  const kept = useContext(KeptHere)
  const noteRow = (tapped: Element) => {
    // The name of a trip or a month stands right above its first day.
    const row = tapped.closest<HTMLElement>('[data-day]') ?? tapped.closest('.trip-days, .month')?.querySelector<HTMLElement>('[data-day]')
    if (row) kept.set('tapped row', { day: row.dataset.day!, top: row.getBoundingClientRect().top })
  }
  useLayoutEffect(() => {
    if (goBackTo.current === 'done') return
    // Kept here, because the list below already notes where it is while it still grows.
    goBackTo.current ??= scrollRef.current
    const tapped = kept.get('tapped row') as { day: DayKey; top: number } | undefined
    const isListed = showsDays && tapped !== undefined && days.some(d => d.day === tapped.day)
    const row = isListed ? list.current?.querySelector(`[data-day="${tapped.day}"]`) : undefined
    if (showsDays && most < months.length && (isListed ? !row : document.documentElement.scrollHeight < goBackTo.current + innerHeight)) return drawMonths(most * 2)
    scrollTo(0, row ? scrollY + row.getBoundingClientRect().top - tapped!.top : goBackTo.current)
    goBackTo.current = 'done'
    // Only this way back leads to that row. Another list, such as all days after those at one place, starts at its top.
    kept.delete('tapped row')
  })

  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!end.current || most >= months.length) return
    // Made anew after every step, because it only speaks up when the end comes near, not when it is still near.
    const watcher = new IntersectionObserver(([entry]) => entry?.isIntersecting && setDrawn(d => ({ ...d, most: d.most + MONTHS })), { rootMargin: `${AHEAD}px 0px` })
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
  const onTrip = (trip: Trip) => onOpen({ ...view, trip: trip.from })
  const openYear = (year: string) => onPeriod(year as Calendar)
  // With a search or a place, only the years that have something of it.
  const years = place !== undefined || text ? [...new Set(trips.map(t => t.from.slice(0, 4)))] : yearsOf(model.daysWithData)
  // They compare whole years, so a search or a place has nothing of them. One year alone has nothing to be compared with.
  const compared = useMemo(() => compareYears(model), [model])
  const month = months.some(([m]) => m === inView) ? inView! : months[0]?.[0]
  const facts = days.length > 0 && [
    [formatCount(days.length), days.length === 1 ? 'day' : 'days'],
    [fullDate(days[0]!.day), days.length === 1 ? 'the only one' : 'the last one'],
    ...(days.length > 1 ? [[fullDate(days.at(-1)!.day), 'the first one']] : []),
  ]

  return (
    <>
      <Head title="Diary" sample={model.data.isSample}>
        {showsDays && months.length > 1 && <Select floating label="Month" value={month!} options={months.map(([m]) => [m, formatDay(`${m}-01`, { month: 'short', year: 'numeric' })])} onChange={goTo} />}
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
            <div className="split trip-title">
              <h2>{place}</h2>
              <button className="text-button" onClick={() => onView({ ...view, place: undefined })}>All days</button>
            </div>
          )}
          {facts ? <Facts facts={facts} /> : (
            <p>Nothing found{text && <> for “{text}”</>}. <span className="small">A single place can be found once you have named it in the Day or Map tab.</span></p>
          )}
          {place !== undefined && !text && <MoodSummary days={days} />}
        </section>
      )}
      {showsDays
        ? <><div ref={list} onClickCapture={e => noteRow(e.target as Element)}>{months.slice(0, most).map(([m, list]) => <Month key={m} month={m} days={list} text={text} model={model} onDay={onDay} onTrip={onTrip} onMonth={() => onPeriod(m as Calendar)} />)}</div><div ref={end} /></>
        : (
          <>
            {place === undefined && !text && compared.length > 1 && <YearBars years={compared} onYear={openYear} />}
            <Trips trips={trips} years={years} diary={diary} model={model} onTrip={onTrip} onYear={openYear} />
            {!trips.length && days.length > 0 && <section className="card"><p className="small">A trip is one or more days in a row away from the cities you live in.</p></section>}
          </>
        )}
    </>
  )
}
