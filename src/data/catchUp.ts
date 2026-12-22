import { addDays } from './dates'
import type { Dataset, DayKey } from './types'

/** Older than any step in the Health app, so a run from this day brings all of them. */
export const ALL_STEPS: DayKey = '2000-01-01'
/** The iPhone keeps about four weeks of screen time. Older days can't be saved any more. */
const SCREEN_DAYS_KEPT = 27

export interface CatchUp {
  /** Steps are saved by hand. The newest day that has them, if any, and the day the shortcut should start from. */
  steps?: { ends?: DayKey; from: DayKey }
  /** Screen time saves itself at 11:00. The first missing day that the iPhone still keeps. */
  screen?: DayKey
}

const newest = (days: DayKey[]) => days.reduce<DayKey | undefined>((max, day) => (max === undefined || day > max ? day : max), undefined)

/**
 * What the shortcuts could still add, so the Data tab can say so.
 *
 * Steps are behind once yesterday is missing. The shortcut starts two days before the newest saved day: the first day of
 * a file is dropped as cut short, and the newest day may have been saved before it ended. Health keeps every step, so a
 * late run loses nothing.
 *
 * Screen time for a day is saved the next morning at 11:00, so only a day before yesterday counts as missing.
 */
export function catchUp(data: Pick<Dataset, 'days' | 'screen'>, today: DayKey): CatchUp {
  const result: CatchUp = {}
  const stepsEnd = newest(data.days.filter(d => d.steps !== undefined).map(d => d.date))
  if (stepsEnd === undefined || stepsEnd < addDays(today, -1)) {
    result.steps = { ends: stepsEnd, from: stepsEnd === undefined ? ALL_STEPS : addDays(stepsEnd, -2) }
  }
  const screenEnd = newest(data.screen.map(r => r.date))
  if (screenEnd !== undefined && screenEnd < addDays(today, -2)) {
    const next = addDays(screenEnd, 1)
    const oldest = addDays(today, -SCREEN_DAYS_KEPT)
    result.screen = next > oldest ? next : oldest
  }
  return result
}
