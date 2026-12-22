import { isIsoDate } from '../data/dates'
import type { DayKey } from '../data/types'
import type { Range } from '../stats/daily'
import { RANGES, TAB_NAMES, TRENDS_PARTS, type Tab, type TrendsPart } from './parts'

const KEY = 'where-i-was'
/**
 * iPhones close web apps in the background without asking, for example while someone copies steps from the guide into
 * Shortcuts. Within this time the app opens exactly where it was. Later, the newest day is more useful than an old one.
 */
const SHORT_BREAK = 3 * 60 * 60 * 1000

/** Where someone is in the app. Holds no loaded data, only which screen, day and period were chosen. */
export interface Place {
  tab: Tab
  part: TrendsPart
  range?: Range
  day?: DayKey
  setup: boolean
  /** The guides that were unfolded in the setup steps. */
  guides: string[]
  scroll: number
}

export const START: Place = { tab: 'day', part: 'overview', setup: false, guides: [], scroll: 0 }

/** What was saved can be from an older version, so every value is checked before it is used. */
export function recallPlace(now = Date.now()): Place {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    const kept: Place = {
      ...START,
      ...(Object.hasOwn(TAB_NAMES, saved.tab) ? { tab: saved.tab } : {}),
      ...(Object.hasOwn(TRENDS_PARTS, saved.part) ? { part: saved.part } : {}),
      ...(RANGES.some(([range]) => range === saved.range) ? { range: saved.range } : {}),
    }
    if (!(now - saved.at < SHORT_BREAK)) return kept
    return {
      ...kept,
      ...(typeof saved.day === 'string' && isIsoDate(saved.day) ? { day: saved.day } : {}),
      setup: saved.setup === true,
      guides: Array.isArray(saved.guides) ? saved.guides.filter((g: unknown) => typeof g === 'string') : [],
      scroll: Number.isFinite(saved.scroll) ? saved.scroll : 0,
    }
  } catch {
    return START // Storage can be blocked. Then the app simply starts from the beginning.
  }
}

const WELCOMED = 'welcomed'

/** Whether the welcome of a first visit was closed once. If storage is blocked it greets again, which does no harm. */
export function wasWelcomed() {
  try {
    return localStorage.getItem(WELCOMED) === 'yes'
  } catch {
    return false
  }
}

export function rememberWelcomed() {
  try {
    localStorage.setItem(WELCOMED, 'yes')
  } catch {
    // Then it greets again next time.
  }
}

export function rememberPlace(place: Place, now = Date.now()) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...place, at: now }))
  } catch {
    // Nothing to do: only the place in the app is lost, never any data.
  }
}
