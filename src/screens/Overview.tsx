import { useMemo } from 'react'
import { bucketTable, DailyBars } from '../charts/DailyBars'
import { formatDay } from '../data/dates'
import type { DayKey } from '../data/types'
import type { Model } from '../model'
import { daysPerArea, inLine } from '../stats/areas'
import { buckets, bucketSize, change, mean, within } from '../stats/daily'
import type { Insight } from '../stats/insights'
import { formatCount, formatDuration, formatThousands } from '../ui/format'
import { Card, Delta, Empty, Tile } from '../ui/parts'

const MARKS: Record<Insight['verdict'], { path: string; name: string }> = {
  clear: { path: 'M5 10.500l3.500 3.500L15 7', name: 'Clear pattern' },
  unclear: { path: 'M5 8h10M5 12h10', name: 'No clear pattern' },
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

export function Overview({ model, onDay }: { model: Model; onDay: (day: DayKey) => void }) {
  const { period: p, steps, distance, floors, screen, areas, areaOfDay, lastPlaceDay, unfinished, insights } = model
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

  const daysByArea = daysPerArea(areaOfDay, p.from, lastPlaceDay)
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
            <Delta share={change(steps, p)} days={p.days} moreIsGood />
            <DailyBars buckets={bars} size={size} kind="steps" format={formatCount} axisFormat={formatThousands} axisStep={1000} unit="steps" label={`Steps, average ${formatCount(stepAverage)} a day`} onOpen={onDay} />
          </>
        )}
      </Card>

      <div className="tiles">
        <Tile label="Distance a day" value={distanceAverage === undefined ? 'No data' : `${distanceAverage.toFixed(1)} km`} />
        <Tile label="Floors a day" value={floorAverage === undefined ? 'No data' : formatCount(floorAverage)} />
        <Tile label="Screen time a day" value={screenAverage === undefined ? 'No data' : formatDuration(screenAverage)} />
        <Tile label="Areas visited" value={formatCount(daysByArea.size)} note={main && `Mostly ${inLine(main)}`} />
      </div>

      <Card title="What stands out" note="Based on the last 12 months, whatever period is chosen above.">
        {insights.length ? <ul className="list">{insights.map(i => <Finding key={i.id} insight={i} />)}</ul> : <p className="small">This needs at least five weeks of steps.</p>}
      </Card>
    </>
  )
}
