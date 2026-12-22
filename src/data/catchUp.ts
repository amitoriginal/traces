import { addDays } from './dates'
import type { Dataset, DayKey, DayRecord } from './types'

/** The iPhone keeps about four weeks of screen time. Older days can't be saved any more. */
const SCREEN_DAYS_KEPT = 27
/** Save steps saves the last 60 days. A run ignores its first day in case it is only partly there, so it fills 59. */
export const STEPS_DAYS = 60

export interface CatchUp {
  /**
   * Steps are saved by hand. The newest day that has them, if any. With no steps yet, or a gap longer than Save steps
   * reaches back, the years that Save steps year has to save, oldest first.
   */
  steps?: { ends?: DayKey; years?: number[] }
  /** Screen time saves itself at 11:00. The first missing day that the iPhone still keeps. */
  screen?: DayKey
}

/** Every year from the one of the first day to the one of the second, such as [2026, 2027]. */
const yearsBetween = (from: DayKey, to: DayKey) => {
  const years: number[] = []
  for (let year = Number(from.slice(0, 4)); year <= Number(to.slice(0, 4)); year++) years.push(year)
  return years
}

const newest = (days: DayKey[]) => days.reduce<DayKey | undefined>((max, day) => (max === undefined || day > max ? day : max), undefined)

/**
 * What the shortcuts could still add, so the Data tab can say so.
 *
 * Steps are behind once yesterday is missing. Save steps fills the last 60 days. With no steps yet, or a longer gap, Save
 * steps year has to run for each year of the gap, oldest first, which saves the whole year up to now. Only the newest
 * saved day is known here, so running a newer year first would hide an older gap. Health keeps every step, so a late
 * run loses nothing.
 *
 * Screen time for a day is saved the next morning at 11:00, so only a day before yesterday counts as missing.
 */
export function catchUp(data: Pick<Dataset, 'days' | 'screen'>, today: DayKey): CatchUp {
  const result: CatchUp = {}
  const last = data.days.reduce<DayRecord | undefined>((max, d) => (d.steps === undefined || (max && d.date <= max.date) ? max : d), undefined)
  // The first day Save steps fills completely, with one day to spare.
  const reach = addDays(today, -(STEPS_DAYS - 2))
  // A first run brings this year, and last year too while the last two months reach into it.
  if (!last) result.steps = { ends: undefined, years: yearsBetween(reach, today) }
  else if (last.date < reach) {
    // A longer gap needs Save steps year. It starts at the newest day itself while that one is unfinished, so an
    // unfinished 31 December is saved again with its year.
    result.steps = { ends: last.date, years: yearsBetween(last.inProgress ? last.date : addDays(last.date, 1), today) }
  } else if (last.date < addDays(today, -1)) result.steps = { ends: last.date }
  const screenEnd = newest(data.screen.map(r => r.date))
  if (screenEnd !== undefined && screenEnd < addDays(today, -2)) {
    const next = addDays(screenEnd, 1)
    const oldest = addDays(today, -SCREEN_DAYS_KEPT)
    result.screen = next > oldest ? next : oldest
  }
  return result
}
