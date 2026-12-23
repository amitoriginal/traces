import { addDays, formatDay, isIsoDate } from '../data/dates'
import type { DayKey, Hidden } from '../data/types'
import type { Model } from '../model'
import { formatTripDays } from '../ui/format'
import { inLine, type Area } from './areas'
import type { Trip } from './cities'
import { tripTitle, type DiaryDay } from './diary'
import { hiddenArea, hiddenNow, hiddenSpot } from './hidden'

/** So many days before and after the date still count as that week. */
const AROUND = 3

/** What an earlier year has to tell about a date. */
export interface Memory {
  /** Its year can be one earlier than the date asked for, because the week around New Year lies in two. */
  line: DiaryDay
  /** False when the date itself had nothing to tell, and this is another day of that week. */
  exact: boolean
  /** An ordinary day, such as one that only steps are known of. */
  plain: boolean
}

/** The same date in another year. 29 February becomes the 28th where there is none. */
export function sameDateIn(year: number, day: DayKey): DayKey {
  // Four digits, because a camera with a wrong clock can date a photo to the year 1.
  const four = String(year).padStart(4, '0')
  const date = `${four}${day.slice(4)}`
  return isIsoDate(date) ? date : `${four}-02-28`
}

/**
 * Whether there is more to a day than steps and the places of every week. A place that is new, or that someone came back
 * to, has a star. Nobody needs to be reminded of being sick, so then only their own words count, and not the long night.
 */
const tells = (d: DiaryDay) => Boolean(d.note || (d.mark !== 'sick' && (d.mark || d.trip || d.photos || d.specials.length)))

/** 18 photos and 20 are about as many. Only around twice as many say more. */
const about = (count: number) => Math.round(Math.log2(count + 1))

/** What says most comes first: own words, then what was special, a trip, and the number of photos. */
const more = (a: DiaryDay, b: DiaryDay) =>
  Number(Boolean(b.note)) - Number(Boolean(a.note))
  || Math.min(b.specials[0]?.days ?? 0, 1e6) - Math.min(a.specials[0]?.days ?? 0, 1e6)
  || Number(Boolean(b.trip)) - Number(Boolean(a.trip))
  || about(b.photos) - about(a.photos)

/**
 * What happened on a date in every earlier year, the last one first. When the date itself has nothing to tell, the day of
 * that week that has most is taken, and an ordinary day only when the whole week is one.
 */
export function onThisDay(model: Parameters<typeof hiddenNow>[0], diary: DiaryDay[], date: DayKey): Memory[] {
  const { isDay: isHidden } = hiddenNow(model)
  const byDay = new Map(diary.map(d => [d.day, d]))
  const first = Number(diary.at(-1)?.day.slice(0, 4) ?? Infinity)
  const memories: Memory[] = []
  for (let year = Number(date.slice(0, 4)) - 1; year >= first; year--) {
    const same = sameDateIn(year, date)
    // Below 29 February stands the 28th of another year, and then the card has to say so.
    const exact = same.slice(4) === date.slice(4)
    const line = byDay.get(same)
    const itself = line && !isHidden(same) ? line : undefined
    if (itself && tells(itself)) {
      memories.push({ line: itself, exact, plain: false })
      continue
    }
    // The nearest days come first, so of two with as much to tell the nearer one wins.
    const week = Array.from({ length: AROUND * 2 }, (_, i) => byDay.get(addDays(same, (i % 2 ? 1 : -1) * (Math.floor(i / 2) + 1)))).filter(d => d !== undefined && tells(d) && !isHidden(d.day))
    const best = week.sort((a, b) => more(a!, b!))[0]
    if (best) memories.push({ line: best, exact: false, plain: false })
    else if (itself) memories.push({ line: itself, exact, plain: true })
  }
  return memories
}

/** By its own name and not only the city nearby, or two areas near one city would look the same. */
const everyDay = (area: Area) => `Every day ${area.named ? 'in ' : ''}${inLine(area)}`

/** What was hidden, in words: a day, the days of a trip, or a place by its name today. */
export function nameOfHidden({ areas, spots, tripOf, ...model }: Pick<Model, 'areas' | 'areaOfDay' | 'spots' | 'tripOf'>, hidden: Hidden): string {
  if ('from' in hidden) {
    const { from, to } = hidden
    if (from === to) return formatDay(from, { day: 'numeric', month: 'long', year: 'numeric' })
    const trip = tripOf(from)
    return [trip && tripTitle(trip, { areas, ...model }), formatTripDays(hidden, true)].filter(Boolean).join(', ')
  }
  const spot = hiddenSpot(spots, hidden)
  if (spot) return `Every day at ${spot.named ? spot.name : 'a place without a name'}`
  const area = hiddenArea(areas, hidden)
  return area ? everyDay(area) : 'Every day at a place that is gone'
}

/** What the person can leave out when they don't want to see a memory again, and how each one is called. */
export function hideChoices({ everyday }: Pick<Model, 'everyday'>, { day, trip, areas, places }: DiaryDay): { name: string; hide: Hidden }[] {
  const isLong = (t: Trip) => t.from !== t.to
  return [
    { name: 'This day', hide: { id: day, from: day, to: day } },
    ...(trip && isLong(trip) ? [{ name: `The whole trip, ${formatTripDays(trip)}`, hide: { id: `${trip.from}/${trip.to}`, from: trip.from, to: trip.to } }] : []),
    // Someone's own cities would take nearly every day with them.
    ...areas.filter(a => !everyday.has(a.id) && (a.named || a.near)).map(a => ({ name: everyDay(a), hide: { id: a.id, kind: 'area' as const, lat: a.lat, lon: a.lon } })),
    ...places.filter(s => s.kind !== 'home' && s.kind !== 'work').map(s => ({ name: `Every day at ${s.name}`, hide: { id: s.id, kind: 'spot' as const, lat: s.lat, lon: s.lon } })),
  ]
}
