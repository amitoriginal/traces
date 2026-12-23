import { addDays, formatDay, weekday } from '../data/dates'
import { MARK_NAMES } from '../data/entries'
import type { DayKey } from '../data/types'
import { areaList } from '../stats/areas'
import type { DiaryDay } from '../stats/diary'
import { formatCount, listed } from './format'

const MONDAY = '2024-01-01'
/** Made once, because a diary can hold thousands of days. */
const WEEKDAYS = Array.from({ length: 7 }, (_, i) => formatDay(addDays(MONDAY, i), { weekday: 'short' }))
/** Of more names than this the rest is only counted, so every day stays a short line. */
const MOST_NAMED = 4

/** One day as a line: where it was spent, its named places, its numbers, and what the person wrote about it. */
export function DayRow({ line, also = [], onDay }: { line: DiaryDay; also?: string[]; onDay: (day: DayKey) => void }) {
  const { day, areas, places, record, photos, note, mark } = line
  const where = areaList(areas, MOST_NAMED)
  const named = listed(places.map(p => p.name), MOST_NAMED)
  const facts = [
    record?.steps !== undefined && `${formatCount(record.steps)} ${record.inProgress ? 'steps so far' : 'steps'}`,
    photos > 0 && `${formatCount(photos)} ${photos === 1 ? 'photo' : 'photos'}`,
    ...also,
  ].filter(Boolean).join(' · ')
  return (
    <li>
      <button className="plain-row day-row" onClick={() => onDay(day)}>
        <span className="day-date"><small>{WEEKDAYS[weekday(day)]}</small> <b>{Number(day.slice(8))}</b></span>
        <span className="day-what">
          {(where || mark) && <span className="day-where">{where && <b>{where}</b>}{mark && <> <i>{MARK_NAMES[mark]}</i></>}</span>}
          {named && <span className="day-places"> {named}</span>}
          {facts && <span className={where || named ? 'small' : undefined}> {facts}</span>}
          {note && <span className="day-quote"> {note}</span>}
          {!where && !mark && !named && !facts && !note && <span className="small">Saved, but without places or steps</span>}
        </span>
      </button>
    </li>
  )
}
