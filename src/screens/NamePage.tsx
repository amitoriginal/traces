import { useState } from 'react'
import { nameArea, nameSpot, nameTrip, separateSpot } from '../data/db'
import type { Model } from '../model'
import { daysAt, tripTitle } from '../stats/diary'
import type { Bubble } from '../stats/mapData'
import { namesNear, type Spot } from '../stats/spots'
import { overlap, type Trip } from '../stats/trips'
import { EditPage, useStoring } from '../ui/EditPage'
import { counted, formatTripDays, sayDays } from '../ui/format'
import { KindField, KnownNames, NameField, useNaming } from '../ui/NameForm'

/** What gets a name: a single place, a whole area, or a trip. */
export type ToName = { what: 'place'; of: Spot } | { what: 'area'; of: Bubble } | { what: 'trip'; of: Trip }

interface PageProps {
  model: Model
  onBack: () => void
  /** It has its new name, so the page closes. */
  onDone: () => void
}

/** The page behind every pencil beside a name, and behind Name this place, area or trip. */
export function NamePage({ toName, ...props }: PageProps & { toName: ToName }) {
  const { model } = props
  // As it is now. A swipe forward leads here again, and by then a trip can have other days.
  if (toName.what === 'place') return <PlaceName {...props} spot={model.spots.get(toName.of.id) ?? toName.of} />
  if (toName.what === 'trip') {
    const trip = model.trips.find(t => overlap(t, toName.of)) ?? toName.of
    return <PlainName {...props} own={trip.name} heading={tripTitle(trip, model)} about={formatTripDays(trip, true)} label="Name of the trip" placeholder="Paris, March" save={name => nameTrip(trip, name)} />
  }
  const { of: area } = toName
  return <PlainName {...props} own={area.named ? area.name : undefined} heading={area.name} about={sayDays(daysAt(model, area))} placeholder="Home town…" save={name => nameArea(area, name)} />
}

/**
 * The titles are short, so Save fits beside them. What has no name yet is described below. A name stands in the field already.
 * A page keeps what it said first. With the new name, it would turn into the one for Rename a moment before it closes.
 */
const says = (isNamed: boolean, heading: string, about: string) => (isNamed ? { title: 'Rename' } : { title: 'Add a name', heading, about })

/** An area or a trip, which have nothing but a name. */
function PlainName({ own = '', heading, about, label, placeholder, save, onBack, onDone }: PageProps & {
  /** The name that someone gave it. */
  own?: string
  heading: string
  about: string
  label?: string
  placeholder: string
  save: (name: string) => Promise<unknown>
}) {
  const naming = useNaming(own)
  const [head] = useState(() => says(Boolean(own), heading, about))
  const { failed, store } = useStoring(onDone)
  const write = naming.isChanged ? () => save(naming.name) : undefined
  return (
    <EditPage {...head} {...{ failed, onBack }} keep={write} onSave={() => void store(write?.())}>
      <NameField naming={naming} label={label} placeholder={placeholder} focus />
    </EditPage>
  )
}

/**
 * A single place, which also has a kind. Where one name joined places close together, it counts for all of them, and they can
 * be taken apart again. So a wrong tap on a name can be undone at any time.
 */
function PlaceName({ model, spot, onBack, onDone }: PageProps & { spot: Spot }) {
  const naming = useNaming(spot.named ? spot.name : '', spot.picked)
  const [{ head, known, pieces }] = useState(() => ({
    head: says(spot.named, spot.name, sayDays(daysAt(model, { kind: 'spot', id: spot.id }))),
    // Who renames a place has a name in mind. Buttons with other ones would only be in the way.
    known: spot.named ? [] : namesNear(model.spots, spot),
    pieces: spot.pieces?.length,
  }))
  const { failed, store } = useStoring(onDone)
  const write = naming.isChanged ? () => nameSpot(spot, naming.name, naming.kind) : undefined
  return (
    <EditPage {...head} {...{ failed, onBack }} keep={write} onSave={() => void store(write?.())}>
      <NameField naming={naming} placeholder="Home, work, gym…" focus />
      <KnownNames
        names={known}
        onPick={picked => {
          const { name, kind } = naming.take(picked)
          void store(nameSpot(spot, name, kind))
        }}
      />
      <KindField name={naming.own} kind={naming.kind} onPick={naming.pickKind} />
      {pieces && (
        <div className="split trip-title">
          <span className="small">{counted(pieces, 'place')} close together share this name.</span>
          <button type="button" className="text-button" onClick={() => void store(separateSpot(spot))}>Separate</button>
        </div>
      )}
    </EditPage>
  )
}
