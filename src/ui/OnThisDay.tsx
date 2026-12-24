import { useMemo, useRef } from 'react'
import { formatDay } from '../data/dates'
import type { DayKey } from '../data/types'
import type { Model } from '../model'
import { onThisDay } from '../stats/onThisDay'
import { DayWhat } from './DayRow'
import { useKept } from './kept'

/** Of more years than this, the older ones wait behind a button. */
const MOST_YEARS = 3

/**
 * What happened on a date in earlier years. Ordinary days are only worth a line below a day that someone chose to look
 * at, where they lead a year back, and not when the app opens.
 */
export function OnThisDay({ model, date, withOrdinary = false, onDay }: { model: Model; date: DayKey; withOrdinary?: boolean; onDay: (day: DayKey) => void }) {
  const memories = useMemo(() => onThisDay(model.diary(), date).filter(m => withOrdinary || !m.plain), [model, date, withOrdinary])
  const [all, setAll] = useKept(`all years of ${date}`, false)
  // The button disappears once it was pressed. The focus needs a new place then, or a screen reader starts again at the
  // top of the page.
  const title = useRef<HTMLHeadingElement>(null)
  if (!memories.length) return null
  return (
    <section className="card">
      <div className="card-head"><h2 ref={title} tabIndex={-1}>On this day</h2><span className="small">{formatDay(date, { day: 'numeric', month: 'long' })}</span></div>
      <ul className="list">
        {memories.slice(0, all ? undefined : MOST_YEARS).map(({ line, exact }) => (
          <li key={line.day}>
            <button className="plain-row day-row year-row" onClick={() => onDay(line.day)}>
              <span className="day-date"><b>{line.day.slice(0, 4)}</b>{!exact && <small> {formatDay(line.day, { day: 'numeric', month: 'short' })}</small>}</span>
              <DayWhat line={line} special={line.specials[0]} />
            </button>
          </li>
        ))}
      </ul>
      {!all && memories.length > MOST_YEARS && <button className="text-button" onClick={() => { setAll(true); title.current?.focus({ preventScroll: true }) }}>Show all {memories.length} years</button>}
    </section>
  )
}
