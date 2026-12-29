import { daysOfMonth, formatDay } from '../data/dates'
import { MOOD_NAMES } from '../data/entries'
import type { DayKey, Mood } from '../data/types'
import { isMonth, type Calendar } from '../stats/daily'
import type { DiaryDay } from '../stats/diary'
import { MonthGrid } from './Calendar'
import { DayRow } from './DayRow'
import { useKept } from './kept'
import { moodColor, MoodSummary } from './Mood'
import { Card } from './parts'

const MONTHS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'))

/** A year as one row of small squares for each month. Too small for a finger, so the list below leads to the days. */
const YearOfMoods = ({ year, moods, today }: { year: string; moods: Map<DayKey, Mood | undefined>; today: DayKey }) => (
  <div className="mood-year" aria-hidden="true">
    {MONTHS.map(month => (
      <div key={month}>
        <small className="small">{formatDay(`${year}-${month}-01`, { month: 'short' })}</small>
        {daysOfMonth(`${year}-${month}`).map(day => <i key={day} className={day > today ? 'ahead' : moodColor(moods.get(day))} />)}
      </div>
    ))}
  </div>
)

/** The days of a year or a month in the colors of their moods, how many there are of each, and all of them as a list. */
export function MoodDays({ range, days, openDays, today, onDay }: { range: Calendar; days: DiaryDay[]; openDays: DayKey[]; today: DayKey; onDay: (day: DayKey) => void }) {
  const [chosen, setChosen] = useKept<Mood | undefined>('mood in the list', undefined)
  if (!days.length) return <section className="card"><p className="small">No day has a mood here.</p></section>
  // The last day with it can have another mood by now.
  const picked = days.some(d => d.mood === chosen) ? chosen : undefined
  const moods = new Map(days.map(d => [d.day, d.mood]))
  const canOpen = new Set(isMonth(range) ? openDays.filter(day => day.startsWith(range)) : [])
  return (
    <>
      <section className="card">
        {isMonth(range) ? (
          <MonthGrid month={range}>
            {(day, number) => {
              const mood = moods.get(day)
              return <button key={day} className={moodColor(mood)} disabled={!canOpen.has(day)} aria-label={[formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' }), mood && MOOD_NAMES[mood]].filter(Boolean).join(', ')} onClick={() => onDay(day)}>{number}</button>
            }}
          </MonthGrid>
        ) : <YearOfMoods year={range} moods={moods} today={today} />}
        <MoodSummary days={days} picked={picked} onPick={mood => setChosen(mood === picked ? undefined : mood)} />
      </section>
      <Card title={picked ? 'Days with this mood' : 'All days with a mood'}>
        <ul className="list">{days.filter(d => !picked || d.mood === picked).map(d => <DayRow key={d.day} line={d} withMonth onDay={onDay} />)}</ul>
      </Card>
    </>
  )
}
