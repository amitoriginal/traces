import type { ReactNode } from 'react'
import { formatDay } from '../data/dates'
import type { DayKey } from '../data/types'
import type { Model } from '../model'
import type { Calendar } from '../stats/daily'
import type { Bubble } from '../stats/mapData'
import type { Trip } from '../stats/trips'
import { numbersOf, sayPeriod, sayPlaced, shorten, type Most, type PeriodStory, type Told } from '../stats/year'
import { DayRow } from '../ui/DayRow'
import { counted, formatCount } from '../ui/format'
import { MoodSummary } from '../ui/Mood'
import { MoodDays } from '../ui/MoodDays'
import { Card, Chevron, Head, MAP_LISTS, TitleRow, type MapList } from '../ui/parts'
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
      <TitleRow says={`All ${formatCount(all)}`} onClick={onAll}>{title}</TitleRow>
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

/** The way to the cards of a year, a month or all time. */
export const CardsRow = ({ range, onOpen }: { range: Told; onOpen: () => void }) => <section className="card"><TitleRow onClick={onOpen}>{`${sayPeriod(range)} recap`}</TitleRow></section>

const withKnown = (note: string, story: PeriodStory) => [note, sayPlaced(story)].filter(Boolean).join(' ')

/** The moods of a year or a month, the first few of its places, trips and highlights, and the way to its cards. */
export function Recap({ model, range, story, places, title, note, onChoose, onDay, onTrip, onList }: RecapProps & { onList: (list: MapList) => void }) {
  const { length, trips, most, special, moods } = story
  const first = shorten(story, FEW)

  return (
    <>
      {moods.length > 0 && (
        <OpensAll title={MAP_LISTS.mood} all={moods.length} note={`On ${formatCount(moods.length)} of ${counted(length, 'day')}.`} onAll={() => onList('mood')}>
          <MoodSummary days={moods} />
        </OpensAll>
      )}
      {places.length > 0 && (
        <Few title={title} all={places.length} note={withKnown(note, story)} onAll={() => onList('places')}>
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
      {numbersOf(story).length > 0 && <CardsRow range={range} onOpen={() => onList('cards')} />}
    </>
  )
}

/** All moods, places, trips or highlights of a year or a month, on a page of their own. */
export function RecapList({ list, model, range, story, places, title, note, today, onChoose, onDay, onTrip, onBack }: RecapProps & { list: Exclude<MapList, 'cards'>; today: DayKey; onBack: () => void }) {
  const rows: Record<typeof list, () => ReactNode> = {
    mood: () => <MoodDays range={range} days={story.moods} openDays={model.openDays} today={today} onDay={onDay} />,
    places: () => <Card title={title} note={withKnown(note, story)}><PlaceRows places={places} range={range} onChoose={onChoose} /></Card>,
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
