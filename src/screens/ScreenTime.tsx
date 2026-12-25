import { useMemo } from 'react'
import { bucketTable, DailyBars } from '../charts/DailyBars'
import type { DayKey } from '../data/types'
import type { Model } from '../model'
import { buckets, bucketSize, changeOf, mean, weekendSplit, within } from '../stats/daily'
import { counted, formatDuration, knownFor } from '../ui/format'
import { Card, Delta, Empty, NamedBars, Tile } from '../ui/parts'

const TOP_APPS = 8
const hours = (seconds: number) => (seconds === 0 ? '0' : `${seconds / 3600}h`)

export function ScreenTime({ model, onDay }: { model: Model; onDay: (day: DayKey) => void }) {
  const { period: p, range, screen, data } = model
  const size = bucketSize(p.days)
  const bars = useMemo(() => buckets(screen, p), [screen, p])
  const inPeriod = within(screen, p)

  if (!inPeriod.length) return <Card title="Screen time a day"><Empty what="screen time" /></Card>

  const perApp = new Map<string, number>()
  for (const r of within(data.screen, p)) perApp.set(r.app, (perApp.get(r.app) ?? 0) + r.seconds)
  const apps = [...perApp].map(([app, seconds]) => ({ app, daily: seconds / inPeriod.length })).sort((a, b) => b.daily - a.daily)
  // A single leftover app is shown by name instead of as "1 other app".
  const shown = apps.length === TOP_APPS + 1 ? apps : apps.slice(0, TOP_APPS)
  const rest = apps.slice(shown.length).reduce((sum, a) => sum + a.daily, 0)
  const top = shown.map(a => ({ id: a.app, name: a.app, value: a.daily, shown: formatDuration(a.daily) }))
  if (rest > 0) top.push({ id: 'rest', name: `${apps.length - shown.length} other apps`, value: rest, shown: formatDuration(rest) })

  const { weekend, weekdays } = weekendSplit(inPeriod)
  const averageOf = (rows: typeof screen) => (rows.length ? formatDuration(mean(rows.map(d => d.value))) : 'No data')
  const average = mean(inPeriod.map(d => d.value))
  const known = knownFor(inPeriod.length, p.days)

  return (
    <>
      <Card title="Screen time a day" table={bucketTable(bars, size, 'Screen time', formatDuration)}>
        <p className="big">{formatDuration(average)}</p>
        {known && <p className="small">{known}</p>}
        {range !== 'all' && <Delta change={changeOf(screen, p)} days={p.days} />}
        <DailyBars buckets={bars} size={size} kind="screen" format={formatDuration} axisFormat={hours} axisStep={3600} unit="on screen" label={`Screen time, average ${formatDuration(average)} a day`} onOpen={onDay} />
      </Card>

      <div className="tiles">
        <Tile label="Weekdays" value={averageOf(weekdays)} note={weekdays.length ? counted(weekdays.length, 'day') : undefined} />
        <Tile label="Weekends" value={averageOf(weekend)} note={weekend.length ? counted(weekend.length, 'day') : undefined} />
      </div>

      <Card title="Most used apps" table={{ head: ['App', 'A day'], rows: apps.map(a => [a.app, formatDuration(a.daily)]) }} note={`Average over ${counted(inPeriod.length, 'day')} with screen time.`}>
        <NamedBars bars={top} color="var(--screen)" />
      </Card>
    </>
  )
}
