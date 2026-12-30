/** A calendar day in the phone's local time, written YYYY-MM-DD. */
export type DayKey = string

export interface DayRecord {
  date: DayKey
  steps?: number
  distanceKm?: number
  floors?: number
  /** Every save so far was made on this day itself, so its totals are not final. */
  inProgress?: true
}

/** `added` is a place that the person added to a day by hand. */
export type PointSource = 'log' | 'photo' | 'track' | 'added'

export interface PlacePoint {
  /** Unique per moment and position, so loading the same file twice adds nothing. */
  key: string
  time: string
  day: DayKey
  lat: number
  lon: number
  city?: string
  source: PointSource
  /** Extras that a save can carry at the end of its line. */
  weather?: string
  battery?: string
  song?: string
  /** What happened, in the words another shortcut handed on, such as "sleep" or "Car connected". */
  event?: string
  /** For a place that was added by hand: what the person entered. */
  added?: AddedPlace
}

export interface CalendarEvent {
  key: string
  day: DayKey
  start: string
  end: string
  title: string
  allDay: boolean
  /** When the file it came from was written, so an older file never replaces a newer one. */
  savedAt: string
}

export interface ScreenRecord {
  date: DayKey
  app: string
  seconds: number
  /** Seconds for each hour of the day, when the shortcut saves hour by hour. */
  byHour?: number[]
}

export type FileKind = 'health' | 'location' | 'photos' | 'screentime' | 'calendar' | 'track' | 'backup' | 'unknown'

/** What one file contained, in the form the rest of the app uses. */
export interface ParsedFile {
  kind: FileKind
  days: DayRecord[]
  points: PlacePoint[]
  screen: ScreenRecord[]
  events: CalendarEvent[]
  /** What the person entered in the app, from a backup file. */
  backup?: Backup
  savedAt?: string
  /** How many different photos a file has, also without a location, and up to which day it goes, if that is known. */
  photos?: { count: number; upTo?: DayKey }
  problems: string[]
}

/** A short record of each loaded file, shown on the Data screen. */
export interface FileNote {
  name: string
  kind: FileKind
  found: string
  problems: string[]
  /** The file's size and last change when it was read, and the reader that read it, so an unchanged file can be skipped. */
  size?: number
  modified?: number
  reader?: number
}

/** What a single place is to the person. Only they can know it, so it comes from them, like its name. */
export type PlaceKind = 'home' | 'work' | 'family' | 'friends' | 'sport'

/** A name the person gave to an area or to a single place. A single place can also have a kind. */
export interface AreaName {
  id: string
  lat: number
  lon: number
  name: string
  kind?: PlaceKind
}

/** How a day was. Nobody has to say it. */
export type Mood = 'great' | 'good' | 'okay' | 'low' | 'bad'

/** What the person said about a day: what they wrote, and how it was. */
export interface DayNote {
  day: DayKey
  note?: string
  mood?: Mood
}

/** Whether a trip begins on a day, goes on from the day before, or has nothing to do with it. */
export type TripPart = 'first' | 'later' | 'none'

/**
 * What the person said about a day of a trip. A trip is found again from the saves each time, so its name is kept with one
 * of its days. Where the person chose its first or last day, each of its days says that it belongs there.
 */
export interface TripDay {
  day: DayKey
  name?: string
  part?: TripPart
}

/** A place that no file knows, added to a day by hand, with times such as 13:05 by the clock of that place. */
export interface AddedPlace {
  /** When it was added. It stays the same when the times are changed. */
  id: string
  day: DayKey
  lat: number
  lon: number
  from: string
  /** When they left. Without it, only the arrival is known. */
  to?: string
}

/** Everything the person entered in the app, as opposed to what came from files. */
export interface Entries {
  home?: { lat: number; lon: number }
  areaNames: AreaName[]
  spotNames: AreaName[]
  dayNotes: DayNote[]
  tripDays: TripDay[]
  addedPlaces: AddedPlace[]
}

/** The entries as saved in a backup file, and when that was. */
export interface Backup extends Entries {
  savedAt: string
  /** Which kind of backup it is. Older ones can't have everything that a newer one can. */
  version: number
}

export interface Dataset extends Entries {
  isSample: boolean
  days: DayRecord[]
  points: PlacePoint[]
  screen: ScreenRecord[]
  events: CalendarEvent[]
  /** When the newest Health file was written on the phone. */
  savedAt?: string
}
