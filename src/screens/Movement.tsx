import { useMemo } from 'react'
import { WEEKDAYS, WeekdayBars } from '../charts/WeekdayBars'
import { YearGrid } from '../charts/YearGrid'
import { addDays, formatDay } from '../data/dates'
import { MARK_NAMES } from '../data/entries'
import type { DayKey } from '../data/types'
import type { Model } from '../model'
import { weekdayPattern, within } from '../stats/daily'
import { counted, formatCount, formatKm } from '../ui/format'
import { Card, Chevron, Empty } from '../ui/parts'

const fullDay: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }

export function Movement({ model, onDay }: { model: Model; onDay: (day: DayKey) => void }) {
  const { period: p, steps, lastDay, areas, areaOfDay, distance, floors, marked } = model
  const byDay = useMemo(() => new Map(steps.map(d => [d.date, d.value])), [steps])
  const inPeriod = within(steps, p)
  // A holiday on a Wednesday says nothing about Wednesdays, so marked days stay out of the typical week.
  const usualDays = inPeriod.filter(d => !marked.has(d.date))
  const pattern = weekdayPattern(usualDays)
  const best = [...inPeriod].sort((a, b) => b.value - a.value).slice(0, 5)
  const placeOf = (day: string) => areas.find(a => a.id === areaOfDay.get(day))?.name
  const valueOn = (rows: typeof steps, day: string) => rows.find(r => r.date === day)?.value
  const year = within(steps, { from: addDays(lastDay, -364), to: lastDay, days: 365 })

  return (
    <>
      <Card
        title="Every day of the last year"
        table={{ head: ['Day', 'Steps', 'Area'], rows: [...year].reverse().map(d => [formatDay(d.date, fullDay), formatCount(d.value), placeOf(d.date) ?? '']) }}
      >
        <YearGrid steps={byDay} lastDay={lastDay} placeOf={placeOf} onOpen={onDay} />
      </Card>

      <Card
        title="Your typical week"
        table={{ head: ['Weekday', 'Typical', 'Middle half', 'Days'], rows: pattern.map(w => [WEEKDAYS[w.weekday]!, ...(w.days ? [formatCount(w.typical), `${formatCount(w.low)} to ${formatCount(w.high)}`] : ['', '']), String(w.days)]) }}
        note={`Each bar is the middle value for that weekday. The line shows where half of those days fall.${usualDays.length < inPeriod.length ? ' Days you marked are left out.' : ''}`}
      >
        {usualDays.length ? <WeekdayBars pattern={pattern} /> : <Empty what="steps" />}
      </Card>

      <Card title="Most active days">
        {best.length ? (
          <ul className="list">
            {best.map(d => {
              const km = valueOn(distance, d.date)
              const floorCount = valueOn(floors, d.date)
              return (
                <li key={d.date}>
                  <button className="plain-row split" onClick={() => onDay(d.date)}>
                    <span>
                      <h3>{formatDay(d.date, fullDay)}</h3>
                      <small className="small">{[placeOf(d.date), marked.has(d.date) && MARK_NAMES[marked.get(d.date)!], km !== undefined && formatKm(km), floorCount !== undefined && counted(floorCount, 'floor')].filter(Boolean).join(' · ')}</small>
                    </span>
                    <b>{formatCount(d.value)}</b>
                    <Chevron to="right" />
                  </button>
                </li>
              )
            })}
          </ul>
        ) : <Empty what="steps" />}
      </Card>
    </>
  )
}
