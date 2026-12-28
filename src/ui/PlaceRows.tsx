import type { Range } from '../stats/daily'
import { lastVisit, type Bubble } from '../stats/mapData'
import { counted } from './format'

/** What a row adds to the name and the number. Many places without a name are called the same, so they say when it was. */
const noteOf = (b: Bubble, range: Range) => [b.few && `${counted(b.days, 'day')}, too few to rely on`, b.kind === 'spot' && !b.named && lastVisit(b, range)].filter(Boolean).join('. ')

/** Places as a list, each with its number. A tap shows the place on the map. */
export const PlaceRows = ({ places, range, onChoose }: { places: Bubble[]; range: Range; onChoose: (place: Bubble) => void }) => (
  <ul className="list">
    {places.map(b => (
      <li key={b.id}>
        <button className="plain-row split" onClick={() => onChoose(b)}>
          <span>{b.name}{noteOf(b, range) && <small className="small">{noteOf(b, range)}</small>}</span><b>{b.shown}</b>
        </button>
      </li>
    ))}
  </ul>
)
