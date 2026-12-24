import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { loadCityNames, type NameNear } from './data/cityNames'
import { db, readHome, readSkipped } from './data/db'
import { noEntries } from './data/entries'
import { makeSample } from './data/sample'
import { addDays, daysBetween, toDayKey } from './data/dates'
import type { Dataset, DayKey, DayMark, DayNote, DayRecord } from './data/types'
import { findAreas, type Area } from './stats/areas'
import { chosenHome, homeOf, isEveryday, mainCities, tripsOf, type Trip } from './stats/cities'
import { lastFullDay, period, photoSeries, type DayValue, type Period, type Range } from './stats/daily'
import { diaryOf, type DiaryDay } from './stats/diary'
import { findInsights, type Insight } from './stats/insights'
import { findSpots, type Spot } from './stats/spots'

/** What is stored on this device, or the made-up sample when nothing is stored yet. */
export function useDataset(): Dataset | undefined {
  const stored = useLiveQuery(async (): Promise<Dataset> => {
    try {
      const [days, points, screen, events, areaNames, spotNames, dayNotes, tripNames, hidden, saved, home, skipped] = await Promise.all([
        db.days.orderBy('date').toArray(),
        db.points.orderBy('day').toArray(),
        db.screen.orderBy('date').toArray(),
        db.events.orderBy('day').toArray(),
        db.areaNames.toArray(),
        db.spotNames.toArray(),
        db.dayNotes.toArray(),
        db.tripNames.toArray(),
        db.hidden.toArray(),
        db.meta.get('savedAt'),
        readHome(),
        readSkipped(),
      ])
      return { isSample: false, days, points, screen, events, areaNames, spotNames, dayNotes, tripNames, hidden, home, skipped, savedAt: saved?.value }
    } catch (error) {
      console.error('Stored data could not be opened', error)
      return { isSample: false, days: [], points: [], screen: [], events: [], ...noEntries() }
    }
  }, [])
  return useMemo(() => {
    if (!stored) return undefined
    return stored.days.length || stored.points.length || stored.screen.length || stored.events.length ? stored : makeSample()
  }, [stored])
}

export interface Model {
  data: Dataset
  range: Range
  period: Period
  /** The last day with final totals. Averages end here. */
  lastDay: DayKey
  /** Places need no final totals, so they are shown up to today. */
  lastPlaceDay: DayKey
  steps: DayValue[]
  distance: DayValue[]
  floors: DayValue[]
  /** Seconds of screen time for each day. */
  screen: DayValue[]
  photos: DayValue[]
  /** The day that was still in progress at the last save. */
  unfinished?: DayRecord & { isToday: boolean }
  areas: Area[]
  areaOfDay: Map<DayKey, string>
  /** The area each save belongs to. */
  areaOfSave: Map<string, string>
  /** The chosen home city, or the one with the most days until one is chosen. */
  home?: Area
  /** The other city of everyday life, and a third one visited now and then, from the last twelve months. */
  city?: Area
  third?: Area
  /** Home and the other city, once enough days are spent there. Days anywhere else are days away. */
  everyday: Set<string>
  homeChosen: boolean
  spots: Map<string, Spot>
  /** The single place each save belongs to. */
  spotOf: Map<string, string>
  /** Every day with any data, oldest first. */
  daysWithData: DayKey[]
  insights: Insight[]
  /** What the person wrote about days, and how they marked them. */
  notes: Map<DayKey, DayNote>
  marked: Map<DayKey, DayMark>
  /** Days in a row away from both main cities. */
  trips: Trip[]
  tripOf: (day: DayKey) => Trip | undefined
  /** Every day as a line of the diary, newest first. It is worked out when a screen first asks for it, and then kept. */
  diary: () => DiaryDay[]
}

function series(days: DayRecord[], field: 'steps' | 'distanceKm' | 'floors', lastDay: DayKey): DayValue[] {
  return days.flatMap(d => (d[field] === undefined || d.inProgress || d.date > lastDay ? [] : [{ date: d.date, value: d[field] }]))
}

const daysOfTrip = ({ from, to }: Trip) => Array.from({ length: daysBetween(from, to) + 1 }, (_, i) => addDays(from, i))

/** Everything that does not depend on the chosen period. */
function analyze(data: Dataset, nameNear?: NameNear) {
  const lastDay = lastFullDay(data)
  if (!lastDay) return undefined
  const today = toDayKey(new Date())
  const totals = new Map<DayKey, number>()
  for (const r of data.screen) if (r.date <= lastDay) totals.set(r.date, (totals.get(r.date) ?? 0) + r.seconds)
  const steps = series(data.days, 'steps', lastDay)
  const screen = [...totals].map(([date, value]) => ({ date, value }))
  const { areas, areaOfDay, areaOfSave } = findAreas(data.points, data.areaNames, nameNear)
  const home = homeOf(areas, data.home)
  // A single place says where it lies itself. An area reaches far, so its own text can be wrong for a place at its rim.
  const nameOfArea = new Map(areas.filter(a => a.named).map(a => [a.id, a.name]))
  const { spots, spotOf } = findSpots(data.points, data.spotNames, (spot, firstSave) => {
    const area = nameOfArea.get(areaOfSave.get(firstSave)!)
    return area ? `near ${area}` : nameNear?.(spot.lat, spot.lon)?.text
  })
  const lastPlaceDay = data.points.reduce((max, p) => (p.day > max && p.day <= today ? p.day : max), lastDay)
  const { city, third } = home ? mainCities(areas, areaOfDay, home, lastPlaceDay) : {}
  // Days in a second city that is rarely visited are days away, so they can be a trip.
  const second = city && isEveryday(areaOfDay, city.id, lastPlaceDay) ? city : undefined
  // A camera with a wrong clock can date a photo years ahead, and nobody has been on that trip yet.
  const sofar = new Map([...areaOfDay].filter(([day]) => day <= today))
  const trips = home ? tripsOf(sofar, home.id, second?.id, data.tripNames) : []
  const tripByDay = new Map(trips.flatMap(t => daysOfTrip(t).map(day => [day, t] as const)))
  const marked = new Map(data.dayNotes.flatMap(n => (n.mark ? [[n.day, n.mark] as const] : [])))
  const daysWithData = [...new Set([...data.days.map(d => d.date), ...data.points.map(p => p.day), ...data.screen.map(r => r.date), ...data.events.map(e => e.day)])].filter(d => d <= today).sort()
  const newest = data.days.at(-1)
  const base = {
    data, lastDay, lastPlaceDay, steps, screen, areas, areaOfDay, areaOfSave, home, city, third, everyday: new Set([home, second].flatMap(a => a?.id ?? [])), homeChosen: Boolean(chosenHome(areas, data.home)), spots, spotOf, daysWithData,
    notes: new Map(data.dayNotes.map(n => [n.day, n])), marked, trips, tripOf: (day: DayKey) => tripByDay.get(day),
    distance: series(data.days, 'distanceKm', lastDay),
    floors: series(data.days, 'floors', lastDay),
    photos: photoSeries(data.points, lastDay),
    unfinished: newest && (newest.inProgress || newest.date > lastDay) ? { ...newest, isToday: newest.date === today } : undefined,
    insights: findInsights({ steps, screen, lastDay, areas, home, areaOfDay, marked: new Set(marked.keys()) }),
    firstDay: [data.days[0]?.date, data.points[0]?.day, screen[0]?.date].filter(d => d !== undefined).sort()[0] ?? lastDay,
  }
  let lines: DiaryDay[] | undefined
  return { ...base, diary: () => (lines ??= diaryOf(base)) }
}

/** Without a chosen period, it starts at 90 days, or at 30 when there is not much data yet. */
function withPeriod(base: NonNullable<ReturnType<typeof analyze>>, chosen?: Range): Model {
  // A year that was chosen before other files were loaded can be gone, and then there is all time to look at.
  const isGone = typeof chosen === 'string' && chosen !== 'all' && !base.daysWithData.some(d => d.startsWith(chosen))
  const range = isGone ? 'all' : chosen ?? (daysBetween(base.firstDay, base.lastDay) < 45 ? 30 : 90)
  return { ...base, range, period: period(range, base.lastDay, base.firstDay) }
}

export function buildModel(data: Dataset, chosen?: Range, nameNear?: NameNear): Model | undefined {
  const base = analyze(data, nameNear)
  return base && withPeriod(base, chosen)
}

/** What the places are near that came without the name of a city, as photos do. Only then the list of cities is loaded. */
function useNameNear(data: Dataset | undefined) {
  const wanted = useMemo(() => data?.points.some(p => !p.city) ?? false, [data])
  const [answer, setAnswer] = useState<{ nameNear?: NameNear }>()
  useEffect(() => {
    if (!wanted || answer) return
    let closed = false
    loadCityNames().then(nameNear => ({ nameNear }), error => {
      console.warn('The names of cities could not be loaded, so positions are shown', error)
      return {}
    }).then(found => { if (!closed) setAnswer(found) })
    return () => { closed = true }
  }, [wanted, answer])
  return { nameNear: answer?.nameNear, known: data !== undefined && (!wanted || answer !== undefined) }
}

export function useModel(data: Dataset | undefined, chosen: Range | undefined): Model | undefined {
  const { nameNear, known } = useNameNear(data)
  // The first screen waits for the names, so none of them changes under someone's eyes. Later nothing disappears for them.
  const [started, setStarted] = useState(false)
  if (known && !started) setStarted(true)
  // One value for both, or the moment of starting would count as a change and everything would be worked out twice.
  const ready = known || started
  const base = useMemo(() => (data && ready ? analyze(data, nameNear) : undefined), [data, nameNear, ready])
  return useMemo(() => base && withPeriod(base, chosen), [base, chosen])
}
