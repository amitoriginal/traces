import { BarChart, LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { init, use as registerParts, type ECharts, type EChartsCoreOption } from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'
import { useEffect, useEffectEvent, useMemo, useRef } from 'react'
import { addDays, formatDay } from '../data/dates'
import type { DayKey } from '../data/types'
import type { Bucket, BucketSize } from '../stats/daily'
import { DayReadout } from '../ui/DayReadout'
import { prefersStill } from '../ui/glide'
import { useKept } from '../ui/kept'
import type { TableData } from '../ui/parts'
import { useTheme } from './theme'

registerParts([BarChart, LineChart, GridComponent, TooltipComponent, SVGRenderer])

const monthYear: Intl.DateTimeFormatOptions = { month: 'long', year: 'numeric' }

/** No two-digit years, because "Feb 26" reads like a day. */
const AXIS_DATES: Record<BucketSize, Intl.DateTimeFormatOptions> = {
  day: { day: 'numeric', month: 'short' },
  week: { month: 'short' },
  month: { month: 'short', year: 'numeric' },
}

const bucketName = (start: string, size: BucketSize) =>
  size === 'day' ? formatDay(start) : size === 'month' ? formatDay(start, monthYear) : `${formatDay(start, { day: 'numeric', month: 'short' })} to ${formatDay(addDays(start, 6), { day: 'numeric', month: 'short' })}`

/** Built from text nodes, because app and place names come from files and must never be treated as HTML. */
function tooltip(title: string, rows: { value: string; label: string; color: string }[]) {
  const box = document.createElement('div')
  box.className = 'tip'
  const head = document.createElement('div')
  head.className = 'tip-title'
  head.textContent = title
  box.append(head)
  for (const row of rows) {
    const line = document.createElement('div')
    line.className = 'tip-row'
    const key = document.createElement('i')
    key.style.background = row.color
    const value = document.createElement('b')
    value.textContent = row.value
    const label = document.createElement('span')
    label.textContent = row.label
    line.append(key, value, label)
    box.append(line)
  }
  return box
}

/** A finger that moved less than this is still a tap, in px. */
const SLIDE = 8

interface DailyBarsProps {
  buckets: Bucket[]
  size: BucketSize
  kind: 'steps' | 'screen'
  /** How a value reads in the tooltip, such as "8,012" or "3h 10m". */
  format: (value: number) => string
  /** How a value reads on the axis. */
  axisFormat: (value: number) => string
  /** Round numbers for the axis, in the units of the data. */
  axisStep: number
  unit: string
  label: string
  onOpen: (day: DayKey) => void
}

export function DailyBars({ buckets, size, kind, format, axisFormat, axisStep, unit, label, onOpen }: DailyBarsProps) {
  const box = useRef<HTMLDivElement>(null)
  const chart = useRef<ECharts>(null)
  const theme = useTheme()
  const barColor = theme[kind]
  const lineColor = theme[`${kind}-line`]
  // Only then is one bar one day, which can be averaged with its neighbors and opened.
  const hasAverage = size === 'day'
  const [picked, setPicked] = useKept<DayKey | undefined>(`day in ${kind}`, undefined)
  const pickedAt = hasAverage ? buckets.findIndex(b => b.start === picked) : -1
  // The chart is made once and listens from then on. This always knows the newest bars.
  const pickBar = useEffectEvent((at: number) => {
    const day = hasAverage && buckets[at]?.start
    if (day) setPicked(day)
  })

  const option = useMemo((): EChartsCoreOption => {
    // The average of the first days reaches back before them, so it can lie above every bar.
    const top = Math.max(...buckets.flatMap(b => [b.value ?? 0, b.average ?? 0]), axisStep)
    const step = [1, 2, 5, 10, 20].map(m => m * axisStep).find(s => top / s <= 4) ?? axisStep * 50
    const thin = buckets.length > 40
    // Counts back from the newest bar, so the latest date always has a label.
    const labelEvery = Math.max(1, Math.ceil(buckets.length / 4))
    // Follows the text size chosen on the phone.
    const fontSize = Math.round(0.72 * parseFloat(getComputedStyle(document.documentElement).fontSize))
    const time = prefersStill() ? 0 : 250
    return {
      animationDuration: time,
      animationDurationUpdate: time,
      grid: { left: 0, right: 4, top: 10, bottom: 6, containLabel: true },
      tooltip: {
        trigger: 'axis',
        confine: true,
        padding: 0,
        borderWidth: 0,
        backgroundColor: 'transparent',
        extraCssText: 'box-shadow:none',
        transitionDuration: 0,
        axisPointer: { type: 'line', lineStyle: { color: theme.axis, width: 1 } },
        formatter: (params: unknown) => {
          const bucket = buckets[(params as { dataIndex: number }[])[0]?.dataIndex ?? 0]
          if (!bucket) return ''
          const rows = [{ value: bucket.value === null ? 'No data' : format(bucket.value), label: bucket.value === null ? '' : hasAverage ? unit : `${unit} a day`, color: barColor }]
          if (bucket.average !== null) rows.push({ value: format(bucket.average), label: '7-day average', color: lineColor })
          return tooltip(bucketName(bucket.start, size), rows)
        },
      },
      xAxis: {
        type: 'category',
        data: buckets.map(b => b.start),
        axisLine: { lineStyle: { color: theme.axis } },
        axisTick: { show: false },
        axisLabel: {
          color: theme['ink-2'],
          fontSize,
          hideOverlap: true,
          showMaxLabel: true,
          alignMaxLabel: 'right',
          interval: (index: number) => (buckets.length - 1 - index) % labelEvery === 0,
          formatter: (day: string) => formatDay(day, AXIS_DATES[size]),
        },
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: Math.ceil(top / step) * step,
        interval: step,
        axisLabel: { color: theme['ink-2'], fontSize, formatter: axisFormat },
        splitLine: { lineStyle: { color: theme.line, width: 1 } },
      },
      series: [
        {
          type: 'bar',
          // The library would switch the mark off again on a click. Only the code below chooses a bar.
          silent: true,
          data: buckets.map(b => b.value),
          barMaxWidth: 24,
          barCategoryGap: thin ? '22%' : '28%',
          itemStyle: { color: barColor, borderRadius: thin ? [2, 2, 0, 0] : [4, 4, 0, 0] },
          emphasis: { itemStyle: { color: lineColor } },
          selectedMode: 'single',
          select: { itemStyle: { color: lineColor, borderWidth: 0 } },
        },
        ...(hasAverage
          // Drawn twice: a wider line in the color of the card keeps the average apart from the bars behind it.
          ? [theme.surface, lineColor].map((color, i) => ({ type: 'line', data: buckets.map(b => b.average), showSymbol: false, silent: true, lineStyle: { color, width: i ? 2 : 5, cap: 'round', join: 'round' }, itemStyle: { color }, emphasis: { disabled: true }, z: 3 + i }))
          : []),
      ],
    }
  }, [buckets, size, format, axisFormat, axisStep, unit, theme, barColor, lineColor, hasAverage])

  useEffect(() => {
    const instance = init(box.current!, null, { renderer: 'svg' })
    chart.current = instance
    const watcher = new ResizeObserver(() => instance.resize())
    watcher.observe(box.current!)
    const pick = (event: { offsetX: number; offsetY: number }) => {
      const at = [event.offsetX, event.offsetY]
      if (instance.containPixel({ gridIndex: 0 }, at)) pickBar(Math.round(instance.convertFromPixel({ gridIndex: 0 }, at)[0]!))
    }
    instance.getZr().on('click', pick)
    // A finger can slide along the bars until the right one is marked. A mouse only chooses with a click.
    // Whoever scrolls the page with a finger on the chart is not asking for a day.
    const root = box.current!
    let from = { x: 0, y: 0 }
    // Where the box opened last. A finger that rests on a bar chooses it, too, but the library calls only a short touch a click.
    let shown = { offsetX: -1, offsetY: -1 }
    let way: 'along the bars' | 'over the page' | undefined
    const hide = () => instance.dispatchAction({ type: 'hideTip' })
    const touched = (event: TouchEvent) => {
      const { clientX: x, clientY: y } = event.changedTouches[0]!
      if (event.type === 'touchstart') [from, way] = [{ x, y }, undefined]
      else if (!way && Math.hypot(x - from.x, y - from.y) > SLIDE) way = Math.abs(x - from.x) > Math.abs(y - from.y) ? 'along the bars' : 'over the page'
    }
    const ended = (event: TouchEvent) => {
      if (way === 'over the page') hide()
      else if (event.type === 'touchend') pick(shown)
    }
    for (const name of ['touchstart', 'touchmove'] as const) root.addEventListener(name, touched, { capture: true, passive: true })
    for (const name of ['touchend', 'touchcancel'] as const) root.addEventListener(name, ended)
    instance.getZr().on('mousemove', event => {
      if (!(event.event as { zrByTouch?: boolean }).zrByTouch) return
      shown = { offsetX: event.offsetX, offsetY: event.offsetY }
      if (way === 'along the bars') pick(shown)
    })
    // The library leaves the box open until its own axis is tapped.
    const elsewhere = (event: Event) => { if (!root.contains(event.target as Node)) hide() }
    document.addEventListener('pointerdown', elsewhere)
    return () => {
      document.removeEventListener('pointerdown', elsewhere)
      watcher.disconnect()
      instance.dispose()
    }
  }, [])

  useEffect(() => chart.current?.setOption(option, { notMerge: true }), [option])

  useEffect(() => {
    if (pickedAt >= 0) chart.current?.dispatchAction({ type: 'select', seriesIndex: 0, dataIndex: pickedAt })
  }, [option, pickedAt])

  return (
    <>
      <div ref={box} className="chart" style={{ height: 220 }} role="img" aria-label={label} />
      {hasAverage && (
        <div className="legend">
          <span><i style={{ background: barColor }} />Each day</span>
          <span><i className="stroke" style={{ background: lineColor }} />7-day average</span>
        </div>
      )}
      {hasAverage && <DayReadout day={buckets[pickedAt]?.start} value={buckets[pickedAt]?.value == null ? undefined : `${format(buckets[pickedAt].value)} ${unit}`} onOpen={onOpen} />}
    </>
  )
}

export function bucketTable(buckets: Bucket[], size: BucketSize, valueName: string, format: (v: number) => string): TableData {
  const head = size === 'day' ? ['Day', valueName, '7-day average'] : [size === 'week' ? 'Week' : 'Month', `${valueName} a day`, 'Days with data']
  const rows = [...buckets].reverse().map(b => [
    bucketName(b.start, size),
    b.value === null ? 'No data' : format(b.value),
    size === 'day' ? (b.average === null ? '' : format(b.average)) : String(b.days),
  ])
  return { head, rows }
}
