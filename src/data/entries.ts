import { counted, listed } from '../ui/format'
import { isIsoDate } from './dates'
import type { AddedPlace, AreaName, Backup, DayKey, DayNote, Entries, Mood, PlaceKind, TripDay, TripPart } from './types'

/** Written into every backup, so a file from another app is never taken for one. */
const MARKER = 'Traces'
/** The app's name until 21 December 2026. Backups saved before then carry it, and still count. */
const OLD_MARKERS = ['My Dashboard']
/**
 * Raise it when a backup can hold something new. An older version of the app then asks for an update, because it would save its
 * next backup without that. `READER` in `parse.ts` goes up too, so the app reads the refused backup once it is updated.
 */
const VERSION = 4
/** Since when backups can hold moods, the chosen days of trips, and places that were added by hand. */
const MOODS_SINCE = 2
const TRIP_DAYS_SINCE = 3
const ADDED_SINCE = 4
export const NAME_LENGTH = 60
export const NOTE_LENGTH = 500

export const KIND_NAMES: Record<PlaceKind, string> = { home: 'Home', work: 'Work', family: 'Family', friends: 'Friends', sport: 'Sport' }
/** How time at each kind of place is called in a week. */
export const KIND_TIME: Record<PlaceKind, string> = { home: 'At home', work: 'At work', family: 'With family', friends: 'With friends', sport: 'Sport' }
export const KINDS = Object.keys(KIND_NAMES) as PlaceKind[]

/** The kind that a name says by itself. So a place called Home is one, without picking that as well. */
export const kindIn = (name: string) => KINDS.find(k => KIND_NAMES[k].toLowerCase() === name.toLowerCase())

/**
 * The name a place gets when its kind is picked. A place without a name is called by its kind, and a name that only says
 * the old kind follows to the new one. Any other name stays. Empty means that the place has no name.
 */
export function nameWithKind(name: string, before: PlaceKind | undefined, after: PlaceKind | undefined) {
  const saysKind = before !== undefined && kindIn(name) === before
  return after && (!name || saysKind) ? KIND_NAMES[after] : name
}

/** The kind that comes with a name another place has. One like Home says it itself, and then the kind from before goes. */
export const kindWith = ({ name, kind }: { name: string; kind?: PlaceKind }, before: PlaceKind | undefined) => kind ?? (kindIn(name) ? undefined : before)

/** The kind of a place, unless its name already says it. */
export const kindBeside = ({ name, kind }: { name: string; kind?: PlaceKind }) =>
  kind && kindIn(name) !== kind ? KIND_NAMES[kind] : undefined

/** The moods from the best to the worst, as every screen shows them. Their names are for the search and for screen readers. */
export const MOOD_NAMES: Record<Mood, string> = { great: 'Great', good: 'Good', okay: 'Okay', low: 'Low', bad: 'Bad' }
export const MOODS = Object.keys(MOOD_NAMES) as Mood[]
const TRIP_PARTS: TripPart[] = ['first', 'later', 'none']

/** What someone can say about a day, and how one of each is called. Whatever else is added here also counts in a backup. */
const SAID: Record<keyof Omit<DayNote, 'day'>, string> = { note: 'note', mood: 'mood' }
/** The same for the days of trips. */
const SAID_OF_TRIPS: Record<keyof Omit<TripDay, 'day'>, string> = { name: 'trip name', part: 'chosen trip day' }
/** How many days have each of them. */
const countSaid = <T extends object>(days: T[], said: Partial<Record<keyof T, string>>) =>
  Object.entries(said).map(([key, what]) => ({ what: what as string, count: days.filter(d => d[key as keyof T]).length }))
const countDays = (e: Entries) => [...countSaid(e.dayNotes, SAID), ...countSaid(e.tripDays, SAID_OF_TRIPS)]

/** A day with what was really said about it, or nothing at all when nothing was, or everything was taken back. */
export function dayWith<T extends { day: DayKey }>(day: DayKey, said: Partial<T>): T | undefined {
  const left = Object.entries(said).filter(([key, value]) => key !== 'day' && value)
  return left.length ? { day, ...Object.fromEntries(left) } as T : undefined
}

/** Until 29 December 2026 a day could also be marked as one of these. */
export const SICK = 'Sick'
const OLD_MARKS = ['Holiday', 'Leave', SICK]
/** Whether a note is nothing but the word of a mark. */
export const isMark = (note: string | undefined) => note !== undefined && OLD_MARKS.includes(note)
/** The note of a day that was marked. It begins with that word, so the search still finds the day. Only a full note stays as it is. */
export function noteWithMark(note: string | undefined, mark: unknown) {
  const word = OLD_MARKS.find(w => w.toLowerCase() === mark)
  if (!word || (note && new RegExp(`^${word}\\b`, 'i').test(note))) return note
  const both = note ? `${word}. ${note}` : word
  return both.length > NOTE_LENGTH ? note : both
}

/** Of two notes for one day the second one counts. The word of a mark takes no note's place, but goes in front of it. */
export function joinNotes(first: string | undefined, second: string | undefined) {
  if (first && isMark(second)) return isMark(first) ? second : noteWithMark(first, second!.toLowerCase())
  if (second && isMark(first)) return noteWithMark(second, first!.toLowerCase())
  return second ?? first
}

export const noEntries = (): Entries => ({ areaNames: [], spotNames: [], dayNotes: [], tripDays: [], addedPlaces: [] })

/** Each name, note, mood and added place counts once, and so do the home city and each chosen day of a trip. */
export const countEntries = (e: Entries) =>
  e.spotNames.length + e.areaNames.length + e.addedPlaces.length + (e.home ? 1 : 0) + countDays(e).reduce((sum, { count }) => sum + count, 0)

/** The entries in words, such as "4 place names, your home city and 2 notes". */
export function describeEntries(e: Entries) {
  return listed([
    e.spotNames.length > 0 && counted(e.spotNames.length, 'place name'),
    e.areaNames.length > 0 && counted(e.areaNames.length, 'area name'),
    e.addedPlaces.length > 0 && counted(e.addedPlaces.length, 'added place'),
    e.home && 'your home city',
    ...countDays(e).map(({ what, count }) => count > 0 && counted(count, what)),
  ].filter(t => typeof t === 'string'))
}

/** What a backup knows nothing about, because it is older than moods, chosen trip days or added places are. That it has none takes none away. */
export const unknownTo = ({ version }: Backup, here: Entries): Entries => ({
  ...noEntries(),
  dayNotes: version < MOODS_SINCE ? here.dayNotes.filter(d => d.mood).map(({ day, mood }) => ({ day, mood })) : [],
  // The name of a trip moves when its first day is taken out, so it stays with the day that it moved to.
  tripDays: version < TRIP_DAYS_SINCE ? here.tripDays.filter(d => d.part).map(({ day, part, name }) => ({ day, part, ...(name && part !== 'none' ? { name } : {}) })) : [],
  addedPlaces: version < ADDED_SINCE ? here.addedPlaces : [],
})

/** The backup as a file. Plain JSON, so it can be read and checked in any text app. */
export function toBackupText(e: Entries, savedAt: string) {
  const backup = {
    backup: MARKER,
    version: VERSION,
    savedAt,
    ...(e.home ? { home: e.home } : {}),
    places: e.spotNames,
    areas: e.areaNames,
    days: e.dayNotes,
    trips: e.tripDays,
    added: e.addedPlaces,
  }
  return `${JSON.stringify(backup, null, 1)}\n`
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isPosition = (v: Record<string, unknown>) =>
  typeof v.lat === 'number' && typeof v.lon === 'number' && Math.abs(v.lat) <= 90 && Math.abs(v.lon) <= 180
const isText = (v: unknown, most: number): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= most
const isDay = (v: unknown): v is string => typeof v === 'string' && v.length === 10 && isIsoDate(v)
/** One of the values that this app knows, or nothing. */
const oneOf = <T extends string>(values: T[], v: unknown) => values.find(known => known === v)

function readName(v: unknown, withKind: boolean): AreaName | undefined {
  if (!isObject(v) || !isPosition(v) || !isText(v.id, 40) || !isText(v.name, NAME_LENGTH)) return undefined
  const kind = withKind ? oneOf(KINDS, v.kind) : undefined
  return { id: v.id, lat: v.lat as number, lon: v.lon as number, name: v.name.trim(), ...(kind ? { kind } : {}) }
}

function readDay(v: unknown): DayNote | undefined {
  if (!isObject(v) || !isDay(v.day)) return undefined
  return dayWith<DayNote>(v.day, { note: noteWithMark(isText(v.note, NOTE_LENGTH) ? v.note.trim() : undefined, v.mark), mood: oneOf(MOODS, v.mood) })
}

const readTrip = (v: unknown): TripDay | undefined =>
  isObject(v) && isDay(v.day) ? dayWith<TripDay>(v.day, { name: isText(v.name, NAME_LENGTH) ? v.name.trim() : undefined, part: oneOf(TRIP_PARTS, v.part) }) : undefined

/** A time of a day such as 09:30. Written like this, times can be compared as they are. */
export const isClock = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)

function readAdded(v: unknown): AddedPlace | undefined {
  if (!isObject(v) || !isPosition(v) || !isText(v.id, 40) || !isDay(v.day) || !isClock(v.from)) return undefined
  // Without a time to leave that makes sense, the arrival still counts.
  return { id: v.id, day: v.day, lat: v.lat as number, lon: v.lon as number, from: v.from, ...(isClock(v.to) && v.to > v.from ? { to: v.to } : {}) }
}

/** Reads a backup. What cannot be read is counted and reported, never dropped without a word. */
export function parseBackup(text: string): { backup?: Backup; problems: string[] } {
  let raw: unknown
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    return { problems: ['This backup is damaged, so it was not used. Save a new one under Names and notes in the Data tab.'] }
  }
  if (!isObject(raw) || (raw.backup !== MARKER && !OLD_MARKERS.includes(raw.backup as string)) || typeof raw.savedAt !== 'string' || Number.isNaN(Date.parse(raw.savedAt))) {
    return { problems: ['This file is not a backup from this app, so it was not used.'] }
  }
  if (typeof raw.version !== 'number' || raw.version > VERSION) {
    return { problems: ['This backup comes from a newer version of Traces. Update Traces under About Traces in the Data tab, then load the folder again.'] }
  }
  let skipped = 0
  const all = <T>(list: unknown, read: (v: unknown) => T | undefined): T[] => {
    if (!Array.isArray(list)) return []
    const found = list.map(read)
    skipped += found.filter(f => f === undefined).length
    return found.filter(f => f !== undefined)
  }
  const home = isObject(raw.home) && isPosition(raw.home) ? { lat: raw.home.lat as number, lon: raw.home.lon as number } : undefined
  const backup: Backup = {
    savedAt: raw.savedAt,
    version: raw.version,
    ...(home ? { home } : {}),
    spotNames: all(raw.places, v => readName(v, true)),
    areaNames: all(raw.areas, v => readName(v, false)),
    dayNotes: all(raw.days, readDay),
    tripDays: all(raw.trips, readTrip),
    addedPlaces: all(raw.added, readAdded),
    // Backups from 23 and 24 December 2026 can also have `hidden`, for an option that is gone. It is left alone.
  }
  return { backup, problems: skipped ? [`${counted(skipped, 'entry', 'entries')} could not be read and ${skipped === 1 ? 'was' : 'were'} skipped.`] : [] }
}
