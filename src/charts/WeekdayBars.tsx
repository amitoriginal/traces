import { weekdayNames } from '../data/dates'
import type { WeekdayStat } from '../stats/daily'
import { counted, formatCount } from '../ui/format'
import { useKept } from '../ui/kept'

export const WEEKDAYS = weekdayNames('long')
const [SHORT, LETTERS] = [weekdayNames('short'), weekdayNames('narrow')]

/** With fewer days than this, there is no typical one yet. */
const FEW = 3

/** A bar for the typical value of each weekday, with a line for the middle half of those days. */
export function WeekdayBars({ pattern }: { pattern: WeekdayStat[] }) {
  const busiest = pattern.reduce((best, w) => (w.typical > best.typical ? w : best))
  const [chosen, setChosen] = useKept<number | undefined>('weekday', undefined)
  const top = Math.max(...pattern.map(w => w.high), 1) * 1.04
  const height = (value: number) => `${(value / top) * 100}%`
  const shown = pattern[chosen ?? busiest.weekday] ?? busiest

  return (
    <>
      <div className="weekdays">
        {pattern.map(w => (
          <button
            key={w.weekday}
            aria-pressed={w.weekday === shown.weekday}
            aria-label={`${WEEKDAYS[w.weekday]}: ${w.days ? `${w.days >= FEW ? 'typically ' : ''}${formatCount(w.typical)} steps` : 'no data'}`}
            onClick={() => setChosen(w.weekday)}
          >
            {w.days > 0 && (
              <>
                <span className="bar" style={{ height: height(w.typical) }} />
                <span className="spread" style={{ bottom: height(w.low), height: height(w.high - w.low) }} />
              </>
            )}
          </button>
        ))}
      </div>
      <div className="weekday-names" aria-hidden="true">{SHORT.map((name, i) => <span key={name} data-short={LETTERS[i]}>{name}</span>)}</div>
      <p className="readout" aria-live="polite">
        {shown.days >= FEW ? (
          <>
            <b>{WEEKDAYS[shown.weekday]}: typically {formatCount(shown.typical)} steps.</b>
            {' '}Half of those {shown.days} days were between {formatCount(shown.low)} and {formatCount(shown.high)}.
          </>
        ) : shown.days ? <><b>{WEEKDAYS[shown.weekday]}: {formatCount(shown.typical)} steps,</b> from only {counted(shown.days, 'day')} so far.</>
          : <>No data for {WEEKDAYS[shown.weekday]}.</>}
      </p>
    </>
  )
}
