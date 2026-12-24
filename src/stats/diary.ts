import { addDays, daysBetween, formatDay } from '../data/dates'
import { KIND_NAMES, MARK_NAMES } from '../data/entries'
import type { DayKey, DayMark, DayRecord } from '../data/types'
import type { Model } from '../model'
import { areaList, type Area } from './areas'
import { savesOf, type Trip } from './cities'
import { DAY_MINUTES, lastDayOf, tellDay, type RoutePoint, type Stop } from './day'
import { specialsOf, type Special } from './special'
import type { Spot } from './spots'

/** One day as a line in the diary. */
export interface DiaryDay {
  day: DayKey
  record?: DayRecord
  /** The areas of the day and its named single places, each once, in the order they were reached. */
  areas: Area[]
  places: Spot[]
  photos: number
  note?: string
  mark?: DayMark
  /** Titles from the calendar. */
  events: string[]
  trip?: Trip
  /** What made it different from the days before, the most special first. */
  specials: Special[]
  /** Everything that can be searched, without capitals and accents. */
  search: string
}

/** Letters that are no other letter with an accent, though people who don't have them type one. */
const LETTERS: Record<string, string> = { ø: 'o', ł: 'l', đ: 'd', ð: 'd', ı: 'i', ß: 'ss', æ: 'ae', œ: 'oe', þ: 'th' }
/** Text as it is compared, so "cafe" finds "Café" and "tromso" finds "Tromsø". */
const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[øłđðıßæœþ]/g, letter => LETTERS[letter])

const names = (days: DayKey[], options: Intl.DateTimeFormatOptions[]) => days.map(d => options.map(o => plain(formatDay(d, o)).replace(/\.$/, '')))
/** The names of the months and weekdays in the phone's language, made once, because a diary can hold thousands of days. */
const MONTHS = names(Array.from({ length: 12 }, (_, i) => `2024-${String(i + 1).padStart(2, '0')}-01`), [{ month: 'long' }, { month: 'short' }])
const MONDAY = '2024-01-01'
const WEEKDAYS = names(Array.from({ length: 7 }, (_, i) => addDays(MONDAY, i)), [{ weekday: 'long' }])

/** The words that name a day, such as 12, december, dec, 2026 and saturday. Only whole words count, or "mar" would find every March. */
const dateWords = (day: DayKey) => [
  String(Number(day.slice(8))), day.slice(0, 4), ...MONTHS[Number(day.slice(5, 7)) - 1], ...WEEKDAYS[((daysBetween(MONDAY, day) % 7) + 7) % 7],
]

/** Every day with any data, newest first. Screens take it from the model, which works it out only once. */
export function diaryOf(model: Omit<Model, 'diary' | 'range' | 'period'>): DiaryDay[] {
  const { data, areaOfDay, areaOfSave, spotOf, spots, notes, tripOf } = model
  const areas = new Map(model.areas.map(a => [a.id, a]))
  const records = new Map(data.days.map(d => [d.date, d]))
  const saves = Map.groupBy(savesOf(data.points, areaOfSave, spotOf), s => s.day)
  const photos = new Map<DayKey, number>()
  for (const p of data.points) if (p.source === 'photo') photos.set(p.day, (photos.get(p.day) ?? 0) + 1)
  // An event of several days belongs to each of them, up to the last day that is listed.
  const newest = model.daysWithData.at(-1) ?? ''
  const events = new Map<DayKey, string[]>()
  for (const e of data.events) {
    const last = lastDayOf(e)
    for (let day = e.day; day <= last && day <= newest; day = addDays(day, 1)) events.set(day, [...(events.get(day) ?? []), e.title])
  }
  const lines = model.daysWithData.map(day => {
    const saved = saves.get(day) ?? []
    const named = [...new Set(saved.map(s => s.spot))].map(id => spots.get(id)!).filter(s => s.named)
    // Home is part of nearly every day, so it is only named on a day without any other named place.
    const away = named.filter(s => s.kind !== 'home')
    const { note, mark } = notes.get(day) ?? {}
    const line = {
      day,
      record: records.get(day),
      areas: [...new Set(saved.map(s => s.area))].map(id => areas.get(id)!),
      places: away.length ? away : named,
      photos: photos.get(day) ?? 0,
      note,
      mark,
      events: events.get(day) ?? [],
      trip: tripOf(day),
    }
    // The area that the day counts for belongs to them too. It can come from photos alone, and then a trip is called by it.
    // Only names are searched for, because the numbers of a position or a distance would be taken for dates.
    const main = areas.get(areaOfDay.get(day) ?? '')
    const words = [...[...line.areas, ...(main ? [main] : [])].map(a => (a.named ? a.name : a.city)), ...named.flatMap(s => [s.name, s.kind ? KIND_NAMES[s.kind] : '']), line.trip?.name, note, mark && MARK_NAMES[mark], ...line.events]
    return { ...line, search: plain(words.filter(Boolean).join('\n')) }
  })
  const specials = specialsOf(model, lines, saves)
  return lines.map(line => ({ ...line, specials: specials.get(line.day) ?? [] })).reverse()
}

/** Every year with any data, newest first. */
export const yearsOf = (daysWithData: DayKey[]): string[] => [...new Set(daysWithData.map(d => d.slice(0, 4)))].reverse()

const wordsOf = (text: string) => plain(text).split(/[\s,]+/).filter(Boolean)
const isNumber = (word: string) => /^\d+$/.test(word)
/** Whether a text contains a word. A number counts only as a word of its own, or 1 would find every "Q1" and "1:1". */
const contains = (text: string, word: string) => (isNumber(word) ? text.split(/[\s,;.()]+/).includes(word) : text.includes(word))

/** Only with one of these words is a search about what made days different. Otherwise "home" would find the days farthest from it. */
const SPECIAL = new Set(['new', 'again', 'farthest', 'longest', 'most', 'twice', 'first', 'earliest', 'latest', 'least', 'without'])

/** Whether a day contains every word, with what else counts for it. */
function matcher(text: string) {
  const words = wordsOf(text)
  const isMonth = (word: string) => MONTHS.some(month => month.includes(word))
  const isDate = words.some(isMonth) && words.some(isNumber)
  return (d: DiaryDay, more = '') => words.every(word => dateWords(d.day).includes(word) || (!(isDate && (isMonth(word) || isNumber(word))) && (contains(d.search, word) || contains(more, word))))
}

/** What made a day different, and in a search the thing that it was about. */
export function specialFor(d: DiaryDay, text = ''): Special | undefined {
  const asked = wordsOf(text).some(word => SPECIAL.has(word))
  return (asked ? d.specials.find(s => matcher(text)(d, plain(s.what))) : undefined) ?? d.specials[0]
}

/**
 * The days that contain every word, in a name, a trip, a note or the calendar, or in the date itself, such as "lisbon
 * march 2025". A month together with a number is a date, so those two are looked for nowhere else. "Most steps" and the
 * like find the days that were different in that way.
 */
export function findDays(diary: DiaryDay[], text: string): DiaryDay[] {
  const words = wordsOf(text)
  if (!words.length) return diary
  const fits = matcher(text)
  const asked = words.some(word => SPECIAL.has(word))
  return diary.filter(d => fits(d) || (asked && d.specials.some(s => fits(d, plain(s.what)))))
}

/** The events that a search was about, so the line of a day can say why it was found. */
export const eventsFound = ({ events }: DiaryDay, text: string): string[] => events.filter(title => wordsOf(text).some(w => contains(plain(title), w)))

/** An area or a single place, as the Map shows it. */
export interface PlaceRef { kind: 'area' | 'spot'; id: string }

/** The days with a save or a photo at a place, the same ones that the Map counts there. A photo with a date in the future comes from a wrong clock. */
export function daysAt({ data, areaOfSave, spotOf, lastPlaceDay }: Pick<Model, 'data' | 'areaOfSave' | 'spotOf' | 'lastPlaceDay'>, place: PlaceRef): Set<DayKey> {
  const placeOf = place.kind === 'area' ? areaOfSave : spotOf
  return new Set(data.points.filter(p => p.day <= lastPlaceDay && placeOf.get(p.key) === place.id).map(p => p.day))
}

/** How many areas or places are named in one line before the rest is only counted. */
const MOST_NAMED = 3

/** A trip's own name, or the areas where its days were spent. */
export function tripTitle({ name, from, to }: Trip, { areas, areaOfDay }: Pick<Model, 'areas' | 'areaOfDay'>) {
  if (name) return name
  const ids = Array.from({ length: daysBetween(from, to) + 1 }, (_, i) => areaOfDay.get(addDays(from, i)))
  return areaList([...new Set(ids)].flatMap(id => areas.find(a => a.id === id) ?? []), MOST_NAMED)
}

/** What the days of a trip add up to, with how many of them it is known for, and whether one of them isn't over yet. */
export interface Total { value: number; days: number; unfinished: boolean }

/** A trip as one story: its days, and everything saved on them in one line of time. */
export interface TripStory {
  /** Oldest first. */
  days: DiaryDay[]
  /** Minutes count from the first midnight of the trip and run on over its days. */
  route: RoutePoint[]
  stops: Stop[]
  length: number
  steps?: Total
  km?: Total
  photos: number
}

export function tellTrip(model: Model, trip: Trip, diary: DiaryDay[]): TripStory {
  const days = diary.filter(d => d.day >= trip.from && d.day <= trip.to).toReversed()
  const route: RoutePoint[] = []
  const stops: Stop[] = []
  for (const { day } of days) {
    const start = daysBetween(trip.from, day) * DAY_MINUTES
    const story = tellDay(model.data, day, model.spots, model.spotOf)
    route.push(...story.route.map(p => ({ ...p, minute: p.minute + start })))
    for (const stop of story.stops) {
      const last = stops.at(-1)
      // Whoever wakes up where they went to bed never left, so the night doesn't start a new stop.
      if (last && last.spot.id === stop.spot.id) last.to = stop.to + start
      else stops.push({ ...stop, from: stop.from + start, to: stop.to + start })
    }
  }
  const total = (field: 'steps' | 'distanceKm'): Total | undefined => {
    const known = days.flatMap(d => (d.record?.[field] === undefined ? [] : [d.record]))
    return known.length ? { value: known.reduce((sum, r) => sum + r[field]!, 0), days: known.length, unfinished: known.some(r => r.inProgress) } : undefined
  }
  return {
    days,
    route,
    stops,
    length: (daysBetween(trip.from, trip.to) + 1) * DAY_MINUTES,
    steps: total('steps'),
    km: total('distanceKm'),
    photos: days.reduce((sum, d) => sum + d.photos, 0),
  }
}
