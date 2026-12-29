import type { DayKey } from '../data/types'
import { tripTitle, type DiaryDay, type TitleSource } from '../stats/diary'
import { lengthOf, type Trip } from '../stats/trips'
import { counted, formatTripDays } from './format'
import { Chevron } from './parts'

/** Trips as a list, each with its days and photos. */
export function TripRows({ trips, diary, model, onTrip }: { trips: Trip[]; diary: DiaryDay[]; model: TitleSource; onTrip: (trip: Trip) => void }) {
  const photos = new Map<DayKey, number>()
  for (const { trip, photos: count } of diary) if (trip) photos.set(trip.from, (photos.get(trip.from) ?? 0) + count)
  return (
    <ul className="list">
      {trips.map(t => (
        <li key={t.from}>
          <button className="plain-row split" onClick={() => onTrip(t)}>
            <span>
              <b>{tripTitle(t, model)}</b>
              <small className="small">{[formatTripDays(t), counted(lengthOf(t), 'day'), photos.get(t.from) && counted(photos.get(t.from)!, 'photo')].filter(Boolean).join(' · ')}</small>
            </span>
            <Chevron to="right" />
          </button>
        </li>
      ))}
    </ul>
  )
}
