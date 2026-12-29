import type { ReactNode } from 'react'
import { formatDay } from '../data/dates'
import type { DayKey } from '../data/types'
import type { Model } from '../model'
import type { Trip } from '../stats/cities'
import { isMonth, type Calendar } from '../stats/daily'
import { aboutTotal } from '../stats/diary'
import type { Bubble } from '../stats/mapData'
import { shorten, type Most, type PeriodStory } from '../stats/year'
import { DayRow } from '../ui/DayRow'
import { counted, formatCount, formatKm } from '../ui/format'
import { MoodSummary } from '../ui/Mood'
import { MoodDays } from '../ui/MoodDays'
import { Card, Chevron, Facts, Head, MAP_LISTS, type MapList } from '../ui/parts'
import { PlaceRows } from '../ui/PlaceRows'
import { TripRows } from '../ui/TripRows'

/** So many of each kind stand below the map. The title of their card opens all of them on a page of its own. */
const FEW = 3

interface RecapProps {
  model: Model
  range: Calendar
  story: PeriodStory
  /** What the chosen kind of data has for each place, and what that means. */
  places: Bubble[]
  title: string
  note: string
  onChoose: (place: Bubble) => void
  onDay: (day: DayKey) => void
  onTrip: (trip: Trip) => void
}

interface AllProps { title: string; all: number; note?: string; onAll: () => void; children: ReactNode }

/** A card with the first few, and a title that opens all of them, if there are more. */
const Few = (props: AllProps) => (props.all > FEW ? <OpensAll {...props} /> : <Card title={props.title} note={props.note}>{props.children}</Card>)

/** A card whose title opens a page with all of what it is about. */
function OpensAll({ title, all, note, onAll, children }: AllProps) {
  return (
    <section className="card">
      <h2><button className="plain-row split title-row" onClick={onAll}><span>{title}</span>{' '}<span className="all"><small className="small">All {formatCount(all)}</small><Chevron to="right" /></span></button></h2>
      {children}
      {note && <p className="card-note">{note}</p>}
    </section>
  )
}

const MostRow = ({ most: { what, much, day }, onDay }: { most: Most; onDay: (day: DayKey) => void }) => (
  <li>
    <button className="plain-row split" onClick={() => onDay(day)}>
      <span><b>{what}</b><small className="small">{much}, {formatDay(day, { weekday: 'short', day: 'numeric', month: 'short' })}</small></span>
      <Chevron to="right" />
    </button>
  </li>
)

/** What a year or a month adds up to, its moods, and the first few of its places, trips and highlights. */
export function Recap({ model, range, story, places, title, note, onChoose, onDay, onTrip, onList }: RecapProps & { onList: (list: MapList) => void }) {
  const { steps, km, photos, away, length, trips, most, special, moods } = story
  const facts = [
    steps && [formatCount(steps.value), aboutTotal('steps', steps, length)],
    km && [formatKm(km.value), aboutTotal('on foot', km, length)],
    photos > 0 && [formatCount(photos), photos === 1 ? 'photo' : 'photos'],
    away > 0 && [formatCount(away), away === 1 ? 'day away' : 'days away'],
  ].filter(f => f !== undefined && f !== false)
  const first = shorten(story, FEW)

  return (
    <>
      {facts.length > 0 && <section className="card"><Facts facts={facts} /></section>}
      {moods.length > 0 && (
        <OpensAll title={MAP_LISTS.mood} all={moods.length} note={`On ${formatCount(moods.length)} of ${counted(length, 'day')}.`} onAll={() => onList('mood')}>
          <MoodSummary days={moods} />
        </OpensAll>
      )}
      {places.length > 0 && (
        <Few title={title} all={places.length} note={note} onAll={() => onList('places')}>
          <PlaceRows places={places.slice(0, FEW)} range={range} onChoose={onChoose} />
        </Few>
      )}
      {trips.length > 0 && (
        <Few title={trips.length > FEW ? 'Longest trips' : 'Trips'} all={trips.length} onAll={() => onList('trips')}>
          <TripRows trips={first.trips} diary={model.diary()} model={model} onTrip={onTrip} />
        </Few>
      )}
      {most.length + special.length > 0 && (
        <Few title="Highlights" all={most.length + special.length} onAll={() => onList('highlights')}>
          <ul className="list">
            {first.most.map(m => <MostRow key={m.what} most={m} onDay={onDay} />)}
            {first.special.map(d => <DayRow key={d.day} line={d} withMonth onDay={onDay} />)}
          </ul>
        </Few>
      )}
    </>
  )
}

/** All moods, places, trips or highlights of a year or a month, on a page of their own. */
export function RecapList({ list, model, range, story, places, title, note, today, onChoose, onDay, onTrip, onBack }: RecapProps & { list: MapList; today: DayKey; onBack: () => void }) {
  const rows: Record<MapList, () => ReactNode> = {
    mood: () => <MoodDays range={range} days={story.moods} openDays={model.openDays} today={today} onDay={onDay} />,
    places: () => <Card title={title} note={note}><PlaceRows places={places} range={range} onChoose={onChoose} /></Card>,
    trips: () => <section className="card"><TripRows trips={story.trips} diary={model.diary()} model={model} onTrip={onTrip} /></section>,
    highlights: () => (
      <>
        {story.most.length > 0 && <Card title="The most"><ul className="list">{story.most.map(m => <MostRow key={m.what} most={m} onDay={onDay} />)}</ul></Card>}
        {story.special.length > 0 && <Card title="Days that stood out"><ul className="list">{story.special.map(d => <DayRow key={d.day} line={d} withMonth onDay={onDay} />)}</ul></Card>}
      </>
    ),
  }
  return (
    <>
      <Head title={`${MAP_LISTS[list]} ${sayPeriod(range)}`} sample={model.data.isSample} onBack={onBack} />
      {rows[list]()}
    </>
  )
}

/** Such as "2025" or "Mar 2025". */
const sayPeriod = (range: Calendar) => (isMonth(range) ? formatDay(`${range}-01`, { month: 'short', year: 'numeric' }) : range)
