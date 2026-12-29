import type { YearPlaces } from '../stats/year'
import { counted, formatCount } from './format'
import { useKept } from './kept'
import { Chevron, TitleRow } from './parts'

/** More years than this would push the trips below them out of sight. */
const MOST_YEARS = 5

/** The years next to each other: how many areas each has, and how many of them were new. A tap opens the year. */
export function YearBars({ years, onYear }: { years: YearPlaces[]; onYear: (year: string) => void }) {
  const [all, setAll] = useKept('all years', false)
  // The longest bar stays the same when more years are shown, so none of them changes its length.
  const max = Math.max(...years.map(y => y.areas))
  const part = (areas: number, color: string) => areas > 0 && <i style={{ width: `${(areas / max) * 100}%`, background: color }} />
  return (
    <section className="card">
      {years.length > MOST_YEARS
        ? <TitleRow says={all ? `Only ${MOST_YEARS}` : `All ${years.length}`} isOpen={all} onClick={() => setAll(!all)}>Your years</TitleRow>
        : <div className="card-head"><h2>Your years</h2></div>}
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
      <p className="card-note">New means new in Traces, so you may have been there before. More days usually bring more areas.</p>
    </section>
  )
}
