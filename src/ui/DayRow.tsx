import { formatDay, weekday, weekdayNames } from '../data/dates'
import { MARK_NAMES } from '../data/entries'
import type { DayKey } from '../data/types'
import { areaList } from '../stats/areas'
import type { DiaryDay } from '../stats/diary'
import type { Special } from '../stats/special'
import { formatCount, listed } from './format'
import { Face } from './Mood'

/** Made once, because a diary can hold thousands of days. */
const WEEKDAYS = weekdayNames('short')
/** Of more names than this the rest is only counted, so every day stays a short line. */
const MOST_NAMED = 4

/** Stands before what made a day different, in the diary and on the Day tab. The styles give it the size of the text. */
export const Star = () => (
  <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M10 1.800l2.500 5.150 5.650.800-4.100 3.980.98 5.630L10 14.700l-5.030 2.660.98-5.630-4.100-3.980 5.650-.800z" /></svg>
)

/** What a day was, in a few short lines: where it was spent, its named places, its numbers, and what the person wrote. At the right its mood. */
export function DayWhat({ line, special, also = [] }: { line: DiaryDay; special?: Special; also?: string[] }) {
  const { areas, places, record, photos, note, mood, mark } = line
  const where = areaList(areas, MOST_NAMED)
  const named = listed(places.map(p => p.name), MOST_NAMED)
  const facts = [
    record?.steps !== undefined && `${formatCount(record.steps)} ${record.inProgress ? 'steps so far' : 'steps'}`,
    photos > 0 && `${formatCount(photos)} ${photos === 1 ? 'photo' : 'photos'}`,
    ...also,
  ].filter(Boolean).join(' · ')
  return (
    <>
      <span className="day-what">
        {(where || mark) && <span className="day-where">{where && <b>{where}</b>}{mark && <> <i>{MARK_NAMES[mark]}</i></>}</span>}
        {named && <span> {named}</span>}
        {facts && <span className={where || named ? 'small' : undefined}> {facts}</span>}
        {special && <span className="day-special"> <Star /><span>{special.title}</span></span>}
        {note && <span className="day-quote"> {note}</span>}
        {!where && !mark && !named && !facts && !note && !mood && <span className="small">No places or steps</span>}
      </span>
      {mood && <> <Face mood={mood} named /></>}
    </>
  )
}

/** One day as a line of the diary. Below the heading of a month the weekday says enough, and elsewhere the month does. */
export function DayRow({ line, special = line.specials[0], also, withMonth = false, onDay }: { line: DiaryDay; special?: Special; also?: string[]; withMonth?: boolean; onDay: (day: DayKey) => void }) {
  const { day } = line
  return (
    <li>
      <button className="plain-row day-row" data-day={day} onClick={() => onDay(day)}>
        <span className="day-date"><small>{withMonth ? formatDay(day, { month: 'short' }) : WEEKDAYS[weekday(day)]}</small> <b>{Number(day.slice(8))}</b></span>
        <DayWhat line={line} special={special} also={also} />
      </button>
    </li>
  )
}
