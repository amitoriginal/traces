import { useEffect, useMemo, useRef } from 'react'
import { kindBeside } from '../data/entries'
import type { DayKey } from '../data/types'
import type { Model } from '../model'
import { samePhotos, sameStop, type DayStory, type PhotoStop, type Stop } from '../stats/day'
import { daysAt, lastHere, type PlaceRef } from '../stats/diary'
import type { Spot } from '../stats/spots'
import { counted, formatCount, formatEarlier, listed } from './format'
import { glideTo } from './glide'
import { useKept } from './kept'
import { NameButton } from './NameForm'
import { Chevron } from './parts'

/** Of many visits to one place, only the first ones are told. */
const MOST_VISITS = 3

/** Which place is open on the map of a day or a trip, from its number or from the dot of a photo, also after coming back to it. */
export function useOpenStop({ day, stops, photoStops }: Pick<DayStory, 'day' | 'stops' | 'photoStops'>) {
  const [opened, setOpened] = useKept<{ day: string; stop: Stop | PhotoStop } | undefined>('place on the map', undefined)
  // A step to another day or trip stays on the same page, and there nothing is open yet.
  if (opened && opened.day !== day) setOpened(undefined)
  const stop = opened && ('photos' in opened.stop ? samePhotos(photoStops, opened.stop) : sameStop(stops, opened.stop))
  const isHere = (s: Stop) => s.spot.id === stop?.spot.id
  const [saved, taken] = [stops.filter(isHere), photoStops.filter(isHere)]
  const open = (to?: Stop) => setOpened(to && { day, stop: to })
  return {
    stop,
    /** Photos tell of a visit only where nothing was saved. */
    visits: saved.length ? saved : taken,
    photos: taken.reduce((sum, s) => sum + s.photos.length, 0),
    /** A second tap on the same number or dot closes it. */
    toggle: (to: Stop) => open(stop?.spot.id === to.spot.id ? undefined : to),
    close: () => open(undefined),
  }
}

/** The place behind a number or a photo on the map of a day or a trip: its name, when someone was there, also before, the way to name it, and all days there. */
export function OpenStop({ model, first, open: { stop, visits, photos }, say, onName, onPlace }: {
  model: Model
  /** The day on the map, or the first one of the trip. */
  first: DayKey
  open: ReturnType<typeof useOpenStop>
  /** How a visit is told, from its first minute to its last one. */
  say: (from: number, to: number) => string
  /** Leads to the page for its name. Missing for the made-up person. */
  onName?: (spot: Spot) => void
  /** Opens all days at a place, the same list as from the Map. */
  onPlace: (place: PlaceRef) => void
}) {
  const title = useRef<HTMLDivElement>(null)
  // With large text, the panel can begin below the screen. Then the page moves up until the name stands above the tabs.
  useEffect(() => {
    const tabs = document.querySelector('.tabs')?.getBoundingClientRect().top ?? innerHeight
    const hidden = (title.current?.getBoundingClientRect().bottom ?? 0) + 8 - tabs
    if (hidden > 0) glideTo(scrollY + hidden)
  }, [stop?.spot.id])
  const place = useMemo((): PlaceRef | undefined => stop && { kind: 'spot', id: stop.spot.id }, [stop])
  const days = useMemo(() => (place ? daysAt(model, place) : new Set<string>()), [model, place])
  const before = lastHere(days, first)
  if (!stop || !place) return null
  const { spot } = stop
  return (
    <div ref={title} className="split trip-title">
      <div>
        <h2>{spot.name}</h2>
        <p className="small">{[kindBeside(spot), listed(visits.map(v => say(v.from, v.to)), MOST_VISITS), photos > 0 && counted(photos, 'photo')].filter(Boolean).join(' · ')}</p>
        {before && <p className="small">Last here {counted(before.ago, 'day')} before, on {formatEarlier(before.last, first)}</p>}
      </div>
      {onName && <NameButton what="place" named={spot.named} onClick={() => onName(spot)} />}
      {/* With a single day, there is nothing more to see than what is already open. */}
      {days.size > 1 && <button className="plain-row split" onClick={() => onPlace(place)}><span>See all {formatCount(days.size)} days here</span><Chevron to="right" /></button>}
    </div>
  )
}
