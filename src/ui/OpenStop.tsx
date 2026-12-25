import { useEffect, useRef, useState } from 'react'
import { nameSpot } from '../data/db'
import { kindBeside } from '../data/entries'
import { sameStop, type DayStory, type Stop } from '../stats/day'
import { listed } from './format'
import { glideTo } from './glide'
import { useKept } from './kept'
import { NameForm } from './NameForm'

/** Of many visits to one place, only the first ones are told. */
const MOST_VISITS = 3

/** Which number on the map of a day or a trip is open, also after coming back to it, and whether its form is open too. */
export function useOpenStop({ day, stops }: Pick<DayStory, 'day' | 'stops'>) {
  const [opened, setOpened] = useKept<{ day: string; stop: Stop } | undefined>('number on the map', undefined)
  // The place whose form is open. Joined with another one, it must not stay open under that.
  const [naming, setNaming] = useState<string>()
  // A step to another day or trip stays on the same page, and there nothing is open yet.
  if (opened && opened.day !== day) setOpened(undefined)
  const stop = opened && sameStop(stops, opened.stop)
  const open = (to?: Stop) => {
    setOpened(to && { day, stop: to })
    setNaming(undefined)
  }
  return {
    stop,
    visits: stops.filter(s => s.spot.id === stop?.spot.id),
    isNaming: stop !== undefined && naming === stop.spot.id,
    setNaming: (is: boolean) => setNaming(is ? stop?.spot.id : undefined),
    /** A second tap on the same number closes it. */
    toggle: (to: Stop) => open(stop?.spot.id === to.spot.id ? undefined : to),
    close: () => open(undefined),
  }
}

/** The place behind a number on the map of a day or a trip: its name, when someone was there, and the way to name it. */
export function OpenStop({ open: { stop, visits, isNaming, setNaming }, say, canName, onNaming }: {
  open: ReturnType<typeof useOpenStop>
  /** How a visit is told, from its first minute to its last one. */
  say: (from: number, to: number) => string
  canName: boolean
  /** Its form opens now. */
  onNaming?: () => void
}) {
  const title = useRef<HTMLDivElement>(null)
  // With large text, the panel can begin below the screen. Then the page moves up until the name stands above the tabs.
  useEffect(() => {
    const tabs = document.querySelector('.tabs')?.getBoundingClientRect().top ?? innerHeight
    const hidden = (title.current?.getBoundingClientRect().bottom ?? 0) + 8 - tabs
    if (hidden > 0) glideTo(scrollY + hidden)
  }, [stop?.spot.id])
  if (!stop) return null
  const { spot } = stop
  const name = () => {
    onNaming?.()
    setNaming(true)
  }
  return (
    <>
      <div ref={title} className="split trip-title">
        <div>
          <h2>{spot.name}</h2>
          <p className="small">{[kindBeside(spot), listed(visits.map(v => say(v.from, v.to)), MOST_VISITS)].filter(Boolean).join(' · ')}</p>
        </div>
        {canName && !isNaming && <button className="text-button" onClick={name}>{spot.named ? 'Rename' : 'Name this place'}</button>}
      </div>
      {isNaming && <NameForm current={spot.named ? spot.name : ''} currentKind={spot.kind} withKind onSave={(name, kind) => nameSpot(spot, name, kind)} onDone={() => setNaming(false)} />}
    </>
  )
}
