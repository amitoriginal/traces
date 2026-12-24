import Dexie, { type Table } from 'dexie'
import { AREA_KM } from '../stats/areas'
import { SPOT_KM } from '../stats/spots'
import { addDays, formatDay } from './dates'
import { mergeDays, mergeEvents, mergePhotos } from './merge'
import { distanceKm, fileKind, isNotDownloaded, parseFile, READER } from './parse'
import { countEntries, describeEntries, shouldRestore } from './entries'
import type { AreaName, Backup, CalendarEvent, DayMark, DayNote, DayRecord, Entries, FileNote, PlaceKind, PlacePoint, ScreenRecord, TripName } from './types'

const MAX_FILE_BYTES = 40_000_000

class TracesDb extends Dexie {
  days!: Table<DayRecord, string>
  points!: Table<PlacePoint, string>
  screen!: Table<ScreenRecord, [string, string]>
  files!: Table<FileNote, string>
  events!: Table<CalendarEvent, string>
  areaNames!: Table<AreaName, string>
  spotNames!: Table<AreaName, string>
  dayNotes!: Table<DayNote, string>
  tripNames!: Table<TripName, string>
  meta!: Table<{ key: string; value: string }, string>

  constructor() {
    // The app was called My Dashboard until 21 December 2026. It moved to a new address then, so it starts afresh here.
    super('traces')
    this.version(1).stores({
      days: 'date',
      points: 'key, day',
      screen: '[date+app], date',
      files: 'name',
      areaNames: 'id',
      meta: 'key',
    })
    this.version(2).stores({ events: 'key, day', spotNames: 'id' })
    this.version(3).stores({ dayNotes: 'day', tripNames: 'day' })
    this.version(4).stores({ hidden: 'id' })
    // Days and places could be hidden from On this day for one day. The owner dropped that, so its table goes as well.
    this.version(5).stores({ hidden: null })
  }
}

export const db = new TracesDb()

export interface LoadResult {
  filesRead: number
  daysFound: number
  placesAdded: number
  screenDays: number
  eventsFound: number
  /** A backup in the folder, and whether it replaced the entries on this device. */
  backup?: { used: boolean; savedAt: string; entries: string }
  ignored: number
  notDownloaded: number
  /** Files that were read before and haven't changed since, so they were left alone. */
  skipped: number
  problems: { name: string; text: string }[]
}

/** How far a load has come: files looked at so far, of all picked, and whether what was found is being stored. */
export interface LoadProgress { done: number; total: number; storing: boolean }

type ReadableFile = Pick<File, 'name' | 'size' | 'text'> & { lastModified?: number }

/** Compares moments, not text, because the phone's time zone can change between saves. */
const isLater = (a: string, b: string) => !b || Date.parse(a) > Date.parse(b)

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`

/**
 * Reads the files the person picked and adds them to what is already stored. Nothing leaves the phone.
 *
 * A file read before is skipped when its size and the moment of its last change are the same, the reader is the same,
 * and it had no problem then. Every save changes one of the two, so an updated file is always read. A browser that
 * gives no moment of change gets every file read, and so does `again`, the button Read all files again.
 *
 * `whole` means the person picked a whole folder, so a file read before that isn't in it any more was deleted there. Its
 * note goes, so Loaded files stops listing it. What it added stays, as with any file.
 */
export async function loadFiles(files: ReadableFile[], { again = false, whole = false, onProgress }: { again?: boolean; whole?: boolean; onProgress?: (progress: LoadProgress) => void } = {}): Promise<LoadResult> {
  // Tells the page how far it has come, a few times a second, so a long load is seen to move.
  let told = 0
  const tell = (done: number, storing = false) => {
    if (!storing && done > 0 && done < files.length && Date.now() - told < 100) return
    told = Date.now()
    onProgress?.({ done, total: files.length, storing })
  }
  const result: LoadResult = { filesRead: 0, daysFound: 0, placesAdded: 0, screenDays: 0, eventsFound: 0, ignored: 0, notDownloaded: 0, skipped: 0, problems: [] }
  const readBefore = new Map(again ? [] : (await db.files.toArray()).map(note => [note.name, note]))
  const days: DayRecord[] = []
  const points = new Map<string, PlacePoint>()
  const screenByDay = new Map<string, ScreenRecord[]>()
  const eventFiles: CalendarEvent[][] = []
  const notes: FileNote[] = []
  let savedAt = ''
  let backup: Backup | undefined

  for (const [index, file] of files.entries()) {
    tell(index)
    if (isNotDownloaded(file.name)) {
      result.notDownloaded++
      continue
    }
    if (fileKind(file.name) === 'unknown') {
      result.ignored++
      continue
    }
    const before = readBefore.get(file.name)
    const unchanged = before !== undefined && Boolean(file.lastModified) && before.modified === file.lastModified && before.size === file.size
    if (unchanged && before.reader === READER && !before.problems.length) {
      result.skipped++
      continue
    }
    const note: FileNote = { name: file.name, kind: fileKind(file.name), found: 'Nothing', problems: [], loadedAt: Date.now(), size: file.size, ...(file.lastModified ? { modified: file.lastModified } : {}), reader: READER }
    notes.push(note)
    if (file.size > MAX_FILE_BYTES) {
      note.problems.push('This file is too large to read here (over 40 MB).')
    } else {
      try {
        const parsed = parseFile(file.name, await file.text())
        result.filesRead++
        days.push(...parsed.days)
        // Two shortcuts can save in the same second at the same place, and only one of them has something to tell.
        parsed.points.forEach(p => points.set(p.key, { ...points.get(p.key), ...p }))
        if (parsed.screen.length) screenByDay.set(parsed.screen[0].date, parsed.screen)
        if (parsed.events.length) eventFiles.push(parsed.events)
        if (parsed.kind === 'health' && parsed.savedAt && isLater(parsed.savedAt, savedAt)) savedAt = parsed.savedAt
        note.problems = parsed.problems
        if (parsed.days.length) note.found = plural(parsed.days.length, 'day')
        if (parsed.points.length) note.found = plural(parsed.points.length, 'save')
        // The date stays on one line where the list is narrow.
        if (parsed.photos) note.found = `${plural(parsed.photos.count, 'photo')}${parsed.photos.upTo ? `, up to ${formatDay(parsed.photos.upTo, { day: 'numeric', month: 'short', year: 'numeric' }).replaceAll(' ', '\u00a0')}` : ''}`
        if (parsed.screen.length) note.found = plural(parsed.screen.length, 'app')
        if (parsed.events.length) note.found = plural(parsed.events.length, 'event')
        if (parsed.backup) {
          note.found = plural(countEntries(parsed.backup), 'entry', 'entries')
          // Saving the backup again may have kept both copies, so the newest one counts.
          if (!backup || isLater(parsed.backup.savedAt, backup.savedAt)) backup = parsed.backup
        }
      } catch {
        note.problems.push('This file could not be opened. It may still be syncing from iCloud.')
      }
    }
    note.problems.forEach(text => result.problems.push({ name: file.name, text }))
  }

  tell(files.length)
  tell(files.length, true)
  await db.transaction('rw', [db.days, db.points, db.screen, db.events, db.files, db.meta, ...ENTRY_TABLES()], async () => {
    const known = await db.days.bulkGet([...new Set(days.map(d => d.date))])
    const merged = mergeDays(known.filter(d => d !== undefined), days)
    await db.days.bulkPut(merged)
    result.daysFound = merged.length

    const before = await db.points.count()
    const found = Map.groupBy(points.values(), p => (p.source === 'photo' ? 'photos' : 'saves'))
    const photos = found.get('photos') ?? []
    if (photos.length) {
      // One day more at both ends, because in another time zone a photo can belong to the day before or after.
      const days = photos.map(p => p.day).sort()
      const stored = await db.points.where('day').between(addDays(days[0], -1), addDays(days.at(-1)!, 1), true, true).filter(p => p.source === 'photo').toArray()
      const merged = mergePhotos(stored, photos)
      await db.points.bulkDelete(merged.gone)
      await db.points.bulkPut(merged.photos)
    }
    await db.points.bulkPut(found.get('saves') ?? [])
    result.placesAdded = Math.max(0, (await db.points.count()) - before)

    // A Screen Time file is the whole day, so a new copy replaces that day instead of adding to it. All days are
    // replaced in two steps rather than two for each day, which made a first load of a large folder slow.
    if (screenByDay.size) {
      await db.screen.where('date').anyOf([...screenByDay.keys()]).delete()
      await db.screen.bulkPut([...screenByDay.values()].flat())
    }
    result.screenDays = screenByDay.size

    if (eventFiles.length) {
      const days = eventFiles.flat().flatMap(e => [e.day, e.savedAt.slice(0, 10)]).filter(Boolean).sort()
      const stored = await db.events.where('day').between(days[0], days.at(-1), true, true).toArray()
      const events = mergeEvents(stored, eventFiles)
      await db.events.bulkDelete(stored.map(e => e.key))
      await db.events.bulkPut(events)
      result.eventsFound = events.length
    }

    await db.files.bulkPut(notes)
    if (whole) {
      // iCloud's stand-in for a file that isn't downloaded is the file's name as .name.icloud, so that file is still there.
      const inFolder = new Set(files.map(f => (isNotDownloaded(f.name) ? f.name.slice(1, -'.icloud'.length) : f.name)))
      const gone = await db.files.filter(note => !inFolder.has(note.name)).toArray()
      await db.files.bulkDelete(gone.map(note => note.name))
      // What they brought stays, but no folder could bring it back. The question before deleting has to say so.
      if (gone.some(note => note.kind !== 'backup' && note.found !== 'Nothing')) await db.meta.put({ key: 'filesGone', value: 'yes' })
    }
    const previous = (await db.meta.get('savedAt'))?.value ?? ''
    if (savedAt && isLater(savedAt, previous)) await db.meta.put({ key: 'savedAt', value: savedAt })
    if (result.filesRead || result.skipped) await db.meta.put({ key: 'loadedAt', value: new Date().toISOString() })
    if (backup) {
      const changedAt = (await db.meta.get('entriesChangedAt'))?.value
      const savedHere = (await db.meta.get('backupSavedAt'))?.value
      // The backup this app saved or restored last, with nothing changed since, is already in place. Saying more would
      // only call it older, or bring back what is already here, on every load of the same folder.
      const inPlace = savedHere !== undefined && Date.parse(savedHere) === Date.parse(backup.savedAt) && (!changedAt || !isLater(changedAt, savedHere))
      if (!inPlace) {
        const used = shouldRestore(backup.savedAt, changedAt, countEntries(await readEntries()))
        if (used) await restore(backup)
        result.backup = { used, savedAt: backup.savedAt, entries: describeEntries(backup) }
      }
    }
  })

  // Asks the browser to keep this data. Home Screen web apps normally get a yes without a prompt.
  if (result.filesRead && typeof navigator !== 'undefined') await navigator.storage?.persist?.().catch(() => false)
  return result
}

/** The tables that hold what the person entered, as opposed to what came from files. */
const ENTRY_TABLES = () => [db.areaNames, db.spotNames, db.dayNotes, db.tripNames]

/** Remembers when the entries last changed, so an older backup never undoes a newer change. */
const touch = () => db.meta.put({ key: 'entriesChangedAt', value: new Date().toISOString() })

/** Saves a name for an area and drops older names for it, whose position may have shifted a little since. */
type Position = Pick<AreaName, 'id' | 'lat' | 'lon'>

async function rename(table: Table<AreaName, string>, radiusKm: number, { id, lat, lon }: Position, name: string, kind?: PlaceKind) {
  await db.transaction('rw', table, db.meta, async () => {
    await table.filter(old => distanceKm(old.lat, old.lon, lat, lon) <= radiusKm).delete()
    if (name) await table.put({ id, lat, lon, name, ...(kind ? { kind } : {}) })
    await touch()
  })
}

export const nameArea = (area: Position, name: string) => rename(db.areaNames, AREA_KM, area, name)

/** The same for a single place, such as home or work, which can also be given a kind. An empty name takes it away. */
export const nameSpot = (spot: Position, name: string, kind?: PlaceKind) => rename(db.spotNames, SPOT_KM, spot, name, kind)

/** Remembers which city is home. */
export const chooseHome = ({ lat, lon }: { lat: number; lon: number }) =>
  db.transaction('rw', db.meta, async () => {
    await db.meta.put({ key: 'home', value: `${lat},${lon}` })
    await touch()
  })

export async function readHome() {
  const [lat, lon] = (await db.meta.get('home'))?.value.split(',').map(Number) ?? []
  return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : undefined
}

/** Changes the note or the mark of a day. A day left with neither is removed. */
async function changeDay(day: string, change: Partial<Omit<DayNote, 'day'>>) {
  await db.transaction('rw', db.dayNotes, db.meta, async () => {
    const next: DayNote = { ...(await db.dayNotes.get(day)), ...change, day }
    if (!next.note) delete next.note
    if (!next.mark) delete next.mark
    if (next.note || next.mark) await db.dayNotes.put(next)
    else await db.dayNotes.delete(day)
    await touch()
  })
}

export const writeNote = (day: string, note: string) => changeDay(day, { note: note.trim() || undefined })
export const markDay = (day: string, mark?: DayMark) => changeDay(day, { mark })

/** Names the trip from one day to another. A name kept with another day of the same trip is replaced. */
export const nameTrip = ({ from, to }: { from: string; to: string }, name: string) =>
  db.transaction('rw', db.tripNames, db.meta, async () => {
    await db.tripNames.where('day').between(from, to, true, true).delete()
    await db.tripNames.put({ day: from, name })
    await touch()
  })

/**
 * The places that someone chose not to name, so nobody asks about them again. That is no entry of theirs and needs no
 * backup, but a position says where they were, so it is deleted with the loaded data.
 */
export async function readSkipped(): Promise<{ lat: number; lon: number }[]> {
  return JSON.parse((await db.meta.get('skippedPlaces'))?.value ?? '[]')
}

export const skipPlace = ({ lat, lon }: { lat: number; lon: number }) =>
  db.transaction('rw', db.meta, async () => {
    await db.meta.put({ key: 'skippedPlaces', value: JSON.stringify([...await readSkipped(), { lat, lon }]) })
  })

/** What is stored next to the data itself. */
export interface Stored {
  /** The loaded files, the one that changed last first. Among hundreds, that is the one someone looks for. */
  files: FileNote[]
  /** Whether files are gone from the folder whose days are still here. */
  filesGone: boolean
  /** When names and notes were changed last, and when a backup of them was handed over last. */
  changedAt?: string
  backupAt?: string
  /** Where the places are that need no name. */
  skipped: { lat: number; lon: number }[]
  /** The storage could not be opened. Whatever is in it is still there. */
  failed?: true
}

export async function readStored(): Promise<Stored> {
  const [files, gone, changed, backup, skipped] = await Promise.all([db.files.orderBy('name').reverse().toArray(), db.meta.get('filesGone'), db.meta.get('entriesChangedAt'), db.meta.get('backupSavedAt'), readSkipped()])
  files.sort((a, b) => (b.modified ?? 0) - (a.modified ?? 0))
  return { files, filesGone: gone !== undefined, changedAt: changed?.value, backupAt: backup?.value, skipped }
}

export async function readEntries(): Promise<Entries> {
  const [areaNames, spotNames, dayNotes, tripNames, home] = await Promise.all([db.areaNames.toArray(), db.spotNames.toArray(), db.dayNotes.toArray(), db.tripNames.toArray(), readHome()])
  return { areaNames, spotNames, dayNotes, tripNames, ...(home ? { home } : {}) }
}

/** Puts the entries of a backup in place of the ones on this device. It counts as a backup that is already saved. */
async function restore(backup: Backup) {
  await Promise.all(ENTRY_TABLES().map(t => t.clear()))
  await Promise.all([db.areaNames.bulkPut(backup.areaNames), db.spotNames.bulkPut(backup.spotNames), db.dayNotes.bulkPut(backup.dayNotes), db.tripNames.bulkPut(backup.tripNames)])
  if (backup.home) await db.meta.put({ key: 'home', value: `${backup.home.lat},${backup.home.lon}` })
  else await db.meta.delete('home')
  await db.meta.bulkPut([{ key: 'entriesChangedAt', value: backup.savedAt }, { key: 'backupSavedAt', value: backup.savedAt }])
}

/** Remembers when a backup was handed over, to say later whether anything changed since. */
export const backupSaved = (savedAt: string) => db.meta.put({ key: 'backupSavedAt', value: savedAt })

export async function deleteEverything() {
  // Settings are kept, because they are choices and not loaded data. The home city and skipped places say where someone
  // was, so they go too, and so do names, notes and the times of their last change and backup.
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.filter(t => t.name !== 'meta').map(t => t.clear()))
    await db.meta.bulkDelete(['savedAt', 'loadedAt', 'home', 'entriesChangedAt', 'backupSavedAt', 'skippedPlaces', 'filesGone'])
  })
}
