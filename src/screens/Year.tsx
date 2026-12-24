import { lazy, Suspense, useMemo } from 'react'
import { formatDay } from '../data/dates'
import type { DayKey } from '../data/types'
import type { Model } from '../model'
import type { Trip } from '../stats/cities'
import { period, type Range } from '../stats/daily'
import type { DiaryDay, PlaceRef, Total } from '../stats/diary'
import { mapBubbles } from '../stats/mapData'
import { tellYear } from '../stats/year'
import { DayRow } from '../ui/DayRow'
import { counted, formatCount, formatTripDays } from '../ui/format'
import { useKept } from '../ui/kept'
import { Arrow, Card, Chevron, Head, NamedBars } from '../ui/parts'
import { Stage } from '../ui/Stage'
import { TripRows } from '../ui/TripRows'

const DataMap = lazy(() => import('../map/DataMap'))
/** Of more areas than this, the ones with the fewest days are only counted. */
const MOST_AREAS = 6
const MOST_FIRSTS = 8

const dateOf = (day: DayKey) => formatDay(day, { weekday: 'short', day: 'numeric', month: 'short' })

/** A calendar year: its places on a map, what it adds up to, its most, its trips and its first times. */
export function YearPage({ model, diary, year, years, today, onYear, onBack, onDay, onTrip, onPlace }: {
  model: Model
  diary: DiaryDay[]
  year: string
  /** All years with any day, newest first. */
  years: string[]
  today: DayKey
  onYear: (year: string) => void
  onBack: () => void
  onDay: (day: DayKey) => void
  onTrip: (trip: Trip) => void
  onPlace: (place: PlaceRef) => void
}) {
  const story = useMemo(() => tellYear(model, year, diary, today), [model, year, diary, today])
  const places = useMemo(() => mapBubbles({ ...model, period: period(year as Range, model.lastDay, model.lastDay) }, 'time', false), [model, year])
  // The area chosen on the map, and the lists that are shown in full.
  const [open, setOpen] = useKept<{ area?: string; stars?: boolean; firsts?: boolean }>('year', {})
  const step = (to: string) => {
    setOpen({})
    onYear(to)
  }

  const at = years.indexOf(year)
  const [before, after] = [years[at + 1], years[at - 1]]
  const chosen = places.find(p => p.id === open.area)
  const about = (what: string, { days, unfinished }: Total) => [what, unfinished && ' so far', days < story.length && `, known for ${formatCount(days)} of ${formatCount(story.length)} days`].filter(Boolean).join('')
  const facts = [
    story.steps && [formatCount(story.steps.value), about('steps', story.steps)],
    story.km && [`${story.km.value < 10 ? story.km.value.toFixed(1) : formatCount(story.km.value)} km`, about('on foot', story.km)],
    story.photos > 0 && [formatCount(story.photos), story.photos === 1 ? 'photo' : 'photos'],
    story.away > 0 && [formatCount(story.away), story.away === 1 ? 'day away' : 'days away'],
  ].filter(f => f !== undefined && f !== false)
  const withPlace = story.areas.reduce((sum, a) => sum + a.days, 0)
  const special = open.stars ? story.special : story.top
  const firsts = open.firsts ? story.firsts : story.firsts.slice(0, MOST_FIRSTS)
  const [main, others] = [story.areas.slice(0, MOST_AREAS), story.areas.slice(MOST_AREAS)]
  const bars = main.map(({ area, days }) => ({ id: area.id, name: area.name, value: days, shown: counted(days, 'day') }))
  if (others.length) {
    const days = others.reduce((sum, a) => sum + a.days, 0)
    bars.push({ id: 'others', name: counted(others.length, 'other area'), value: days, shown: counted(days, 'day') })
  }

  return (
    <>
      <Head title="Year" sample={model.data.isSample} onBack={onBack} />
      <Stage
        map={places.length > 0 && (
          <Suspense fallback={<div className="map"><p className="map-message">Opening the map…</p></div>}>
            <DataMap bubbles={places} areas={places} color="var(--places)" chosen={chosen?.id} onChoose={b => setOpen({ ...open, area: b.id })} onMove={() => {}} />
          </Suspense>
        )}
        top={(
          <div className="day-picker glass">
            <Arrow to="left" label="Earlier year" isEnd={!before} onClick={() => step(before)} />
            <p className="day-title" aria-live="polite">{year}</p>
            <Arrow to="right" label="Later year" isEnd={!after} onClick={() => step(after)} />
          </div>
        )}
      >
        {chosen ? (
          <div>
            <h2>{chosen.name}</h2>
            <p className="small">{chosen.shown} in {year}</p>
            <button className="button wide" onClick={() => onPlace(chosen)}>See all days here</button>
          </div>
        ) : (
          <div>
            {/* Without any place, nobody knows whether there were trips. */}
            {withPlace > 0 && <h2>{counted(story.trips.length, 'trip')}, {counted(places.length, 'area')}</h2>}
            <p className="small">{withPlace ? `Places are known for ${withPlace === story.length ? 'every day' : `${formatCount(withPlace)} of ${formatCount(story.length)} days`}. Tap a circle for details.` : 'No places are known for this year.'}</p>
          </div>
        )}
      </Stage>

      {facts.length > 0 && (
        <section className="card">
          <dl className="facts">{facts.map(([value, label]) => <div key={label}><dd>{value}</dd><dt>{label}</dt></div>)}</dl>
        </section>
      )}

      {story.trips.length > 0 && (
        <Card title="Trips"><TripRows trips={story.trips} diary={diary} model={model} onTrip={onTrip} /></Card>
      )}

      {story.most.length > 0 && (
        <Card title={`The most in ${year}`}>
          <ul className="list">
            {story.most.map(m => (
              <li key={m.what}>
                <button className="plain-row split" onClick={() => (m.trip ? onTrip(m.trip) : onDay(m.day))}>
                  <span><b>{m.what}</b><small className="small">{m.much}, {m.trip ? formatTripDays(m.trip) : dateOf(m.day)}</small></span>
                  <Chevron to="right" />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {story.special.length > 0 && (
        <Card title="Days that stood out">
          <ul className="list diary">{special.map(d => <DayRow key={d.day} line={d} withMonth onDay={onDay} />)}</ul>
          {story.special.length > story.top.length && <button className="button wide" aria-expanded={Boolean(open.stars)} onClick={() => setOpen({ ...open, stars: !open.stars })}>{open.stars ? `Show only ${story.top.length}` : `Show all ${story.special.length} days with a star`}</button>}
        </Card>
      )}

      {story.firsts.length > 0 && (
        <Card title="New in Traces" note="Places without any earlier day in Traces. You may have been there before.">
          <ul className="list">
            {firsts.map(f => (
              <li key={f.day}>
                <button className="plain-row split" onClick={() => onDay(f.day)}>
                  <span><b>{f.names[0].toUpperCase()}{f.names.slice(1)}</b><small className="small">{dateOf(f.day)}</small></span>
                  <Chevron to="right" />
                </button>
              </li>
            ))}
          </ul>
          {story.firsts.length > MOST_FIRSTS && <button className="button wide" aria-expanded={Boolean(open.firsts)} onClick={() => setOpen({ ...open, firsts: !open.firsts })}>{open.firsts ? `Show only ${MOST_FIRSTS}` : `Show all ${story.firsts.length}`}</button>}
        </Card>
      )}

      {bars.length > 0 && (
        <Card title="Where the days went" note="Each day counts for the area where most of it was spent, as far as saves and photos tell.">
          <NamedBars bars={bars} color="var(--places)" />
        </Card>
      )}
    </>
  )
}
