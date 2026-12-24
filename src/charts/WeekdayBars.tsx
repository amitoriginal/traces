import type { WeekdayStat } from '../stats/daily'
import { formatCount } from '../ui/format'
import { useKept } from '../ui/kept'

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** A bar for the typical value of each weekday, with a line for the middle half of those days. */
export function WeekdayBars({ pattern }: { pattern: WeekdayStat[] }) {
  const busiest = pattern.reduce((best, w) => (w.typical > best.typical ? w : best))
  const [chosen, setChosen] = useKept<number | undefined>('weekday', undefined)
  const top = Math.max(...pattern.map(w => w.high), 1) * 1.04
  const height = (value: number) => `${(value / top) * 100}%`
  const shown = pattern[chosen ?? busiest.weekday]

  return (
    <>
      <div className="weekdays">
        {pattern.map(w => (
          <button
            key={w.weekday}
            aria-pressed={w.weekday === shown.weekday}
            aria-label={`${WEEKDAYS[w.weekday]}: ${w.days ? `typically ${formatCount(w.typical)} steps` : 'no data'}`}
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
      <div className="weekday-names" aria-hidden="true">{WEEKDAYS.map(name => <span key={name}>{name.slice(0, 3)}</span>)}</div>
      <p className="readout" aria-live="polite">
        {shown.days ? (
          <>
            <b>{WEEKDAYS[shown.weekday]}: typically {formatCount(shown.typical)} steps.</b>
            {' '}Half of those {shown.days} days were between {formatCount(shown.low)} and {formatCount(shown.high)}.
          </>
        ) : <>No data for {WEEKDAYS[shown.weekday]}.</>}
      </p>
    </>
  )
}
