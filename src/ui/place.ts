import { isIsoDate } from '../data/dates'
import type { DayKey } from '../data/types'
import type { Range } from '../stats/daily'
import type { PlaceRef } from '../stats/diary'
import { LAYERS, type Layer, type MapWindow } from '../stats/mapData'
import { DATA_PAGES, DIARY_PARTS, MAP_LISTS, RANGES, TAB_NAMES, TRENDS_PARTS, type DataPage, type DiaryPart, type MapList, type Tab, type TrendsPart } from './parts'

const KEY = 'where-i-was'
/**
 * iPhones close web apps in the background without asking, for example while someone copies steps from the guide into
 * Shortcuts. Within this time the app opens exactly where it was. Later, the newest day is more useful than an old one.
 */
const SHORT_BREAK = 3 * 60 * 60 * 1000

/**
 * What the Diary shows: days or trips, searched for a text, only those at one place, or a single trip by any of its days, and on top of
 * it its cards.
 */
export interface DiaryView { part: DiaryPart; text: string; place?: PlaceRef; trip?: DayKey; cards?: boolean }

/** What the Map shows. The app keeps it, so it is the same again for someone who comes back to it. */
export interface MapView {
  layer: Layer
  /** The place that is open below the map. */
  pick?: PlaceRef
  /**
   * The period of a map that was opened from another page, such as a year from the Diary. It lies on top of that page, and
   * the Map tab itself keeps the period that was chosen there.
   */
  opened?: Range
  /** The list that is open in full, on a page of its own. */
  list?: MapList
  /** The part of the map that was on screen when the list was opened. Its places are the ones listed. */
  seen?: MapWindow
}
export const FIRST_VIEW: MapView = { layer: 'time' }

/**
 * Where someone is in the app. Holds no loaded data, only which screen, day and period were chosen. What was searched
 * in the diary, and the place whose days it showed, are forgotten with the app.
 */
export interface Place {
  tab: Tab
  part: TrendsPart
  diary: Pick<DiaryView, 'part' | 'trip' | 'cards'>
  /** What the Map counts, and a period or a list that lies on top of it. Never where it was, or which place was open. */
  map: Partial<Pick<MapView, 'layer' | 'opened' | 'list'>>
  /** The period of Trends, and the one of the Map, which starts with all time and can be a calendar year or month. */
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

export const START: Place = { tab: 'day', part: 'overview', diary: { part: 'days' }, map: {}, naming: false, guides: [], scroll: 0 }

/** Trends has the short ones only. The Map also has calendar years and months. */
const isRange = (saved: unknown) => RANGES.some(([range]) => range === saved)
const isMapRange = (saved: unknown) => isRange(saved) || (typeof saved === 'string' && /^\d{4}(-\d{2})?$/.test(saved))

/** What was saved can be from an older version, so every value is checked before it is used. */
export function recallPlace(now = Date.now()): Place {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    const kept: Place = {
      ...START,
      ...(Object.hasOwn(TAB_NAMES, saved.tab) ? { tab: saved.tab } : {}),
      ...(Object.hasOwn(TRENDS_PARTS, saved.part) ? { part: saved.part } : {}),
      ...(Object.hasOwn(DIARY_PARTS, saved.diary?.part) ? { diary: { part: saved.diary.part } } : {}),
      ...(isRange(saved.range) ? { range: saved.range } : {}),
    }
    if (!(now - saved.at < SHORT_BREAK)) return kept
    return {
      ...kept,
      ...(isMapRange(saved.mapRange) ? { mapRange: saved.mapRange } : {}),
      ...(typeof saved.day === 'string' && isIsoDate(saved.day) ? { day: saved.day } : {}),
      diary: {
        ...kept.diary,
        ...(typeof saved.diary?.trip === 'string' && isIsoDate(saved.diary.trip) ? { trip: saved.diary.trip, ...(saved.diary.cards === true ? { cards: true } : {}) } : {}),
      },
      map: {
        ...(LAYERS.includes(saved.map?.layer) ? { layer: saved.map.layer } : {}),
        ...(isMapRange(saved.map?.opened) ? { opened: saved.map.opened } : {}),
        ...(Object.hasOwn(MAP_LISTS, saved.map?.list) ? { list: saved.map.list } : {}),
      },
      ...(kept.tab === 'data' && Object.hasOwn(DATA_PAGES, saved.dataPage) ? { dataPage: saved.dataPage } : {}),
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
