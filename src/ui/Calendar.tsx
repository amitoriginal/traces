import { useMemo, useRef, useState, type ReactNode } from 'react'
import { daysFrom, daysOfMonth, formatDay, monthsOf, weekday, weekdayNames } from '../data/dates'
import type { DayKey } from '../data/types'
import { useCloseOutside } from './closeOutside'
import { Arrow, Select } from './parts'
import { useToday } from './useToday'

const WEEKDAYS = weekdayNames('short')

/** A month in rows of seven, each day below its weekday. */
export const MonthGrid = ({ month, children }: { month: string; children: (day: DayKey, number: number) => ReactNode }) => {
  const days = daysOfMonth(month)
  const before = weekday(days[0]!)
  return (
    <div className="calendar-grid">
      {WEEKDAYS.map(name => <span key={name} aria-hidden="true">{name}</span>)}
      {before > 0 && <span style={{ gridColumnEnd: `span ${before}` }} />}
      {days.map((day, i) => children(day, i + 1))}
    </div>
  )
}

/**
 * One month at a time, from the first day with something to the last one. Days with nothing are gray, but they can be chosen
 * too, to add a place or a note. It replaces the phone's own date control, which cannot show which days have something.
 */
export function Calendar({ day, days, withMap, onPick, onClose }: { day: DayKey; days: DayKey[]; withMap: Set<DayKey>; onPick: (day: DayKey) => void; onClose: (byKey: boolean) => void }) {
  const [month, setMonth] = useState(day.slice(0, 7))
  const [first, last] = [days[0]!, days.at(-1)!]
  const months = useMemo(() => monthsOf(daysFrom(first, last)), [first, last])
  const hasData = useMemo(() => new Set(days), [days])
  const today = useToday()
  const at = months.indexOf(month)

  // It floats above the page, so a tap beside it or the Escape key closes it. The date itself opens and closes it too.
  const panel = useRef<HTMLElement>(null)
  useCloseOutside(panel, onClose)

  return (
    <section ref={panel} className="calendar glass panel" aria-label="Choose a day">
      <div className="calendar-head">
        <Arrow className="button" to="left" label="Earlier month" isEnd={!months[at + 1]} onClick={() => setMonth(months[at + 1]!)} />
        <Select label="Month" value={month} options={months.map(m => [m, formatDay(`${m}-01`, { month: 'long', year: 'numeric' })])} onChange={setMonth} />
        <Arrow className="button" to="right" label="Later month" isEnd={!months[at - 1]} onClick={() => setMonth(months[at - 1]!)} />
      </div>
      <MonthGrid month={month}>
        {(d, number) => (
          <button
            key={d}
            className={d === today ? 'today' : hasData.has(d) ? undefined : 'nothing'}
            aria-label={`${formatDay(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}${withMap.has(d) ? ', with a map' : hasData.has(d) || d < first || d > last ? '' : ', nothing saved'}`}
            aria-pressed={d === day}
            disabled={d < first || d > last}
            onClick={() => onPick(d)}
          >
            {number}
            {withMap.has(d) && <i />}
          </button>
        )}
      </MonthGrid>
      <p className="card-note">Days with a dot have a map. Gray days have nothing yet.</p>
    </section>
  )
}
