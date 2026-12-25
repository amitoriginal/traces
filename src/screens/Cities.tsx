import { useMemo } from 'react'
import { WeekDays, WeekLines } from '../charts/WeekStrips'
import { addDays, DAY_MINUTES, formatClock, formatDay, isWeekend } from '../data/dates'
import { chooseHome } from '../data/db'
import { KIND_TIME, KINDS } from '../data/entries'
import type { DayKey } from '../data/types'
import type { Model } from '../model'
import { areaList, inSentence, type Area } from '../stats/areas'
import { journeysBetween, minutesByKind, minutesPer, partsOf, partsWithin, photosOn, savesOf, startOf, stretchesOf, typicalDay, usualJourney, weekendCity, weeksOf, wholeDays, type Journey, type Part, type TypicalPart, type Whereabouts } from '../stats/cities'
import { mean, type DayValue } from '../stats/daily'
import { counted, formatCount, formatDuration, formatSpan, listed } from '../ui/format'
import { useKept } from '../ui/kept'
import { Arrow, Card, Chevron, Empty, Hours, Select } from '../ui/parts'

/** A year of lines still fits on a phone. */
const MOST_WEEKS = 53
const MOST_JOURNEYS = 5
/** The same limit as for the findings in Trends. */
const FEW_DAYS = 10
/** Places after the third would only make a typical day harder to read. */
const MOST_SPOTS = 3

interface City { area: Area; color: string; days: DayKey[] }

const daysIn = (cities: City[]) => listed(cities.map(({ area, days }) => `${days.length} in ${inSentence(area)}${days.length < FEW_DAYS ? ' (too few to rely on)' : ''}`))

/** An average, and how many days it comes from. Not every day has every measure. */
interface Average { value: number; days: number }

interface Measure { title: string; cities: City[]; value: (days: DayKey[]) => Average | undefined; show: (value: number) => string }

/** Whether a measure is known in two cities at least. With one there is nothing to compare. */
const canCompare = ({ cities, value }: Pick<Measure, 'cities' | 'value'>) => cities.filter(c => value(c.days)).length > 1

/** One measure in each city that has it, as bars of the same scale. */
function Versus({ title, cities, value, show }: Measure) {
  if (!canCompare({ cities, value })) return null
  const rows = cities.flatMap(c => {
    const found = value(c.days)
    return found ? [{ ...c, value: found.value, few: found.days < FEW_DAYS && found.days < c.days.length ? found.days : undefined }] : []
  })
  const max = Math.max(...rows.map(r => r.value))
  return (
    <div className="versus">
      <h3>{title}</h3>
      <ul className="bars">
        {rows.map(r => (
          <li key={r.area.id}>
            <div className="row"><span>{r.area.name}{r.few && <small className="small"> from only {counted(r.few, 'day')}</small>}</span><b>{show(r.value)}</b></div>
            <div className="track" aria-hidden="true"><i style={{ width: `${max ? (r.value / max) * 100 : 0}%`, background: r.color }} /></div>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** When a place is usual, in words. The night belongs together, although it stands at both ends of the day. */
function usualTimes(parts: TypicalPart[]) {
  const [first, last] = [parts[0]!, parts.at(-1)!]
  if (first.from === 0 && first.to === DAY_MINUTES) return 'all day'
  const overnight = first.from === 0 && last.to === DAY_MINUTES
  const times = (overnight ? parts.slice(1, -1) : parts).map(p => (p.from === 0 ? `until ${formatClock(p.to)}` : p.to === DAY_MINUTES ? `from ${formatClock(p.from)}` : `${formatClock(p.from)} to ${formatClock(p.to)}`))
  return [overnight && `until ${formatClock(first.to)} and from ${formatClock(last.from)}`, ...times].filter(Boolean).join(', ')
}

/** A day as colored places, with the same in words below. */
function TypicalDay({ city, parts, nameOf }: { city: City; parts: TypicalPart[]; nameOf: (spot: string) => string }) {
  if (!parts.some(p => p.spot)) return null
  const usual = [...Map.groupBy(parts.filter(p => p.spot), p => p.spot!)]
  const length = (of: TypicalPart[]) => of.reduce((sum, p) => sum + p.to - p.from, 0)
  usual.sort((a, b) => length(b[1]) - length(a[1]))
  const shade = (spot: string) => `spot-${Math.min(usual.findIndex(([id]) => id === spot), MOST_SPOTS)}`
  return (
    <div className="typical" style={{ ['--color' as string]: city.color }}>
      <h3>{city.area.name}</h3>
      <div className="strip" aria-hidden="true">
        {parts.filter(p => p.spot).map(p => <i key={p.from} className={shade(p.spot!)} style={{ left: `${(p.from / DAY_MINUTES) * 100}%`, width: `calc(${((p.to - p.from) / DAY_MINUTES) * 100}% - 1px)` }} />)}
      </div>
      <Hours />
      <ul className="spots">
        {usual.map(([spot, of]) => <li key={spot}><i className={shade(spot)} /><b>{nameOf(spot)}:</b> {usualTimes(of)}</li>)}
      </ul>
    </div>
  )
}

function Direction({ to, journeys }: { to: Area; journeys: Journey[] }) {
  const usual = usualJourney(journeys)
  if (usual?.weekday === undefined) return null
  return (
    <li className="split">
      <span>To {inSentence(to)}</span>
      <b>{usual.share >= 0.5 ? 'usually' : 'most often'} {formatDay(addDays('2024-01-01', usual.weekday), { weekday: 'long' })}, {formatClock(Math.round(usual.left / 5) * 5)}</b>
    </li>
  )
}

/** A life between two cities: every week in colors, both cities side by side, and the way between them. */
export function Cities({ model, onDay }: { model: Model; onDay: (day: DayKey) => void }) {
  const [picked, setPicked] = useKept<DayKey | undefined>('week', undefined)
  const { data, period: p, areas, areaOfDay, areaOfSave, spots, spotOf, home, city, third, homeChosen, lastPlaceDay, steps, screen, daysWithData, marked, trips } = model
  const saves = useMemo(() => savesOf(data.points, areaOfSave, spotOf), [data, areaOfSave, spotOf])
  const journeys = useMemo(() => (home && city ? journeysBetween(saves, home.id, city.id) : []), [saves, home, city])
  const ids = useMemo(() => ({ home: home?.id ?? '', city: city?.id, third: third?.id }), [home, city, third])
  const parts = useMemo(() => partsOf(stretchesOf(saves, 'area'), journeys, ids), [saves, journeys, ids])
  const allWeeks = useMemo(() => weeksOf({ ...p, to: lastPlaceDay }, saves), [p, lastPlaceDay, saves])
  const weeks = useMemo(() => allWeeks.slice(0, MOST_WEEKS), [allWeeks])
  const typical = useMemo(() => new Map([home, city, third].filter(a => a !== undefined).map(a => [a.id, typicalDay(saves, a.id, p.from, lastPlaceDay)])), [home, city, third, saves, p, lastPlaceDay])
  const dayKeys = useMemo(() => new Set(daysWithData), [daysWithData])
  // Time at a kind of place, such as work, counts between two saves at a place of that kind.
  const atSpots = useMemo(() => stretchesOf(saves, 'spot'), [saves])
  const kinds = useMemo(() => KINDS.filter(k => [...spots.values()].some(s => s.kind === k)), [spots])

  if (!home || !weeks.length) {
    return (
      <Card title="Your weeks">
        <Empty what="places" />
      </Card>
    )
  }

  // Opens on the newest week that is over, because the current one is mostly empty.
  const week = picked && weeks.includes(picked) ? picked : weeks.find(w => addDays(w, 6) <= lastPlaceDay) ?? weeks[0]!
  const at = weeks.indexOf(week)
  const inWeek = (monday: DayKey) => partsWithin(parts, startOf(monday), startOf(addDays(monday, 7)))
  const placeName = (id?: string) => areas.find(a => a.id === id)?.name ?? ''
  const nameOfPart = (part: Part) => (part.where === 'way' ? 'On the way' : placeName(part.place))
  const names: Record<Whereabouts, string | undefined> = { home: home.name, city: city?.name, third: third?.name, way: 'On the way', elsewhere: 'Elsewhere' }
  // A key only for what these weeks contain. The two main cities are always there, because everything else is about them.
  const inView = new Set(partsWithin(parts, startOf(weeks.at(-1)!), startOf(addDays(weeks[0]!, 7))).map(part => part.where))
  const shown = (['home', 'city', 'third', 'way', 'elsewhere'] as const).filter(w => names[w] && (w === 'home' || w === 'city' || inView.has(w)))
  const known = minutesPer(inWeek(week))
  // Places without a color of their own are at least named in the week they belong to.
  const elsewhere = areaList(inWeek(week).filter(part => part.where === 'elsewhere').flatMap(part => areas.find(a => a.id === part.place) ?? []))

  // Marked days, such as a sick day, would blur what a city is usually like, so they are left out too.
  const cityOf = (area: Area, color: string): City => ({ area, color, days: wholeDays(areaOfDay, saves, journeys, ids, area.id, p.from, model.lastDay).filter(day => !marked.has(day)) })
  const both = [cityOf(home, 'var(--home)'), ...(city ? [cityOf(city, 'var(--city)')] : [])]
  // An average of a few days would say more about one trip than about a city, so the third one waits for enough of them.
  const visited = third && cityOf(third, 'var(--third)')
  const cities = visited && visited.days.length >= FEW_DAYS ? [...both, visited] : both
  const average = (rows: DayValue[]) => (days: DayKey[]): Average | undefined => {
    const wanted = new Set(days)
    const values = rows.filter(r => wanted.has(r.date)).map(r => r.value)
    return values.length ? { value: mean(values), days: values.length } : undefined
  }
  const photosAWeek = (days: DayKey[]): Average | undefined => {
    const counts = photosOn(days, data.points)
    return counts.length ? { value: mean(counts.map(c => c.value)) * 7, days: counts.length } : undefined
  }

  // Weekends in one city and weekdays in the other cannot be told apart, so weekdays in both are shown on their own.
  const inPeriod = new Map([...areaOfDay].filter(([day]) => day >= p.from && day <= model.lastDay))
  const atWeekend = city && [home, city].find(a => a.id === weekendCity(inPeriod, home.id, city.id))
  const onWeekdays = both.map(c => ({ ...c, days: c.days.filter(day => !isWeekend(day)) }))
  const weekdaysThere = onWeekdays.find(c => c.area === atWeekend)?.days.length ?? 0

  // A camera with a wrong clock can put journeys in the future.
  const recent = journeys.filter(j => j.left.day >= p.from && j.arrived.day <= lastPlaceDay).reverse()
  const usual = usualJourney(recent)
  const unnamed = [...new Set(cities.flatMap(c => typical.get(c.area.id)!.flatMap(part => part.spot ?? [])))].filter(id => !spots.get(id)!.named)
  const nameOf = (id: string) => (unnamed.includes(id) ? `Place ${unnamed.indexOf(id) + 1}` : spots.get(id)!.name)
  const onWeekdaysToo: Measure = { title: 'Steps on weekdays', cities: onWeekdays, value: average(steps), show: formatCount }
  const measures: Measure[] = [
    { title: 'Steps a day', cities, value: average(steps), show: formatCount },
    { title: 'Screen time a day', cities, value: average(screen), show: formatDuration },
    { title: 'Photos a week', cities, value: photosAWeek, show: formatCount },
  ].filter(canCompare)
  const hasTypicalDay = cities.some(c => typical.get(c.area.id)!.some(part => part.spot))
  // What stays away until there is something to show, and what it takes.
  const missing = [
    !city && 'With saves in a second city, both are compared here.',
    city && !measures.length && 'Both cities side by side need whole days in each of them, with places saved throughout the day, and with steps, screen time or photos.',
    !hasTypicalDay && 'A typical day needs a few days with saves at the same hours.',
    city && !recent.length && 'Journeys need a save in both cities, less than 18 hours apart, with no long stop on the way.',
  ].filter(text => typeof text === 'string')
  const shortDay = (day: DayKey) => formatDay(day, { day: 'numeric', month: 'short' })
  const range = (monday: DayKey) => `${shortDay(monday)} to ${shortDay(addDays(monday, 6))}`
  const totals = (monday: DayKey) => minutesPer(inWeek(monday))
  /** Without a single save in a week, nothing is known about it, and that is not zero. */
  const say = (monday: DayKey, minutes: number) => (inWeek(monday).length ? formatSpan(minutes) : '–')
  const byKind = (monday: DayKey) => minutesByKind(atSpots, spot => spots.get(spot)?.kind, startOf(monday), startOf(addDays(monday, 7)))
  const kindsThisWeek = byKind(week)
  const tripSpan = (from: DayKey, to: DayKey) => (from === to ? `on ${shortDay(from)}` : `from ${shortDay(from)} to ${shortDay(to)}`)
  const namedTrips = trips.filter(t => t.name && t.from <= addDays(week, 6) && t.to >= week)
  const markedHere = [...marked.keys()].some(day => day >= p.from && day <= model.lastDay)

  return (
    <>
      {city && !homeChosen && !data.isSample && (
        <Card title="Which city is home?" note="Until you choose, it is the one with the most days.">
          <div className="choices">{[home, city, ...(third ? [third] : [])].map(a => <button key={a.id} className="button" onClick={() => chooseHome(a)}>{a.name}</button>)}</div>
        </Card>
      )}

      <Card
        title="Your weeks"
        table={{
          head: ['Week of', ...shown.map(w => names[w]!), ...kinds.map(k => KIND_TIME[k])],
          rows: weeks.map(w => [shortDay(w), ...shown.map(place => say(w, totals(w)[place])), ...kinds.map(k => say(w, byKind(w).get(k) ?? 0))]),
        }}
        note={`The time between two saves in the same city counts for that city, and the same goes for kinds of places. Where saves are missing, it stays empty.${allWeeks.length > MOST_WEEKS ? ` These are the newest ${MOST_WEEKS} weeks.` : ''}${kinds.length || data.isSample ? '' : ' Give a place a kind, such as work, when you name it, and its hours show up here.'}`}
      >
        <WeekLines weeks={weeks} parts={parts} chosen={week} onChoose={setPicked} />
        <div className="calendar-head week-head">
          <Arrow className="button" to="left" label="Earlier week" isEnd={!weeks[at + 1]} onClick={() => setPicked(weeks[at + 1])} />
          <h3 aria-live="polite">{range(week)}</h3>
          <Arrow className="button" to="right" label="Later week" isEnd={!weeks[at - 1]} onClick={() => setPicked(weeks[at - 1])} />
        </div>
        <WeekDays week={week} parts={parts} nameOf={nameOfPart} onOpen={onDay} hasDay={day => dayKeys.has(day)} />
        <dl className="week-key">
          {shown.map(w => <div key={w}><dt><i className={w} />{(w === 'elsewhere' && elsewhere) || names[w]}</dt><dd>{say(week, known[w])}</dd></div>)}
        </dl>
        {kinds.length > 0 && (
          <dl className="week-key kinds" aria-label="By kind of place">
            {kinds.map(k => <div key={k}><dt>{KIND_TIME[k]}</dt><dd>{say(week, kindsThisWeek.get(k) ?? 0)}</dd></div>)}
          </dl>
        )}
        {namedTrips.map(t => <p key={t.from} className="small trip-line">Trip {tripSpan(t.from, t.to)}: <b>{t.name}</b></p>)}
      </Card>

      {city && measures.length > 0 && (
        <Card title="Side by side">
          <p className="small">
            Averages of whole days: {daysIn(cities)}. Days with a journey belong to both cities and are left out{markedHere && ', and so are the days you marked'}.
            {cities === both && !!visited?.days.length && ` With only ${counted(visited.days.length, 'whole day')} in this period, ${inSentence(visited.area)} is not compared.`}
          </p>
          {measures.map(m => <Versus key={m.title} {...m} />)}
          {atWeekend && (!weekdaysThere || canCompare(onWeekdaysToo)) && (
            <div className="aside">
              <h3>Is it the city or the weekend?</h3>
              {weekdaysThere ? (
                <>
                  <p className="small">You spend most weekends in {inSentence(atWeekend)}. These are only the weekdays: {daysIn(onWeekdays)}.</p>
                  <Versus {...onWeekdaysToo} />
                </>
              ) : <p className="small">You spend most weekends in {inSentence(atWeekend)}, and there was no whole weekday there in this period. So the city and the weekend cannot be told apart.</p>}
            </div>
          )}
        </Card>
      )}

      {hasTypicalDay && (
        <Card title="A typical day" note={`Where you are on at least half of the days. At other times it changes from day to day.${unnamed.length ? ' Name your places in the Day or Map tab to see their names here.' : ''}`}>
          {cities.map(c => <TypicalDay key={c.area.id} city={c} parts={typical.get(c.area.id)!} nameOf={nameOf} />)}
        </Card>
      )}

      {city && recent.length > 0 && (
        <Card title={`Between ${inSentence(home)} and ${inSentence(city)}`} note="Counted from the last save in one city to the first in the other, so the real journey can be shorter. With a save when you leave and when you arrive, it is exact.">
          <dl className="facts">
            {usual && <div><dd>{formatSpan(usual.minutes)}</dd><dt>usual journey</dt></div>}
            <div><dd>{formatSpan(recent.reduce((sum, j) => sum + j.minutes, 0))}</dd><dt>on the way, in {recent.length} {recent.length === 1 ? 'journey' : 'journeys'}</dt></div>
          </dl>
          {usual && <ul className="list directions">{[home, city].map(to => <Direction key={to.id} to={to} journeys={recent.filter(j => j.to === to.id)} />)}</ul>}
          <h3 className="list-title">Recent journeys</h3>
          <ul className="list">
            {recent.slice(0, MOST_JOURNEYS).map(j => (
              <li key={j.left.at}>
                <button className="plain-row split" onClick={() => onDay(j.left.day)}>
                  <span>
                    {formatDay(j.left.day, { weekday: 'short', day: 'numeric', month: 'short' })}, to {inSentence(j.to === home.id ? home : city)}
                    <small className="small">{formatClock(j.left.at % DAY_MINUTES)} to {formatClock(j.arrived.at % DAY_MINUTES)}</small>
                  </span>
                  <b>{formatSpan(j.minutes)}</b>
                  <Chevron to="right" />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {missing.length > 0 && (
        <Card title="With more saves">
          <ul className="list">{missing.map(text => <li key={text} className="small">{text}</li>)}</ul>
        </Card>
      )}

      {homeChosen && !data.isSample && (
        <Card title="Home city" note="Decides what counts as a trip, how far from home you were, and what the Overview compares.">
          <div className="split">
            <span>Home</span>
            <Select label="Home city" value={home.id} options={areas.slice(0, 12).map(a => [a.id, a.name])} onChange={id => chooseHome(areas.find(a => a.id === id)!)} />
          </div>
        </Card>
      )}
    </>
  )
}
