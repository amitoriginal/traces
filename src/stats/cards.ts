import { addDays, daysFrom, formatDay, weekday } from '../data/dates'
import { distanceKm } from '../data/parse'
import type { DayKey } from '../data/types'
import type { Model } from '../model'
import { counted, formatCount, formatDecimal, formatKm } from '../ui/format'
import { AREA_KM, areaList, capital, shortName, type Area } from './areas'
import { chosenHome } from './cities'
import { isMonth, mean, quantile } from './daily'
import { MOST_NAMED, totalOf, type DiaryDay, type Total } from './diary'
import type { Trip } from './trips'
import { MOST, sayWhole, type PeriodStory, type Told } from './year'

/** What a day looks like as a square: away, not here yet, without steps, or with few, some or many of them. */
export type DayLook = 'away' | 'coming' | 'unknown' | 'few' | 'some' | 'many'
export type Animal = 'goat' | 'bird' | 'dog' | 'cat'
/** What stands on a day of a month: a trip begins, or it has the most steps or photos. */
export type Sticker = 'tent' | 'shoe' | 'camera'
export interface CardPlace { name?: string; lat: number; lon: number; days: number }

/** The words of a card: above, large below its picture, and in a joke below that. */
interface Words {
  tag: string; big: string; small: string
  /** Which years a card of all time is about, such as "2014–2026". Steps can begin years after the first photo. */
  span?: string
}
/** All that stands on a card. Whatever is not in here can't end up on one. */
export type RecapCard = Words & (
  | { kind: 'year'; year: string; days: DayLook[] }
  /** One look for each month. One without anything looks as if it had not come yet. */
  | { kind: 'years'; years: { year: string; months: DayLook[] }[] }
  | { kind: 'trips'; places: CardPlace[] }
  /** Such as "2,047 kilometers" and "2,730,000 steps". */
  | { kind: 'walk'; km: string; steps?: string }
  | { kind: 'climb' }
  | { kind: 'best'; month: string; date: string; where: string }
  /** `others` stands beside the ones it is not. */
  | { kind: 'animal'; animal: Animal; others: string }
  | { kind: 'month'; title: string; startsOn: number; days: { look: DayLook; stickers: Sticker[] }[]; marks: { sticker: Sticker; says: string }[] }
)

/** In degrees, about eleven kilometers. A card says which town it was, and never where in it. */
const rough = (degrees: number) => Math.round(degrees * 10) / 10
const MARATHON_KM = 42.195
const EARTH_KM = 40075
/** In years. An arrival further away than this is nothing to look forward to. */
const PATIENCE = 100
/** An iPhone counts about ten feet of climbing as one floor. */
const FLOOR_METERS = 3
/** In meters, the highest first. Whoever climbed less than the last one gets no mountain. */
const PEAKS: [name: string, height: number][] = [['Everest', 8849], ['Mont Blanc', 4806], ['Mount Fuji', 3776], ['Vesuvius', 1281]]
/** So many days need steps and places before they say what someone is like. */
const ENOUGH_DAYS = 30
const MANY_STEPS = 7500
/** Away often means at least one day in so many. */
const AWAY_ONE_IN = 14
/** Which part of the days with a distance needs steps too, before both stand on one card. */
const NEARLY_ALL = 0.9

export const ANIMALS: Record<Animal, string> = { goat: 'Mountain goat', bird: 'Migratory bird', dog: 'Street dog', cat: 'House cat' }

/**
 * A year, a month or everything as cards that can be shown to others. So they leave out where home and work are, single places, notes and
 * moods. The names that someone gave to trips and areas are on them. A card that would have nothing to say is not there.
 */
export function cardsOf(model: Pick<Model, 'areas' | 'areaOfDay' | 'everydayOn' | 'tripOf' | 'spots' | 'saves'>, diary: DiaryDay[], range: Told, story: PeriodStory, today: DayKey): RecapCard[] {
  const { areas, areaOfDay, everydayOn, tripOf, spots, saves } = model
  const { from, end } = story
  const isAll = range === 'all'
  const isRunning = end > today
  const year = end.slice(0, 4)
  const tag = isAll ? 'All time' : isRunning ? `${year} so far` : year
  const known = new Map(diary.map(d => [d.day, d]))
  const { steps, floors, photos } = story
  /** A few meters make no card, and no line. */
  const isFar = (km = 0) => km >= 1
  const km = isFar(story.km?.value) ? story.km : undefined
  const days = daysFrom(from, end)
  // Today counts from the first file that knows something about it.
  const until = isRunning ? addDays(from, story.length - 1) : end

  /** The first and the last year with something that a card counts. */
  const spanOf = (counts: (day: DayKey) => boolean) => {
    if (!isAll) return {}
    const years = [days.find(counts), days.findLast(counts)].map(day => (day ?? end).slice(0, 4))
    return { span: [...new Set(years)].join('–') }
  }
  const has = (what: 'steps' | 'distanceKm' | 'floors') => (day: DayKey) => known.get(day)?.record?.[what] !== undefined
  const yearsWith = (counts: (day: DayKey) => boolean) => new Set(days.filter(counts).map(day => day.slice(0, 4)))

  /** Every year and every month has its own of a few jokes, and keeps it. All time has another one than the year it ends in. */
  const turn = isAll ? Number(year) + 1 : countUp(range)
  const joke = (...lines: string[]) => lines[turn % lines.length]!

  // Whoever visits a home or a job in another city now and then is on a trip there for the app, but that is no escape, and
  // nobody else's business.
  const marked = [...spots.values()].filter(s => s.kind === 'home' || s.kind === 'work').flatMap(s => s.pieces ?? [s])
  const markedAreas = new Set(marked.flatMap(place => chosenHome(areas, place)?.id ?? []))
  const everyday = new Set(days.flatMap(day => [...everydayOn(day)]))
  const own = areas.filter(a => everyday.has(a.id) || markedAreas.has(a.id))
  const isOwn = (day: DayKey, area: string) => everydayOn(day).has(area) || markedAreas.has(area)
  const awayIn = (day: DayKey) => areas.find(a => a.id === areaOfDay.get(day) && !isOwn(day, a.id))
  /**
   * Whether an area can be named without a word about home. A place in the country is called by the next city, and that can be
   * the one at home, written in another way than in the files. So its position counts. A large city can also have two areas.
   */
  const canName = ({ named, name, cityAt }: Area) => (named
    ? !own.some(o => o.name === name || o.city === name)
    : cityAt !== undefined && ![...own, ...marked].some(o => distanceKm(o.lat, o.lon, cityAt.lat, cityAt.lon) <= AREA_KM))

  // Someone who gave it a name, or made a trip out of days at home, wants it to be one.
  const trips = story.trips.filter(({ name, from: first, to }) => {
    const there = daysFrom(first, to)
    return name !== undefined || there.some(awayIn) || !there.some(day => areaOfDay.has(day) && !everydayOn(day).has(areaOfDay.get(day)!))
  })
  const isAway = (day: DayKey) => day <= until && trips.includes(tripOf(day)!)
  const away = days.filter(isAway).length

  const stepsLook = lookBySteps(days.flatMap(day => known.get(day)?.record?.steps ?? []))
  const lookOf = (day: DayKey): DayLook => (day > until ? 'coming' : isAway(day) ? 'away' : stepsLook(known.get(day)?.record?.steps))

  const tripsCard = (): RecapCard[] => {
    const places = [...Map.groupBy(days.filter(day => isAway(day) && awayIn(day)), day => awayIn(day)!)]
      .map(([area, there]): CardPlace => ({ name: canName(area) ? capital(shortName(area)) : undefined, lat: rough(area.lat), lon: rough(area.lon), days: there.length }))
      .sort((a, b) => b.days - a.days)
    if (!places.length) return []
    const gone = counted(away, 'day')
    const taken = days.reduce((sum, day) => sum + (isAway(day) ? known.get(day)?.photos ?? 0 : 0), 0)
    const shots = taken ? `, ${counted(taken, 'photo')}` : ''
    // The files can end while someone is still away, and so can the year. Whoever slept at home again is not on the run any more.
    const isBack = !trips.some(t => t.to >= (end < today ? end : addDays(today, -1)))
    const latest = saves.findLast(s => s.day <= today)
    const isOut = (isRunning || isAll) && !isBack && latest !== undefined && !isOwn(latest.day, latest.area)
    return [{
      kind: 'trips', places, ...spanOf(day => areaOfDay.has(day)),
      tag: !isAll && isMonth(range) ? sayWhole(range) : tag,
      big: `${counted(trips.length, 'escape')}.`,
      small: isOut ? `${gone} on the run${shots}. Not caught yet.` : joke(
        `${gone} away${shots}. The houseplants were not consulted.`,
        `${gone} away${shots}. The suitcase wants a holiday.`,
        ...(isBack ? [`${gone} on the run${shots}. ${trips.length === 1 ? 'Then recaptured.' : 'Recaptured every time.'}`] : []),
      ),
    }]
  }

  if (!isAll && isMonth(range)) {
    const [mostSteps, mostPhotos] = [MOST.steps, MOST.photos].map(what => story.most.find(m => m.what === what))
    const starts = trips.map(t => (t.from < from ? from : t.from))
    const nameOf = ({ name, from, to }: Trip) => name ?? (areaList([...new Set(daysFrom(from, to).flatMap(day => awayIn(day) ?? []))].filter(canName), MOST_NAMED) || 'A trip')
    const on = (day: DayKey) => formatDay(day, { day: 'numeric', month: 'short' })
    const gone = counted(away, 'day')
    return [{
      kind: 'month', tag,
      title: formatDay(from, { month: 'long' }),
      startsOn: weekday(from),
      days: days.map(day => ({
        look: lookOf(day),
        stickers: [starts.includes(day) && 'tent' as const, mostSteps?.day === day && 'shoe' as const, mostPhotos?.day === day && 'camera' as const].filter(s => s !== false),
      })),
      marks: [
        trips.length > 0 && { sticker: 'tent' as const, says: trips.length === 1 ? nameOf(trips[0]!) : `${formatCount(trips.length)} trips` },
        mostSteps && { sticker: 'shoe' as const, says: `${mostSteps.much} on ${on(mostSteps.day)}` },
        mostPhotos && { sticker: 'camera' as const, says: `${mostPhotos.much} on ${on(mostPhotos.day)}` },
      ].filter(m => m !== false && m !== undefined),
      big: km ? `${formatKm(km.value)} on foot.` : steps ? `${counted(steps.value, 'step')}.` : photos ? `${counted(photos, 'photo')}.` : `${gone} away.`,
      small: !(km ?? steps) ? (photos ? 'At least one of them is sharp.' : 'Evidence: none.')
        : away ? joke(`${gone} on the run. The sofa noticed.`, `${gone} away. The fridge enjoyed the silence.`, `${gone} away. The houseplants have questions.`)
          : joke('The shoes are asking for a raise.', 'The sofa feels neglected.', 'Mostly on purpose.', 'The feet would like a word.'),
    }, ...tripsCard()]
  }

  const yearsCard = (): RecapCard => {
    const months = Map.groupBy(days, day => day.slice(0, 7))
    const stepsIn = (month: string) => (months.get(month) ?? []).flatMap(day => known.get(day)?.record?.steps ?? [])
    const averages = new Map([...months.keys()].flatMap(month => { const all = stepsIn(month); return all.length ? [[month, mean(all)] as const] : [] }))
    const lookOf = lookBySteps([...averages.values()])
    const gone = Map.groupBy(days.filter(isAway), day => day.slice(0, 4))
    const [most, next] = [...gone].map(([year, { length }]) => ({ year, length })).sort((a, b) => b.length - a.length)
    // On the first days of a new year, nothing is known about it yet.
    const [first, last] = [from, days.findLast(day => known.has(day)) ?? end].map(day => Number(day.slice(0, 4))) as [number, number]
    return {
      kind: 'years', tag, ...spanOf(day => known.has(day)),
      years: Array.from({ length: last - first + 1 }, (_, i) => `${first + i}`).map(year => ({
        year,
        months: Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`).map((month): DayLook => {
          const all = (months.get(month) ?? []).filter(day => known.has(day))
          return !all.length ? 'coming' : all.some(isAway) ? 'away' : lookOf(averages.get(month))
        }),
      })),
      big: `Since ${first}.`,
      small: `${away ? `${counted(away, 'day')} away. ` : ''}${most && next && most.length > next.length ? `${most.year} got a bit carried away.` : 'The rest is history.'}`,
    }
  }

  // In the first days of a year, or with nothing but the photos of a trip, there is no rest that anything could be said about.
  const hasRest = days.some(day => day <= until && known.has(day) && !isAway(day))
  const cards: RecapCard[] = [isAll ? yearsCard() : {
    kind: 'year', year,
    tag: isRunning ? 'My year so far' : 'My year',
    days: days.map(lookOf),
    big: isRunning ? `${counted(story.length, 'day')} so far.` : `${counted(days.length, 'day')}.`,
    small: away && !hasRest ? `${formatCount(away)} in gold. No refunds, no regrets.` : away ? joke(
      `${formatCount(away)} had a sunset. The rest had a screensaver.`,
      `${formatCount(away)} had a view. The rest had Wi-Fi.`,
      `${formatCount(away)} had fresh air. The rest had open tabs.`,
      `${formatCount(away)} spent elsewhere. The sofa kept count.`,
      `${formatCount(away)} in gold. No refunds, no regrets.`,
      `${formatCount(away)} had postcards. The rest had parcels.`,
      `${formatCount(away)} with a suitcase. The rest with a to-do list.`,
      `${formatCount(away)} in gold: far away from the dishes.`,
      `${formatCount(away)} had souvenirs. The rest had groceries.`,
      `${formatCount(away)} packed a bag. The rest packed lunch.`,
      `${formatCount(away)} had a story. The rest had a meeting.`,
      `${formatCount(away)} got away. The rest did the laundry.`,
      `${formatCount(away)} had a view. The rest had a view of the fridge.`,
      `${formatCount(away)} out of office. The rest out of milk.`,
      `${formatCount(away)} had an excuse. The rest had emails.`,
    ) : isRunning ? 'Some assembly still required.' : 'No refunds, no exchanges.',
  }, ...tripsCard()]

  if (km) {
    const marathons = Math.floor(km.value / MARATHON_KM)
    // The distance can be missing for months that have steps. Next to each other, both have to be about the same days.
    const walked = totalOf(days.flatMap(day => { const d = known.get(day); return d?.record?.distanceKm === undefined ? [] : [d] }), 'steps')
    const patient = 'The finish line is being very patient.'
    cards.push({
      kind: 'walk', tag, ...spanOf(has('distanceKm')), km: counted(Math.round(km.value), 'kilometer'), ...(walked && walked.days >= km.days * NEARLY_ALL ? { steps: counted(walked.value, 'step') } : {}),
      ...(isAll && km.value >= EARTH_KM / 100 ? aroundTheEarth(km, today, patient) : {
        big: marathons ? `${counted(marathons, 'marathon')}.` : 'A marathon in the making.',
        small: marathons ? joke('Just very, very slowly.', 'Medals so far: none.', 'And nobody handed me a banana.') : patient,
      }),
    })
  }

  const meters = (floors?.value ?? 0) * FLOOR_METERS
  const peak = PEAKS.find(([, height]) => meters >= height)
  if (floors && peak) {
    const times = meters / peak[1]
    const climbed = counted(floors.value, 'floor')
    cards.push({
      kind: 'climb', tag, ...spanOf(has('floors')),
      big: `${times < 10 ? formatDecimal(times) : formatCount(times)} × ${peak[0]}.`,
      small: joke(`${climbed}. No oxygen, no applause.`, `${climbed}. The view was mostly stairs.`, `${climbed}. The lift feels left out.`),
    })
  }

  const best = story.most.find(m => m.what === MOST.steps)
  if (best) {
    const place = isAway(best.day) ? awayIn(best.day) : undefined
    const { photos: taken = 0, record } = known.get(best.day) ?? {}
    const shots = taken ? counted(taken, 'photo') : ''
    // Without a file of photos for that year, nobody knows whether there were none.
    const hasPhotos = yearsWith(day => (known.get(day)?.photos ?? 0) > 0).has(best.day.slice(0, 4))
    const far = isFar(record?.distanceKm) ? formatKm(record!.distanceKm!) : ''
    cards.push({
      kind: 'best', ...spanOf(has('steps')),
      tag: isAll ? 'Day of all days' : isRunning ? 'Best day so far' : `Day of the year ${year}`,
      month: formatDay(best.day, { month: 'long', ...(isAll ? { year: 'numeric' } : {}) }),
      date: formatDay(best.day, { day: 'numeric' }),
      where: formatDay(best.day, { weekday: 'long' }) + (!place || !canName(place) ? '' : place.named ? ` in ${place.name}` : `, ${shortName(place)}`),
      big: `${best.much}.`,
      small: shots ? joke(`${far ? `${far} and` : 'And'} ${shots}, in case nobody believes it.`, `${far && `${far}, `}${shots}. My legs remember it without them.`)
        : joke(...(hasPhotos ? [`${far ? `${far}, no` : 'No'} photos. You’ll just have to believe me.`] : []), `${far && `${far}. `}My legs still talk about it.`),
    })
  }

  // Over all time, trips from years without steps don't count, because both stand on one card.
  const withSteps = yearsWith(has('steps'))
  const countedDays = days.filter(day => day <= until && withSteps.has(day.slice(0, 4)))
  const placed = countedDays.filter(day => areaOfDay.has(day)).length
  if (steps && steps.days >= ENOUGH_DAYS && placed >= ENOUGH_DAYS) {
    const perDay = steps.value / steps.days
    const left = countedDays.filter(isAway).length
    const isOften = left * AWAY_ONE_IN >= placed
    const animal: Animal = perDay >= MANY_STEPS ? (isOften ? 'goat' : 'dog') : isOften ? 'bird' : 'cat'
    const walks = `${formatCount(Math.round(perDay / 100) * 100)} steps a day`
    const gone = `${counted(left, 'day')} away`
    cards.push({
      kind: 'animal', animal, ...spanOf(has('steps')),
      tag: isAll ? 'All in all, I am a' : `In ${year}, I ${isRunning ? 'am' : 'was'} a`,
      others: isAll ? 'Not me:' : 'Not this year:',
      big: `${ANIMALS[animal]}.`,
      small: {
        goat: `${walks}, ${gone}. Baa.`,
        bird: `${gone}, ${walks}. Why walk if you can fly?`,
        dog: `${walks}, then home for dinner.`,
        cat: `${walks}. ${joke(
          'Do not disturb: on.',
          'Low battery, high standards.',
          'Energy saving mode: on.',
          'Each one carefully considered.',
          'Nine lives, no rush.',
          'Standby is a mode too.',
          'The sofa approves.',
          'Walkies are for dogs.',
          'The sunny spot won’t warm itself.',
          'Some of them to the fridge.',
          'The rest was a nap.',
        )}`,
      }[animal],
    })
  }
  return cards
}

/** How a day or a month without a trip looks next to all others like it, by its steps. */
function lookBySteps(all: number[]): (steps?: number) => DayLook {
  const [low, high] = all.length ? [quantile(all, 1 / 3), quantile(all, 2 / 3)] : [0, 0]
  return steps => (steps === undefined ? 'unknown' : steps < low ? 'few' : steps < high ? 'some' : 'many')
}

/** How far someone has come on the way around the Earth, and when they get there if they go on like that. */
function aroundTheEarth({ value, days }: Total, today: DayKey, patient: string): Pick<Words, 'big' | 'small'> {
  const rounds = value / EARTH_KM
  if (rounds >= 1) return { big: `${formatDecimal(rounds)} × around the Earth.`, small: 'The oceans were the easy part.' }
  const left = (EARTH_KM - value) / (value / days)
  return {
    // Rounded down, because all of the way would be a lie shortly before its end.
    big: `${rounds < 0.1 ? formatDecimal(Math.floor(rounds * 1000) / 10) : formatCount(Math.floor(rounds * 100))}% around the Earth.`,
    small: left < PATIENCE * 365 ? `At this pace, I’ll be back in ${addDays(today, Math.ceil(left)).slice(0, 4)}.` : patient,
  }
}

/** Counts years, or months over all years, so the ones next to each other differ. */
const countUp = (range: string) => {
  const [year, month] = range.split('-').map(Number)
  return month === undefined ? year! : year! * 12 + month
}

/** The same in words, for whoever can't see it. */
export function sayCard(card: RecapCard): string {
  const picture = {
    year: () => '',
    years: () => '',
    trips: (c: RecapCard & { kind: 'trips' }) => `Map with ${c.places.flatMap(p => p.name ?? []).join(', ') || 'the places of trips'}.`,
    walk: (c: RecapCard & { kind: 'walk' }) => `${c.km} on foot.${c.steps ? ` ${c.steps}.` : ''}`,
    climb: () => '',
    best: (c: RecapCard & { kind: 'best' }) => `${c.where}, ${c.date} ${c.month}.`,
    animal: () => '',
    month: (c: RecapCard & { kind: 'month' }) => [`${c.title}.`, ...c.marks.map(m => `${m.says}.`)].join(' '),
  }[card.kind] as (c: RecapCard) => string
  const span = card.span && `${card.span}.`
  // The animal is the end of the sentence that begins above it.
  return (card.kind === 'animal' ? [card.tag, card.big, span, card.small] : [`${card.tag}.`, span, picture(card), card.big, card.small]).filter(Boolean).join(' ')
}
