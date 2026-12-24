import { isIsoDate } from '../data/dates'
import type { DayKey } from '../data/types'

/**
 * The app runs these shortcuts by their names, so the setup guide gives them exactly these names. Renaming one on the
 * iPhone, or here, breaks its button.
 */
export const SAVE_STEPS = 'Save steps'
/** A copy of Save steps that asks for a year and saves all of it, for past years and after a long break. */
export const SAVE_STEPS_YEAR = 'Save steps year'
export const SAVE_SCREEN_TIME = 'Save screen time'
/** Opens the Photos app at the first photo from a moment on. It saves nothing, and no picture comes into the app. */
export const SHOW_PHOTOS = 'Show photos'

/**
 * A link that opens the Shortcuts app and runs a shortcut, with a day or a moment as its input
 * ([Apple](https://support.apple.com/guide/shortcuts/run-a-shortcut-from-a-url-apd624386f42/ios)). It only opens an app
 * on the same iPhone, so nothing is sent anywhere.
 */
export function runShortcut(name: string, day?: string) {
  const input = day ? `&input=text&text=${encodeURIComponent(day)}` : ''
  return `shortcuts://run-shortcut?name=${encodeURIComponent(name)}${input}`
}

/** The shortcuts that were started from the Data tab and whose files nobody loaded since, each with the day it was. */
export type Started = Record<string, DayKey>

const KEY = 'started-shortcuts'

/** Remembered outside the app too, because an iPhone may close it while Shortcuts is open. */
export function rememberStarted(started: Started) {
  try {
    localStorage.setItem(KEY, JSON.stringify(started))
  } catch {
    // Then only this visit knows.
  }
}

export function recallStarted(): Started {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return Object.fromEntries(Object.entries(saved ?? {}).filter(([, day]) => typeof day === 'string' && isIsoDate(day)))
  } catch {
    return {}
  }
}
