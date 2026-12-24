import { isIsoDate } from '../data/dates'
import type { DayKey } from '../data/types'
import type { Range } from '../stats/daily'
import type { PlaceRef } from '../stats/diary'
import { DATA_PAGES, DIARY_PARTS, RANGES, TAB_NAMES, TRENDS_PARTS, type DataPage, type DiaryPart, type Tab, type TrendsPart } from './parts'

const KEY = 'where-i-was'
/**
 * iPhones close web apps in the background without asking, for example while someone copies steps from the guide into
 * Shortcuts. Within this time the app opens exactly where it was. Later, the newest day is more useful than an old one.
 */
const SHORT_BREAK = 3 * 60 * 60 * 1000

/**
 * What the Diary shows: days or trips, searched for a text, only those at one place, a single year such as '2025', or a
 * single trip by any of its days. A trip can be opened from its year, and then lies on top of it.
 */
export interface DiaryView { part: DiaryPart; text: string; place?: PlaceRef; year?: string; trip?: DayKey }

/**
 * Where someone is in the app. Holds no loaded data, only which screen, day and period were chosen. What was searched
 * in the diary, and the place whose days it showed, are forgotten with the app.
 */
export interface Place {
  tab: Tab
  part: TrendsPart
  diary: Pick<DiaryView, 'part' | 'year' | 'trip'>
  /** The period of Trends, and the one of the Map, which starts with all time and can be a calendar year. */
  range?: Range
  mapRange?: Range
  day?: DayKey
  /** The page that is open on top of the Data tab. */
  dataPage?: DataPage
  /** Whether places are being named one after the other. */
  naming: boolean
  /** The guides for making shortcuts that were unfolded. */
  guides: string[]
  scroll: number
}

export const START: Place = { tab: 'day', part: 'overview', diary: { part: 'days' }, naming: false, guides: [], scroll: 0 }

/** What was saved can be from an older version, so every value is checked before it is used. */
export function recallPlace(now = Date.now()): Place {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    const kept: Place = {
      ...START,
      ...(Object.hasOwn(TAB_NAMES, saved.tab) ? { tab: saved.tab } : {}),
      ...(Object.hasOwn(TRENDS_PARTS, saved.part) ? { part: saved.part } : {}),
      ...(Object.hasOwn(DIARY_PARTS, saved.diary?.part) ? { diary: { part: saved.diary.part } } : {}),
      ...(RANGES.some(([range]) => range === saved.range) ? { range: saved.range } : {}),
    }
    if (!(now - saved.at < SHORT_BREAK)) return kept
    return {
      ...kept,
      ...(RANGES.some(([range]) => range === saved.mapRange) || /^\d{4}$/.test(saved.mapRange) ? { mapRange: saved.mapRange } : {}),
      ...(typeof saved.day === 'string' && isIsoDate(saved.day) ? { day: saved.day } : {}),
      diary: {
        ...kept.diary,
        ...(/^\d{4}$/.test(saved.diary?.year) ? { year: saved.diary.year } : {}),
        ...(typeof saved.diary?.trip === 'string' && isIsoDate(saved.diary.trip) ? { trip: saved.diary.trip } : {}),
      },
      ...(kept.tab === 'data' && Object.hasOwn(DATA_PAGES, saved.dataPage) ? { dataPage: saved.dataPage } : {}),
      // Until 24 December 2026, the guides were remembered as `setup`. Whoever had them open during that update finds them again.
      ...(kept.tab === 'data' && saved.setup === true ? { dataPage: 'shortcuts' as const } : {}),
      naming: saved.naming === true,
      guides: Array.isArray(saved.guides) ? saved.guides.filter((g: unknown) => typeof g === 'string') : [],
      scroll: Number.isFinite(saved.scroll) ? saved.scroll : 0,
    }
  } catch {
    return START // Storage can be blocked. Then the app simply starts from the beginning.
  }
}

/** So the app starts from the beginning, after a screen that could not be drawn. */
export function forgetPlace() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Then nothing was remembered either.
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
