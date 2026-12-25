import { useMemo } from 'react'
import { bucketTable, DailyBars } from '../charts/DailyBars'
import { formatDay } from '../data/dates'
import type { DayKey } from '../data/types'
import type { Model } from '../model'
import { daysPerArea, inLine } from '../stats/areas'
import { buckets, bucketSize, changeOf, mean, within, yearBefore, yearOfWeeksBefore } from '../stats/daily'
import type { Insight } from '../stats/insights'
import { formatCount, formatDecimal, formatDuration, formatKm, formatThousands, knownFor } from '../ui/format'
import { Card, Delta, Empty, Share, Tile } from '../ui/parts'

const MARKS: Record<Insight['verdict'], { path: string; name: string }> = {
  clear: { path: 'M5 10.500l3.500 3.500L15 7', name: 'Stands out' },
  unclear: { path: 'M5 8h10M5 12h10', name: 'Nothing clear' },
  'too few days': { path: 'M5 10h.01M10 10h.01M15 10h.01', name: 'Not enough days yet' },
}

function Finding({ insight }: { insight: Insight }) {
  const mark = MARKS[insight.verdict]
  return (
    <li className="finding">
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={mark.name}>
        <path d={mark.path} />
      </svg>
      <div>
        <h3>{insight.title}</h3>
        <p>{insight.detail}</p>
      </div>
    </li>
  )
}

/** The same weeks a year earlier, for everything that is known in both years. Nothing at all before there is such a year. */
function YearBefore({ model: { period: p, steps, floors, photos, screen } }: { model: Model }) {
  const year = yearOfWeeksBefore(p)
  const rows = [
    { name: 'Steps a day', series: steps, format: formatCount, moreIsGood: true },
    { name: 'Floors a day', series: floors, format: formatDecimal, moreIsGood: true },
    { name: 'Screen time a day', series: screen, format: formatDuration },
    { name: 'Photos', series: photos, format: formatCount, isTotal: true },
  ].flatMap(({ series, isTotal, ...row }) => {
    const apart = yearBefore(series, p)
    if (!apart) return []
    const [now, then] = [apart.now, apart.then].map(value => row.format(isTotal ? value * apart.days : value))
    return [{ ...row, now, then, share: apart.now / apart.then - 1 }]
  })
  if (!rows.length) return null
  return (
    <Card title={year ? `Compared with ${year}` : 'Compared with a year earlier'} note="The same weeks in both years, with only the days that are known in both.">
      <ul className="list">
        {rows.map(row => (
          <li key={row.name} className="versus-year">
            <span><b>{row.name}</b><small className="small">{row.now} now, {row.then} {year ? `in ${year}` : 'then'}</small></span>
            <Share share={row.share} moreIsGood={row.moreIsGood} />
          </li>
        ))}
      </ul>
    </Card>
  )
}

export function Overview({ model, onDay }: { model: Model; onDay: (day: DayKey) => void }) {
  const { data, period: p, range, steps, distance, floors, screen, areas, areaOfDay, areaOfSave, lastPlaceDay, unfinished } = model
  const insights = model.insights()
  const size = bucketSize(p.days)
  const bars = useMemo(() => buckets(steps, p), [steps, p])
  const average = (rows: typeof steps) => {
    const inPeriod = within(rows, p).map(d => d.value)
    return inPeriod.length ? mean(inPeriod) : undefined
  }
  const stepAverage = average(steps)
  const distanceAverage = average(distance)
  const floorAverage = average(floors)
  const screenAverage = average(screen)
  const known = (rows: typeof steps) => knownFor(within(rows, p).length, p.days)

  const daysByArea = daysPerArea(areaOfDay, p.from, lastPlaceDay)
  // Also those where only a part of a day was spent, as on the Map.
  const visited = new Set(data.points.filter(point => point.day >= p.from && point.day <= lastPlaceDay).map(point => areaOfSave.get(point.key)))
  const main = areas.find(a => a.id === [...daysByArea].sort((a, b) => b[1] - a[1])[0]?.[0])

  return (
    <>
      <Card
        title="Steps a day"
        table={bucketTable(bars, size, 'Steps', formatCount)}
        note={unfinished?.steps !== undefined && `${unfinished.isToday ? 'Today' : formatDay(unfinished.date)} until the last save: ${formatCount(unfinished.steps)} steps. Not counted in the average.`}
      >
        {stepAverage === undefined ? <Empty what="steps" /> : (
          <>
            <p className="big">{formatCount(stepAverage)}</p>
            {known(steps) && <p className="small">{known(steps)}</p>}
            {range !== 'all' && <Delta change={changeOf(steps, p)} days={p.days} moreIsGood />}
            <DailyBars buckets={bars} size={size} kind="steps" format={formatCount} axisFormat={formatThousands} axisStep={1000} unit="steps" label={`Steps, average ${formatCount(stepAverage)} a day`} onOpen={onDay} />
          </>
        )}
      </Card>

      <div className="tiles">
        <Tile label="Distance a day" value={distanceAverage === undefined ? 'No data' : formatKm(distanceAverage)} note={known(distance)} />
        <Tile label="Floors a day" value={floorAverage === undefined ? 'No data' : formatCount(floorAverage)} note={known(floors)} />
        <Tile label="Screen time a day" value={screenAverage === undefined ? 'No data' : formatDuration(screenAverage)} note={known(screen)} />
        <Tile label="Areas visited" value={formatCount(visited.size)} note={main && `Mostly ${inLine(main)}`} />
      </div>

      <YearBefore model={model} />

      <Card title="What stands out" note="Based on the last 12 months, whatever period is chosen above.">
        {insights.length ? <ul className="list">{insights.map(i => <Finding key={i.id} insight={i} />)}</ul> : <p className="small">This needs at least five weeks of steps.</p>}
      </Card>
    </>
  )
}
