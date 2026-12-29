import { isIsoDate, startOfDay } from '../data/dates'
import type { DayKey } from '../data/types'

/**
 * The app runs these shortcuts by their names, so the guides give them exactly these names. Renaming one on the
 * iPhone, or here, breaks its button.
 */
export const SAVE_STEPS = 'Save steps'
/** A copy of Save steps that asks for a year and saves all of it, for past years and after a long break. */
export const SAVE_STEPS_YEAR = 'Save steps year'
export const SAVE_SCREEN_TIME = 'Save screen time'
export const SAVE_PLACES = 'Save places'
export const SAVE_PHOTO_PLACES = 'Save photo places'
export const SAVE_PHOTOS_YEAR = 'Save photos year'
/** Opens the Photos app at the first photo from a moment on. It saves nothing, and no picture comes into the app. */
export const SHOW_PHOTOS = 'Show photos'

/**
 * Every shortcut and when it runs, for someone who has them all on the phone and wonders which one to tap. The page
 * Shortcuts starts with this list. The guides below it (`src/screens/Shortcuts.tsx`) and docs/shortcuts.md say the same,
 * and a test compares them.
 */
export const RUNS: { who: string; shortcuts: { name: string; when: string }[] }[] = [
  {
    who: 'You run these',
    shortcuts: [
      { name: SAVE_STEPS, when: 'About once a week, when the Data tab asks' },
      { name: SAVE_STEPS_YEAR, when: 'Once for each year you want to see, and when the Data tab asks after a long break' },
      { name: SAVE_PHOTOS_YEAR, when: 'Once for each year you want to see, and after two weeks without Save photo places' },
    ],
  },
  {
    who: 'These run by themselves',
    shortcuts: [
      { name: SAVE_PLACES, when: 'Several times a day, and when you arrive or leave' },
      { name: SAVE_SCREEN_TIME, when: 'Every morning at 11:00' },
      { name: SAVE_PHOTO_PLACES, when: 'Every Sunday morning at 11:30' },
      { name: 'Save calendar', when: 'Every evening, if you use the calendar' },
    ],
  },
  { who: 'Traces runs this one', shortcuts: [{ name: SHOW_PHOTOS, when: 'When you tap the number of photos on a day or a trip' }] },
]

/**
 * A link that opens the Shortcuts app and runs a shortcut, with a day or a moment as its input
 * ([Apple](https://support.apple.com/guide/shortcuts/run-a-shortcut-from-a-url-apd624386f42/ios)). It only opens an app
 * on the same iPhone, so nothing is sent anywhere.
 */
export function runShortcut(name: string, day?: string) {
  const input = day ? `&input=text&text=${encodeURIComponent(day)}` : ''
  return `shortcuts://run-shortcut?name=${encodeURIComponent(name)}${input}`
}

/** What the number of photos on a day or a trip opens: the Photos app, at the first photo from that day on. */
export const showPhotos = (from: DayKey, what: 'day' | 'trip') => ({ href: runShortcut(SHOW_PHOTOS, startOfDay(from)), says: `Open Photos at this ${what}` })

/**
 * A link that opens a shortcut without running it, to see whether it still runs by itself
 * ([Apple](https://support.apple.com/guide/shortcuts/open-create-and-run-a-shortcut-apda283236d7/ios)).
 */
export const openShortcut = (name: string) => `shortcuts://open-shortcut?name=${encodeURIComponent(name)}`

/** The shortcuts that were started from the Data tab and whose files nobody loaded since, each with the day it was. */
export type Started = Record<string, DayKey>

/** What still waits after a load. Only a whole folder surely has the new files. */
export const stillStarted = (started: Started, { ours }: { ours: number }, isWhole: boolean): Started => (isWhole && ours ? {} : started)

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
