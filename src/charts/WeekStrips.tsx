import type { MouseEvent } from 'react'
import { addDays, formatClock, formatDay, isWeekend } from '../data/dates'
import type { DayKey } from '../data/types'
import { partsWithin, startOf, type Part } from '../stats/cities'
import { DAY_MINUTES } from '../stats/day'

const WEEK_MINUTES = 7 * DAY_MINUTES
const DAYS = [0, 1, 2, 3, 4, 5, 6]

/** Time from left to right. A city fills the height, and the way between two is a thin line, so it needs no color to be told apart. */
export const Strip = ({ parts, span = DAY_MINUTES }: { parts: Part[]; span?: number }) => (
  <div className="strip">
    {parts.map(p => <i key={`${p.from}-${p.where}`} className={p.where} style={{ left: `${(p.from / span) * 100}%`, width: `calc(${((p.to - p.from) / span) * 100}% - 1px)` }} />)}
  </div>
)

/** The hours below a day. */
export const Hours = () => (
  <div className="hours" aria-hidden="true">{[0, 6, 12, 18].map(h => <em key={h} style={{ left: `${(h / 24) * 100}%` }}>{formatClock(h * 60)}</em>)}</div>
)

/** One line for each week, from Monday to Sunday, the newest on top. A tap chooses the closest one. */
export function WeekLines({ weeks, parts, chosen, onChoose }: { weeks: DayKey[]; parts: Part[]; chosen: DayKey; onChoose: (week: DayKey) => void }) {
  const choose = (event: MouseEvent<HTMLDivElement>) => {
    const lines = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-week]')]
    const distance = (line: HTMLElement) => {
      const box = line.getBoundingClientRect()
      return Math.abs(event.clientY - (box.y + box.height / 2))
    }
    if (lines.length) onChoose(lines.reduce((best, line) => (distance(line) < distance(best) ? line : best)).dataset.week!)
  }
  const month = (week: DayKey) => formatDay(week, { month: 'short' })
  return (
    // Hidden from screen readers, because the buttons and the days below say the same one week at a time.
    <div className={`week-lines${weeks.length > 27 ? ' thin' : weeks.length > 14 ? ' slim' : ''}`} onClick={choose} aria-hidden="true">
      <div className="week-days"><span />{DAYS.map(d => <span key={d} data-short={formatDay(addDays(weeks[0], d), { weekday: 'narrow' })}>{formatDay(addDays(weeks[0], d), { weekday: 'short' })}</span>)}</div>
      {weeks.map((week, i) => (
        <div key={week} data-week={week} className={week === chosen ? 'chosen' : undefined}>
          <span>{(i === 0 || month(week) !== month(weeks[i - 1])) && <em>{month(week)}</em>}</span>
          <Strip parts={partsWithin(parts, startOf(week), startOf(week) + WEEK_MINUTES)} span={WEEK_MINUTES} />
        </div>
      ))}
    </div>
  )
}

/** The seven days of one week, each from midnight to midnight. */
export function WeekDays({ week, parts, nameOf, onOpen, hasDay }: { week: DayKey; parts: Part[]; nameOf: (part: Part) => string; onOpen: (day: DayKey) => void; hasDay: (day: DayKey) => boolean }) {
  return (
    <div className="week-strip">
      {DAYS.map(d => {
        const day = addDays(week, d)
        const told = partsWithin(parts, startOf(day), startOf(day) + DAY_MINUTES)
        const text = told.map(p => `${nameOf(p)} ${p.to - p.from === DAY_MINUTES ? 'all day' : `${formatClock(p.from)} to ${formatClock(p.to % DAY_MINUTES)}`}`).join(', ')
        const name = `${formatDay(day, { weekday: 'short' })} ${Number(day.slice(8))}`
        return (
          <button key={day} onClick={() => onOpen(day)} disabled={!hasDay(day)} aria-label={`${name} ${formatDay(day, { month: 'long' })}: ${text || 'no places saved'}`}>
            <span className={isWeekend(day) ? 'weekend' : undefined}>{name}</span>
            <Strip parts={told} />
          </button>
        )
      })}
      <Hours />
    </div>
  )
}
