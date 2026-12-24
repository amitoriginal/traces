import { addDays, isWeekend } from '../data/dates'
import { inSentence, type Area } from './areas'
import { mainCities, SECOND_CITY, weekendCity } from './cities'
import { compare, mean, median, weekendSplit, within, type Comparison, type DayValue } from './daily'

export interface Insight {
  id: string
  title: string
  detail: string
  verdict: Comparison['verdict']
}

const count = (value: number) => Math.round(value).toLocaleString()
const tens = (value: number) => Math.abs(Math.round(value / 10) * 10)

interface Wording {
  more: string
  fewer: string
  unclear: string
  /** What is compared, while there are too few days for an answer. */
  topic: string
  basedOn: string
  note?: string
  /** Days the person marked as holiday, leave or sick, which this comparison left out. */
  leftOut?: number
}

function describe(id: string, c: Comparison | undefined, text: Wording): Insight | undefined {
  if (!c) return undefined
  const { verdict } = c
  const out = text.leftOut ? ` ${text.leftOut === 1 ? 'One marked day is' : `${text.leftOut} marked days are`} left out.` : ''
  if (verdict === 'too few days') {
    return { id, verdict, title: text.topic, detail: `Not enough days yet: ${text.basedOn}. This needs at least 10 of each.${out}` }
  }
  if (verdict === 'unclear') {
    return { id, verdict, title: text.unclear, detail: `Any difference is too small to tell apart from normal ups and downs. Based on ${text.basedOn}.${out}` }
  }
  const [small, large] = [tens(c.low), tens(c.high)].sort((a, b) => a - b)
  return {
    id, verdict,
    title: c.difference > 0 ? text.more : text.fewer,
    detail: `Likely between ${count(small)} and ${count(large)}. Based on ${text.basedOn}.${text.note ? ` ${text.note}` : ''}${out}`,
  }
}

interface InsightInput {
  steps: DayValue[]
  screen: DayValue[]
  lastDay: string
  areas: Area[]
  home?: Area
  areaOfDay: Map<string, string>
  /** Days marked as holiday, leave or sick. They are no usual days, so comparisons leave them out. */
  marked: Set<string>
}

function thisWeek({ steps, lastDay }: InsightInput): Insight | undefined {
  const weekAverage = (weeksAgo: number) => {
    const to = addDays(lastDay, -7 * weeksAgo)
    const days = within(steps, { from: addDays(to, -6), to, days: 7 })
    return days.length >= 5 ? mean(days.map(d => d.value)) : undefined
  }
  const now = weekAverage(0)
  const earlier = Array.from({ length: 8 }, (_, i) => weekAverage(i + 1)).filter(v => v !== undefined)
  if (now === undefined || earlier.length < 4) return undefined
  const usual = median(earlier)
  const percent = Math.round((now / usual - 1) * 100)
  const [least, most] = [Math.min(...earlier), Math.max(...earlier)]
  const unusual = now > most ? 'most active' : now < least ? 'least active' : undefined
  return {
    id: 'week',
    verdict: unusual ? 'clear' : 'unclear',
    title: unusual ? `Your ${unusual} week of the last ${earlier.length + 1}` : 'A week like many others',
    // Next to "like many others", a percentage would sound like the opposite.
    detail: unusual
      ? `${count(now)} steps a day in the last 7 days, ${percent ? `${Math.abs(percent)}%` : 'less than 1%'} ${now > usual ? 'above' : 'below'} your usual ${count(usual)}.`
      : `${count(now)} steps a day in the last 7 days. The ${earlier.length} weeks before had between ${count(least)} and ${count(most)}.`,
  }
}

/** A short, fixed list of questions. Checking everything against everything would mostly find coincidences. */
export function findInsights(input: InsightInput): Insight[] {
  const { steps, screen, lastDay, areas, home, areaOfDay, marked } = input
  const everyDay = within(steps, { from: addDays(lastDay, -364), to: lastDay, days: 365 })
  const usual = (rows: DayValue[]) => rows.filter(d => !marked.has(d.date))
  const markedIn = (rows: DayValue[]) => rows.length - usual(rows).length
  const year = usual(everyDay)
  const found = [thisWeek(input)]

  const daysIn = (area: Area, rows = year) => rows.filter(d => areaOfDay.get(d.date) === area.id)
  const lately = new Map([...areaOfDay].filter(([day]) => day >= addDays(lastDay, -364) && day <= lastDay))
  const second = home && mainCities(areas, lately, home, lastDay).city
  const isSplit = home && second && Math.min(daysIn(home).length, daysIn(second).length) >= year.length * SECOND_CITY
  // Someone who spends every weekend in the same city cannot tell the weekend from the city.
  const atWeekend = isSplit ? [home, second].find(a => a.id === weekendCity(lately, home.id, second.id)) : undefined

  const { weekend, weekdays } = weekendSplit(year)
  const w = compare(weekend, weekdays)
  const atWeekends = count(tens(w?.difference ?? 0))
  found.push(describe('weekend', w, {
    more: `${atWeekends} more steps a day at weekends`,
    fewer: `${atWeekends} fewer steps a day at weekends`,
    unclear: 'Weekends and weekdays look alike',
    topic: 'Weekends against weekdays',
    basedOn: `${weekend.length} weekend days and ${weekdays.length} weekdays`,
    note: atWeekend && `You spend most weekends in ${inSentence(atWeekend)}, so the city can be the reason too.`,
    leftOut: markedIn(everyDay),
  }))

  if (isSplit) {
    const [a, b] = atWeekend === second ? [second, home] : [home, second]
    // Only weekdays tell the two cities apart when the weekends always belong to one of them.
    const rows = atWeekend ? weekdays : year
    const [inA, inB] = [daysIn(a, rows), daysIn(b, rows)]
    const allRows = atWeekend ? weekendSplit(everyDay).weekdays : everyDay
    const c = compare(inA, inB)
    const between = count(tens(c?.difference ?? 0))
    const kind = atWeekend ? 'weekdays' : 'days'
    found.push(describe('cities', c, {
      more: `${between} more steps on ${kind} in ${inSentence(a)} than in ${inSentence(b)}`,
      fewer: `${between} fewer steps on ${kind} in ${inSentence(a)} than in ${inSentence(b)}`,
      unclear: `${atWeekend ? 'Weekdays' : 'Days'} in ${inSentence(a)} and ${inSentence(b)} look alike`,
      topic: `${atWeekend ? 'Weekdays' : 'Days'} in ${inSentence(a)} against ${inSentence(b)}`,
      basedOn: `${inA.length} ${kind} in ${inSentence(a)} and ${inB.length} in ${inSentence(b)}`,
      leftOut: markedIn(daysIn(a, allRows)) + markedIn(daysIn(b, allRows)),
    }))
  } else if (home) {
    const atHome = daysIn(home)
    const away = year.filter(d => areaOfDay.has(d.date) && areaOfDay.get(d.date) !== home.id)
    const c = compare(away, atHome)
    const whenAway = count(tens(c?.difference ?? 0))
    found.push(describe('away', c, {
      more: `${whenAway} more steps a day away from ${inSentence(home)}`,
      fewer: `${whenAway} fewer steps a day away from ${inSentence(home)}`,
      unclear: `Days away and days in ${inSentence(home)} look alike`,
      topic: `Days away from ${inSentence(home)}`,
      basedOn: `${away.length} days away and ${atHome.length} in ${inSentence(home)}`,
      leftOut: markedIn(everyDay.filter(d => areaOfDay.has(d.date))),
    }))
  }

  // Only weekdays, because weekends change both screen time and steps by themselves.
  const screenOn = new Map(screen.map(d => [d.date, d.value]))
  const both = year.filter(d => !isWeekend(d.date) && screenOn.has(d.date))
  const bothAll = everyDay.filter(d => !isWeekend(d.date) && screenOn.has(d.date))
  if (both.length) {
    const middle = median(both.map(d => screenOn.get(d.date)!))
    const c = compare(both.filter(d => screenOn.get(d.date)! > middle), both.filter(d => screenOn.get(d.date)! <= middle))
    const onScreen = count(tens(c?.difference ?? 0))
    found.push(describe('screen', c, {
      more: `${onScreen} more steps on weekdays with more screen time`,
      fewer: `${onScreen} fewer steps on weekdays with more screen time`,
      unclear: 'Screen time and steps show no clear link',
      topic: 'Steps on weekdays with more screen time',
      basedOn: `${both.length} weekdays`,
      note: 'This is a pattern, not proof of a cause.',
      leftOut: markedIn(bothAll),
    }))
  }
  return found.filter(i => i !== undefined)
}
