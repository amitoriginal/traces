import { daysBetween } from '../data/dates'
import type { Model } from '../model'
import type { Trip } from '../stats/cities'
import { tripTitle, type DiaryDay } from '../stats/diary'
import { counted, formatTripDays } from './format'
import { Chevron } from './parts'

/** Trips as a list, each with its days and photos. */
export function TripRows({ trips, diary, model, onTrip }: { trips: Trip[]; diary: DiaryDay[]; model: Pick<Model, 'areas' | 'areaOfDay'>; onTrip: (trip: Trip) => void }) {
  const photos = (t: Trip) => diary.reduce((sum, d) => (d.day >= t.from && d.day <= t.to ? sum + d.photos : sum), 0)
  return (
    <ul className="list">
      {trips.map(t => (
        <li key={t.from}>
          <button className="plain-row split" onClick={() => onTrip(t)}>
            <span>
              <b>{tripTitle(t, model)}</b>
              <small className="small">{[formatTripDays(t), counted(daysBetween(t.from, t.to) + 1, 'day'), photos(t) && counted(photos(t), 'photo')].filter(Boolean).join(' · ')}</small>
            </span>
            <Chevron to="right" />
          </button>
        </li>
      ))}
    </ul>
  )
}
