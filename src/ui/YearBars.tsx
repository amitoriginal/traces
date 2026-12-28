import type { YearPlaces } from '../stats/year'
import { counted, formatCount } from './format'
import { useKept } from './kept'
import { Card, Chevron } from './parts'

/** More years than this would push the trips below them out of sight. */
const MOST_YEARS = 5

/** The years next to each other: how many areas each has, and how many of them were new. A tap opens the year. */
export function YearBars({ years, onYear }: { years: YearPlaces[]; onYear: (year: string) => void }) {
  const [all, setAll] = useKept('all years', false)
  // The longest bar stays the same when more years are shown, so none of them changes its length.
  const max = Math.max(...years.map(y => y.areas))
  const part = (areas: number, color: string) => areas > 0 && <i style={{ width: `${(areas / max) * 100}%`, background: color }} />
  return (
    <Card title="Your years" note="New means that no earlier year in Traces has this area. You may have been there before. More days with places usually bring more areas.">
      <div className="legend">
        <span><i style={{ background: 'var(--places)' }} />From earlier years</span>
        <span><i style={{ background: 'var(--places-new)' }} />New</span>
      </div>
      <ul className="year-bars">
        {(all ? years : years.slice(0, MOST_YEARS)).map(({ year, areas, fresh, days }) => (
          <li key={year}>
            <button className="plain-row" onClick={() => onYear(year)}>
              <b>{year}</b>{' '}
              <span className="counts"><span>{counted(areas, 'area')}, {fresh ? formatCount(fresh) : 'none'} new</span>{' '}<small className="small">{counted(days, 'day')} with places</small></span>
              <Chevron to="right" />
              <span className="parts" aria-hidden="true">{part(areas - fresh, 'var(--places)')}{part(fresh, 'var(--places-new)')}</span>
            </button>
          </li>
        ))}
      </ul>
      {years.length > MOST_YEARS && <button className="button wide" aria-expanded={all} onClick={() => setAll(!all)}>{all ? `Show only ${MOST_YEARS}` : `Show all ${years.length} years`}</button>}
    </Card>
  )
}
