import { useEffect, useMemo, useRef, useState } from 'react'
import { formatDay } from '../data/dates'
import { hide, showAgain } from '../data/db'
import type { DayKey, Hidden } from '../data/types'
import type { Model } from '../model'
import { hideChoices, nameOfHidden, onThisDay, type Memory } from '../stats/onThisDay'
import { DayWhat } from './DayRow'
import { useKept } from './kept'

/** Of more years than this, the older ones wait behind a button. */
const MOST_YEARS = 3

function Year({ memory: { line, exact }, model, open, onOpen, onHide, onDay }: {
  memory: Memory
  model: Model
  open: boolean
  onOpen: (open: boolean) => void
  onHide: (what: Hidden) => void
  onDay: (day: DayKey) => void
}) {
  const year = line.day.slice(0, 4)
  return (
    <li>
      <div className="memory">
        <button className="plain-row day-row" onClick={() => onDay(line.day)}>
          <span className="day-date"><b>{year}</b>{!exact && <small> {formatDay(line.day, { day: 'numeric', month: 'short' })}</small>}</span>
          <DayWhat line={line} special={line.specials[0]} />
        </button>
        {!model.data.isSample && (
          <button className="text-button" aria-label={`Hide something from ${formatDay(line.day, { day: 'numeric', month: 'long', year: 'numeric' })}`} aria-expanded={open} onClick={() => onOpen(!open)}>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><circle cx="3.500" cy="9" r="1.700" /><circle cx="9" cy="9" r="1.700" /><circle cx="14.500" cy="9" r="1.700" /></svg>
          </button>
        )}
      </div>
      {open && (
        <div className="hide" role="group" aria-label="Hide from On this day">
          <p className="small">Don’t show here again:</p>
          <div className="choices">{hideChoices(model, line).map(c => <button key={c.hide.id} className="button" onClick={() => onHide(c.hide)}>{c.name}</button>)}</div>
        </div>
      )}
    </li>
  )
}

/**
 * What happened on a date in earlier years. Ordinary days are only worth a line below a day that someone chose to look
 * at, where they lead a year back, and not when the app opens. What nobody wants to see again can be hidden.
 */
export function OnThisDay({ model, date, withOrdinary = false, onDay }: { model: Model; date: DayKey; withOrdinary?: boolean; onDay: (day: DayKey) => void }) {
  const memories = useMemo(() => onThisDay(model, model.diary(), date).filter(m => withOrdinary || !m.plain), [model, date, withOrdinary])
  const [all, setAll] = useKept(`all years of ${date}`, false)
  const [open, setOpen] = useState<DayKey>()
  const [hidden, setHidden] = useState<Hidden>()
  // Each of these buttons disappears once it was pressed. The focus needs a new place then, or a screen reader starts again
  // at the top of the page.
  const title = useRef<HTMLHeadingElement>(null)
  const undo = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (hidden) undo.current?.focus({ preventScroll: true }) }, [hidden])
  const toTitle = () => title.current?.focus({ preventScroll: true })
  if (!memories.length && !hidden) return null
  return (
    <section className="card">
      <div className="card-head"><h2 ref={title} tabIndex={-1}>On this day</h2><span className="small">{formatDay(date, { day: 'numeric', month: 'long' })}</span></div>
      {memories.length > 0 && (
        <ul className="list">
          {memories.slice(0, all ? undefined : MOST_YEARS).map(m => (
            <Year
              key={m.line.day}
              memory={m}
              model={model}
              open={open === m.line.day}
              onOpen={is => setOpen(is ? m.line.day : undefined)}
              onHide={async what => {
                await hide(what)
                setHidden(what)
                setOpen(undefined)
              }}
              onDay={onDay}
            />
          ))}
        </ul>
      )}
      {!all && memories.length > MOST_YEARS && <button className="text-button" onClick={() => { setAll(true); toTitle() }}>Show all {memories.length} years</button>}
      {/* Always there, because a screen reader only reads out what changes inside of it. */}
      <div className={hidden && 'split hidden-now'}>
        <span className="small" role="status">{hidden && `${nameOfHidden(model, hidden)} stays hidden.`}</span>
        {hidden && <button ref={undo} className="text-button" onClick={async () => { await showAgain(hidden.id); setHidden(undefined); toTitle() }}>Undo</button>}
      </div>
    </section>
  )
}
