import { addDays } from './dates'
import type { Dataset, DayKey } from './types'

/** The iPhone keeps about four weeks of screen time. Older days can't be saved any more. */
const SCREEN_DAYS_KEPT = 27
/** Save steps saves the last 60 days. A run ignores its first day, which it only has in part, so it fills 59 of them. */
export const STEPS_DAYS = 60

export interface CatchUp {
  /**
   * Steps are saved by hand. The newest day that has them, if any, and whether the gap is longer than Save steps reaches
   * back, so Save steps history has to run, which saves the last 12 months.
   */
  steps?: { ends?: DayKey; history: boolean }
  /** Screen time saves itself at 11:00. The first missing day that the iPhone still keeps. */
  screen?: DayKey
}

const newest = (days: DayKey[]) => days.reduce<DayKey | undefined>((max, day) => (max === undefined || day > max ? day : max), undefined)

/**
 * What the shortcuts could still add, so the Data tab can say so.
 *
 * Steps are behind once yesterday is missing. Save steps fills the last 60 days. With no steps yet, or a longer gap, Save
 * steps history fills the last 12 months. Health keeps every step, so a late run loses nothing.
 *
 * Screen time for a day is saved the next morning at 11:00, so only a day before yesterday counts as missing.
 */
export function catchUp(data: Pick<Dataset, 'days' | 'screen'>, today: DayKey): CatchUp {
  const result: CatchUp = {}
  const stepsEnd = newest(data.days.filter(d => d.steps !== undefined).map(d => d.date))
  if (stepsEnd === undefined || stepsEnd < addDays(today, -1)) {
    // A day before the first one Save steps fills completely, with one day to spare, needs the longer run.
    result.steps = { ends: stepsEnd, history: stepsEnd === undefined || stepsEnd < addDays(today, -(STEPS_DAYS - 2)) }
  }
  const screenEnd = newest(data.screen.map(r => r.date))
  if (screenEnd !== undefined && screenEnd < addDays(today, -2)) {
    const next = addDays(screenEnd, 1)
    const oldest = addDays(today, -SCREEN_DAYS_KEPT)
    result.screen = next > oldest ? next : oldest
  }
  return result
}
