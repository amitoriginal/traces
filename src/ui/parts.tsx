import type { ReactNode } from 'react'
import { formatClock, formatDay } from '../data/dates'
import type { DayKey } from '../data/types'
import { isCalendar, type Calendar, type Change, type Range } from '../stats/daily'
import { formatPercent, type Fact } from './format'
import { useKept } from './kept'
import { LensRow } from './LensRow'
import { update, useUpdate } from './update'

/** Stands next to the title of every tab, but only when a new version waits. */
function UpdateButton() {
  const ready = useUpdate() === 'ready'
  return (
    <span role="status">
      {ready && <button className="text-button glass update" onClick={update} aria-label="Update to the new version">Update</button>}
    </span>
  )
}

/** The title of a screen, with its menus at the right. A page that was opened from another one starts with a way back. */
export function Head({ title, sample, onBack, children }: { title: string; sample?: boolean; onBack?: () => void; children?: ReactNode }) {
  return (
    <header className={onBack ? 'head back' : 'head'}>
      {onBack && <button className="button glass" onClick={onBack} aria-label="Back"><Chevron to="left" /></button>}
      <div className="head-title">
        <h1 tabIndex={-1}>{title}</h1>
        {sample && <span className="tag">Sample</span>}
      </div>
      {!onBack && <UpdateButton />}
      {children && <div className="head-tools">{children}</div>}
    </header>
  )
}

export interface TableData { head: string[]; rows: string[][] }

/** A card with a chart. Every chart can also be read as a table. */
export function Card({ title, table, note, children }: { title: string; table?: TableData; note?: ReactNode; children: ReactNode }) {
  const [asTable, setAsTable] = useKept(`${title} as a table`, false)
  return (
    <section className="card">
      <div className="card-head">
        <h2>{title}</h2>
        {table && (
          <button className="text-button" onClick={() => setAsTable(!asTable)}>{asTable ? 'Show chart' : 'Show table'}</button>
        )}
      </div>
      {asTable && table ? (
        <div className="table-wrap" role="region" aria-label={`${title}, as a table`} tabIndex={0}>
          <table>
            <thead><tr>{table.head.map(h => <th key={h} scope="col">{h}</th>)}</tr></thead>
            <tbody>{table.rows.map((row, i) => <tr key={i}>{row.map((cell, k) => <td key={k}>{cell}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : children}
      {note && <p className="card-note">{note}</p>}
    </section>
  )
}

export const RANGES: [Range, string][] = [[30, '30 days'], [90, '90 days'], [365, '1 year'], ['all', 'All time']]

/** A row of choices where one is always selected. */
export function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: Record<T, ReactNode>; value: T; onChange: (v: T) => void }) {
  return <LensRow className="range" label={label} items={(Object.keys(options) as T[]).map(key => ({ key, content: options[key] }))} value={value} onChange={onChange} />
}

/** Points down, for something that opens. `to` turns it sideways, for something that moves. */
export const Chevron = ({ to }: { to?: 'left' | 'right' }) => (
  <svg width={to ? 20 : 12} height={to ? 20 : 12} viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth={to ? 1.5 : 2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={to === 'left' ? 'M7.500 2.500 4 6l3.500 3.500' : to === 'right' ? 'M4.500 2.500 8 6l-3.500 3.500' : 'M2.500 4.500 6 8l3.500-3.500'} /></svg>
)

/** For small buttons without words, and only what everyone knows: Apple's lists of standard icons have them for changing and adding. */
const SYMBOLS = {
  pencil: 'M3.200 16.800 4 13.200l9.300-9.300a1.700 1.700 0 0 1 2.400 0l.4.4a1.700 1.700 0 0 1 0 2.400L6.800 16zM11.800 5.400l2.800 2.800',
  plus: 'M10 3.500v13M3.500 10h13',
}

/** A small button that shows a symbol. A screen reader says the `label`. */
export const SymbolButton = ({ symbol, label, onClick }: { symbol: keyof typeof SYMBOLS; label: string; onClick: () => void }) => (
  <button className="text-button" aria-label={label} onClick={onClick}><svg className="symbol" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={SYMBOLS[symbol]} /></svg></button>
)

/**
 * The title of a card that is a button. It opens a page with all of what the card is about, or, with `isOpen`, shows more or
 * less of it right here. `says` stands before the arrow, such as how many there are.
 */
export function TitleRow({ children, says, label, isOpen, onClick }: { children: string; says?: string; label?: string; isOpen?: boolean; onClick: () => void }) {
  const arrow = <Chevron to={isOpen === undefined ? 'right' : undefined} />
  return (
    <h2>
      <button className="plain-row split title-row" aria-label={label} aria-expanded={isOpen} onClick={onClick}>
        <span>{children}</span>{' '}{says ? <span className="all"><small className="small">{says}</small>{arrow}</span> : arrow}
      </button>
    </h2>
  )
}

/** The way to the cards of a year, a month, all time or a trip. */
export const CardsRow = ({ of, onOpen }: { of: string; onOpen: () => void }) => <section className="card"><TitleRow onClick={onOpen}>{`${of} recap`}</TitleRow></section>

/**
 * A step to the one before or after. At the end of the row it is gray and does nothing, but it stays a button that can
 * have the focus. One that is switched off loses it, and a screen reader would start again at the top of the page.
 */
export function Arrow({ to, label, isEnd = false, onClick, className }: { to: 'left' | 'right'; label: string; isEnd?: boolean; onClick: () => void; className?: string }) {
  return <button className={className} aria-label={label} aria-disabled={isEnd} onClick={isEnd ? undefined : onClick}><Chevron to={to} /></button>
}

/** One value that opens the phone's own menu. For a setting, where a row of tabs would look like more screens. */
export function Select({ label, options, value, onChange, floating }: { label: string; options: [string, string][]; value: string; onChange: (v: string) => void; floating?: boolean }) {
  return (
    <span className={floating ? 'select glass' : 'select'}>
      <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
        {options.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select>
      <Chevron />
    </span>
  )
}

/** The Map also offers each calendar year. With one of its months chosen, the year stays the one that is shown here. */
export function RangePicker({ value, years = [], onChange }: { value: Range; years?: string[]; onChange: (r: Range) => void }) {
  const options = [...RANGES.map(([range, name]): [string, string] => [String(range), name]), ...years.map((year): [string, string] => [year, year])]
  return <Select floating label="Period" options={options} value={isCalendar(value) ? value.slice(0, 4) : String(value)} onChange={v => onChange(RANGES.find(([range]) => String(range) === v)?.[0] ?? (v as Range))} />
}

/** Beside a chosen year: all of it, or one of its months that has any day. The days come oldest first. */
export function MonthPicker({ value, days, onChange }: { value: Calendar; days: DayKey[]; onChange: (range: Calendar) => void }) {
  const year = value.slice(0, 4)
  const months = new Set(days.filter(d => d.startsWith(year)).map(d => d.slice(0, 7)))
  return <Select floating label="Month" options={[[year, 'All year'], ...[...months].map((month): [string, string] => [month, formatDay(`${month}-01`, { month: 'short' })])]} value={value} onChange={v => onChange(v as Calendar)} />
}

/**
 * An iPhone's own switch where the browser has it, with the glass knob and the small tap it gives in the finger.
 * Elsewhere one is drawn that looks alike.
 */
export function Switch({ label, checked, onChange }: { label: string; checked: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="switch">
      <span>{label}</span>
      <input type="checkbox" role="switch" {...{ switch: '' }} checked={checked} onChange={e => onChange(e.target.checked)} />
    </label>
  )
}

/** A change in percent, such as "▼ 26%". Only marked as good where more is clearly better. */
export function Share({ share, moreIsGood = false }: { share: number; moreIsGood?: boolean }) {
  const flat = Math.round(share * 100) === 0
  return <b className={share > 0 && !flat && moreIsGood ? 'good' : undefined}>{flat ? 'No change' : `${share > 0 ? '▲' : '▼'} ${formatPercent(share)}`}</b>
}

/** The change against an earlier time, below the number of the chosen period. */
export function Delta({ change, days, moreIsGood }: { change?: Change; days: number; moreIsGood?: boolean }) {
  if (!change) return <p className="delta">Not enough data to compare with the {days} days before</p>
  return <p className="delta"><Share share={change.share} moreIsGood={moreIsGood} /> from {change.from}</p>
}

export function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <dl className="tile">
      <dt>{label}</dt>
      <dd>{value}</dd>
      {note && <dd>{note}</dd>}
    </dl>
  )
}

/** Numbers side by side, each with what it means below it. */
export const Facts = ({ facts }: { facts: Fact[] }) => (
  <dl className="facts">
    {facts.map(([value, label, link]) => (
      <div key={label}>
        <dd>{value}</dd>
        <dt>{link ? <a href={link.href} aria-label={link.says}>{label} <Leaves /></a> : label}</dt>
      </div>
    ))}
  </dl>
)

/** Stands behind words that open another app, as an arrow does on other pages of the web. */
const Leaves = () => (
  <svg className="leaves" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 9l6-6M4.200 3H9v4.800" /></svg>
)

/** The hours below a day. */
export const Hours = () => (
  <div className="hours" aria-hidden="true">{[0, 6, 12, 18].map(h => <em key={h} style={{ left: `${(h / 24) * 100}%` }}>{formatClock(h * 60)}</em>)}</div>
)

interface NamedBar { id: string; name: string; value: number; shown: string }

export function NamedBars({ bars, color }: { bars: NamedBar[]; color: string }) {
  const max = Math.max(...bars.map(b => b.value), 1)
  return (
    <ul className="bars">
      {bars.map(bar => (
        <li key={bar.id}>
          <div className="row"><span>{bar.name}</span><b>{bar.shown}</b></div>
          <div className="track" aria-hidden="true"><i style={{ width: `${(bar.value / max) * 100}%`, background: color }} /></div>
        </li>
      ))}
    </ul>
  )
}

export function Empty({ what }: { what: string }) {
  return <p className="small">No {what} in this period. Choose a longer period, or load more files.</p>
}

/** Filled shapes, as Apple asks for in tab bars. They stay readable over anything that scrolls behind the glass. */
const ICONS = {
  day: 'M12 2.200a9.800 9.800 0 1 0 0 19.600 9.800 9.800 0 0 0 0-19.600zM12 5.900a.95.95 0 0 1 .95.95v4.750l3.150 2.050a.95.95 0 1 1-1.040 1.590l-3.580-2.330a.95.95 0 0 1-.43-.8V6.850A.95.95 0 0 1 12 5.900z',
  diary: 'M6.600 2.200h10.300a2.500 2.500 0 0 1 2.500 2.500v14.600a2.500 2.500 0 0 1-2.500 2.500H6.600a2 2 0 0 1-2-2V4.200a2 2 0 0 1 2-2zM8.700 6.700a.95.95 0 0 0 0 1.900h6.600a.95.95 0 0 0 0-1.900zM8.700 11.050a.95.95 0 0 0 0 1.900h6.600a.95.95 0 0 0 0-1.900zM8.700 15.400a.95.95 0 0 0 0 1.900h3.600a.95.95 0 0 0 0-1.900z',
  map: 'M12 1.900a7.900 7.900 0 0 0-7.900 7.900c0 5.300 7.100 11.900 7.400 12.200a.75.75 0 0 0 1 0c.3-.3 7.400-6.900 7.400-12.200A7.900 7.900 0 0 0 12 1.900zM12 6.900a2.950 2.950 0 1 1 0 5.900 2.950 2.950 0 0 1 0-5.900z',
  trends: 'M3.300 12.500h2.200a1.100 1.100 0 0 1 1.100 1.100v6.100a1.100 1.100 0 0 1-1.100 1.100H3.300a1.100 1.100 0 0 1-1.100-1.100v-6.100a1.100 1.100 0 0 1 1.100-1.100zM10.900 3.200h2.200a1.100 1.100 0 0 1 1.100 1.100v15.400a1.100 1.100 0 0 1-1.100 1.100h-2.200a1.100 1.100 0 0 1-1.100-1.100V4.300a1.100 1.100 0 0 1 1.100-1.100zM18.500 8.200h2.200a1.100 1.100 0 0 1 1.100 1.100v10.400a1.100 1.100 0 0 1-1.100 1.100h-2.200a1.100 1.100 0 0 1-1.100-1.100V9.300a1.100 1.100 0 0 1 1.100-1.100z',
  data: 'M2.200 6.500a2.600 2.600 0 0 1 2.600-2.600h4.100c.7 0 1.300.25 1.800.73l.95.9c.2.2.45.3.72.3h6.830a2.600 2.600 0 0 1 2.600 2.600v.35H2.200zM2.200 10.300h19.600v7.300a2.600 2.600 0 0 1-2.600 2.600H4.800a2.600 2.600 0 0 1-2.600-2.600z',
} as const

export type Tab = keyof typeof ICONS

export const TAB_NAMES: Record<Tab, string> = { day: 'Day', diary: 'Diary', map: 'Map', trends: 'Trends', data: 'Data' }

/** The pages that the Data tab leads to. A row there and the title of its page say the same. */
export const DATA_PAGES = { shortcuts: 'Shortcuts', files: 'Loaded files', entries: 'Names and notes', settings: 'Settings', about: 'About Traces' }
export type DataPage = keyof typeof DATA_PAGES

export const DIARY_PARTS = { days: 'Days', trips: 'Trips' }
export type DiaryPart = keyof typeof DIARY_PARTS

/** The lists of a year or a month that the Map opens in full, and its cards, by the titles of their pages. */
export const MAP_LISTS = { mood: 'Mood', places: 'Places', trips: 'Trips', highlights: 'Highlights', cards: 'Recap' }
export type MapList = keyof typeof MAP_LISTS

export const TRENDS_PARTS = { overview: 'Overview', cities: 'Cities', movement: 'Movement', screen: 'Screen time' }
export type TrendsPart = keyof typeof TRENDS_PARTS

/** A few more pictures in the style of the tab bar, for what the app promises about privacy. */
const GLYPHS = {
  ...ICONS,
  phone: 'M8.7 1h6.6a3.2 3.2 0 0 1 3.2 3.2v15.6a3.2 3.2 0 0 1-3.2 3.2H8.7a3.2 3.2 0 0 1-3.2-3.2V4.2A3.2 3.2 0 0 1 8.7 1zm.6 2a1.8 1.8 0 0 0-1.8 1.8v14.4a1.8 1.8 0 0 0 1.8 1.8h5.4a1.8 1.8 0 0 0 1.8-1.8V4.8A1.8 1.8 0 0 0 14.7 3zm1.7 1.2a.7.7 0 0 0 0 1.4h2a.7.7 0 0 0 0-1.4z',
  lock: 'M7.5 10V7.5a4.5 4.5 0 0 1 9 0V10h.5a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 17 22H7a2.5 2.5 0 0 1-2.5-2.5v-7A2.5 2.5 0 0 1 7 10zm2.2 0h4.6V7.5a2.3 2.3 0 0 0-4.6 0zM12 13.4a1.6 1.6 0 0 0-.8 3v2.1h1.6v-2.1a1.6 1.6 0 0 0-.8-3z',
  shield: 'M12 1.6l8.2 3.1v6.1c0 5.3-3.5 9.9-8.2 11.6-4.7-1.7-8.2-6.3-8.2-11.6V4.7zm-4.6 10.3l1.4-1.4 1.9 1.9 4.5-4.5 1.4 1.4-5.9 5.9z',
} as const

export type GlyphName = keyof typeof GLYPHS

/** A small picture: a screen as in the tab bar, or one of the few others. */
export function Glyph({ name }: { name: GlyphName }) {
  return <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden="true"><path d={GLYPHS[name]} /></svg>
}

export function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <LensRow
      isNavigation
      className="tabs glass"
      label="Screens"
      value={tab}
      onChange={onChange}
      items={(Object.keys(ICONS) as Tab[]).map(key => ({
        key,
        content: (
          <>
            <Glyph name={key} />
            {TAB_NAMES[key]}
          </>
        ),
      }))}
    />
  )
}
