import { listed } from '../ui/format'
import { daysBetween, isIsoDate } from './dates'
import type { AreaName, Backup, DayMark, DayNote, Entries, Hidden, PlaceKind, TripName } from './types'

/** Written into every backup, so a file from another app is never taken for one. */
const MARKER = 'Traces'
/** The app's name until 21 December 2026. Backups saved before then carry it, and still count. */
const OLD_MARKERS = ['My Dashboard']
const VERSION = 1
export const NAME_LENGTH = 60
export const NOTE_LENGTH = 500

export const KIND_NAMES: Record<PlaceKind, string> = { home: 'Home', work: 'Work', family: 'Family', friends: 'Friends', sport: 'Sport' }
/** How time at each kind of place is called in a week. */
export const KIND_TIME: Record<PlaceKind, string> = { home: 'At home', work: 'At work', family: 'With family', friends: 'With friends', sport: 'Sport' }
export const KINDS = Object.keys(KIND_NAMES) as PlaceKind[]

/**
 * The name a place gets when its kind is picked. A place without a name is called by its kind, and a name that only says
 * the old kind follows to the new one. Any other name stays. Empty means that the place has no name.
 */
export function nameWithKind(name: string, before: PlaceKind | undefined, after: PlaceKind | undefined) {
  const saysKind = before !== undefined && name.toLowerCase() === KIND_NAMES[before].toLowerCase()
  return after && (!name || saysKind) ? KIND_NAMES[after] : name
}

export const MARK_NAMES: Record<DayMark, string> = { holiday: 'Holiday', leave: 'Leave', sick: 'Sick' }
export const MARKS = Object.keys(MARK_NAMES) as DayMark[]

export const noEntries = (): Entries => ({ areaNames: [], spotNames: [], dayNotes: [], tripNames: [], hidden: [] })

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`

/** Each name, note, mark, trip and hidden day or place counts once, and so does the home city. */
export function countEntries(e: Entries) {
  const notes = e.dayNotes.filter(d => d.note).length
  const marks = e.dayNotes.filter(d => d.mark).length
  return e.spotNames.length + e.areaNames.length + (e.home ? 1 : 0) + notes + marks + e.tripNames.length + e.hidden.length
}

/** The entries in words, such as "4 place names, your home city and 2 notes". */
export function describeEntries(e: Entries) {
  const notes = e.dayNotes.filter(d => d.note).length
  const marks = e.dayNotes.filter(d => d.mark).length
  // A hidden trip counts with each of its days.
  const hiddenDays = e.hidden.reduce((sum, h) => sum + ('from' in h ? daysBetween(h.from, h.to) + 1 : 0), 0)
  const hiddenPlaces = e.hidden.filter(h => 'kind' in h).length
  return listed([
    e.spotNames.length > 0 && plural(e.spotNames.length, 'place name'),
    e.areaNames.length > 0 && plural(e.areaNames.length, 'area name'),
    e.home && 'your home city',
    notes > 0 && plural(notes, 'note'),
    marks > 0 && plural(marks, 'marked day'),
    e.tripNames.length > 0 && plural(e.tripNames.length, 'trip name'),
    hiddenDays > 0 && plural(hiddenDays, 'hidden day'),
    hiddenPlaces > 0 && plural(hiddenPlaces, 'hidden place'),
  ].filter(t => typeof t === 'string'))
}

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
    trips: e.tripNames,
    ...(e.hidden.length ? { hidden: e.hidden } : {}),
  }
  return `${JSON.stringify(backup, null, 1)}\n`
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isPosition = (v: Record<string, unknown>) =>
  typeof v.lat === 'number' && typeof v.lon === 'number' && Math.abs(v.lat) <= 90 && Math.abs(v.lon) <= 180
const isText = (v: unknown, most: number): v is string => typeof v === 'string' && v.trim().length > 0 && v.length <= most
const isDay = (v: unknown): v is string => typeof v === 'string' && v.length === 10 && isIsoDate(v)

function readName(v: unknown, withKind: boolean): AreaName | undefined {
  if (!isObject(v) || !isPosition(v) || !isText(v.id, 40) || !isText(v.name, NAME_LENGTH)) return undefined
  const kind = withKind && KINDS.includes(v.kind as PlaceKind) ? (v.kind as PlaceKind) : undefined
  return { id: v.id, lat: v.lat as number, lon: v.lon as number, name: v.name.trim(), ...(kind ? { kind } : {}) }
}

function readDay(v: unknown): DayNote | undefined {
  if (!isObject(v) || !isDay(v.day)) return undefined
  const note = isText(v.note, NOTE_LENGTH) ? v.note.trim() : undefined
  const mark = MARKS.includes(v.mark as DayMark) ? (v.mark as DayMark) : undefined
  return note || mark ? { day: v.day, ...(note ? { note } : {}), ...(mark ? { mark } : {}) } : undefined
}

const readTrip = (v: unknown): TripName | undefined =>
  isObject(v) && isDay(v.day) && isText(v.name, NAME_LENGTH) ? { day: v.day, name: v.name.trim() } : undefined

function readHidden(v: unknown): Hidden | undefined {
  if (!isObject(v) || !isText(v.id, 40)) return undefined
  if (isDay(v.from) && isDay(v.to) && v.from <= v.to) return { id: v.id, from: v.from, to: v.to }
  return isPosition(v) && (v.kind === 'area' || v.kind === 'spot') ? { id: v.id, kind: v.kind, lat: v.lat as number, lon: v.lon as number } : undefined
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
    return { problems: ['This backup comes from a newer version of the app. Close the app completely, open it again, and load the folder once more.'] }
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
    ...(home ? { home } : {}),
    spotNames: all(raw.places, v => readName(v, true)),
    areaNames: all(raw.areas, v => readName(v, false)),
    dayNotes: all(raw.days, readDay),
    tripNames: all(raw.trips, readTrip),
    hidden: all(raw.hidden, readHidden),
  }
  return { backup, problems: skipped ? [`${plural(skipped, 'entry', 'entries')} could not be read and ${skipped === 1 ? 'was' : 'were'} skipped.`] : [] }
}

/**
 * Whether a backup should replace the entries on this device. Only when they are older than the backup, so a change made
 * since is never undone. Entries from before backups existed carry no time, so they are only replaced when there are none.
 */
export function shouldRestore(backupSavedAt: string, changedAt: string | undefined, localCount: number) {
  if (changedAt) return Date.parse(backupSavedAt) > Date.parse(changedAt)
  return localCount === 0
}
