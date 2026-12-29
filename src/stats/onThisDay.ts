import { addDays, isIsoDate } from '../data/dates'
import { isMark, SICK } from '../data/entries'
import type { DayKey } from '../data/types'
import type { DiaryDay } from './diary'
import type { Special } from './special'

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
  /** What made it different, unless it was a hard day. */
  special?: Special
}

/** The same date in another year. 29 February becomes the 28th where there is none. */
export function sameDateIn(year: number, day: DayKey): DayKey {
  // Four digits, because a camera with a wrong clock can date a photo to the year 1.
  const four = String(year).padStart(4, '0')
  const date = `${four}${day.slice(4)}`
  return isIsoDate(date) ? date : `${four}-02-28`
}

/** Nobody needs to be reminded of a bad day, or of one that was marked as sick once. */
const wasHard = ({ mood, note }: DiaryDay) => mood === 'low' || mood === 'bad' || note === SICK
/** What counts of a day. Of a hard one that is only what someone wrote, and not the long night. */
const worth = (d: DiaryDay): Pick<DiaryDay, 'note' | 'mood' | 'trip' | 'photos' | 'specials'> => (wasHard(d) ? { note: isMark(d.note) ? undefined : d.note, photos: 0, specials: [] } : d)
/**
 * Whether there is more to a day than steps and the places of every week. A place that is new, or that someone came back
 * to, has a star.
 */
const tells = (day: DiaryDay) => {
  const { note, mood, trip, photos, specials } = worth(day)
  return Boolean(note || mood === 'great' || trip || photos || specials.length)
}

/** 18 photos and 20 are about as many. Only around twice as many say more. */
const about = (count: number) => Math.round(Math.log2(count + 1))

/** What says most comes first: own words, a great day, then what was special, a trip, and the number of photos. */
const more = (a: ReturnType<typeof worth>, b: ReturnType<typeof worth>) =>
  Number(Boolean(b.note)) - Number(Boolean(a.note))
  || Number(b.mood === 'great') - Number(a.mood === 'great')
  || Math.min(b.specials[0]?.days ?? 0, 1e6) - Math.min(a.specials[0]?.days ?? 0, 1e6)
  || Number(Boolean(b.trip)) - Number(Boolean(a.trip))
  || about(b.photos) - about(a.photos)

/**
 * What happened on a date in every earlier year, the last one first. When the date itself has nothing to tell, the day of
 * that week that has most is taken, and an ordinary day only when the whole week is one. A hard day is not even that.
 */
export function onThisDay(diary: DiaryDay[], date: DayKey): Memory[] {
  const byDay = new Map(diary.map(d => [d.day, d]))
  const first = Number(diary.at(-1)?.day.slice(0, 4) ?? Infinity)
  const memories: Memory[] = []
  const remember = (line: DiaryDay, exact: boolean, plain = false) => memories.push({ line, exact, plain, special: worth(line).specials[0] })
  for (let year = Number(date.slice(0, 4)) - 1; year >= first; year--) {
    const same = sameDateIn(year, date)
    // Below 29 February stands the 28th of another year, and then the card has to say so.
    const exact = same.slice(4) === date.slice(4)
    const line = byDay.get(same)
    if (line && tells(line)) {
      remember(line, exact)
      continue
    }
    // The nearest days come first, so of two with as much to tell the nearer one wins.
    const week = Array.from({ length: AROUND * 2 }, (_, i) => byDay.get(addDays(same, (i % 2 ? 1 : -1) * (Math.floor(i / 2) + 1)))).filter(d => d !== undefined && tells(d))
    const best = week.sort((a, b) => more(worth(a!), worth(b!)))[0]
    if (best) remember(best, false)
    else if (line && !wasHard(line)) remember(line, exact, true)
  }
  return memories
}
