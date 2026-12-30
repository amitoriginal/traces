import { useState } from 'react'
import { nameSpot, separateSpot } from '../data/db'
import { namesNear, type Spot } from '../stats/spots'
import { counted } from './format'
import { NameForm, NotStored } from './NameForm'

/**
 * The name and the kind of a single place. Where one name joined places close together, it counts for all of them, and they
 * can be taken apart again. So a wrong tap on a name can be undone at any time.
 */
export function SpotForm({ spot, spots, onDone }: {
  spot: Spot
  /** All places, for the names they have. */
  spots: Map<string, Spot>
  onDone: () => void
}) {
  const [failed, setFailed] = useState(false)
  const separate = async () => {
    try {
      await separateSpot(spot)
      onDone()
    } catch (error) {
      console.error('The places could not be separated', error)
      setFailed(true)
    }
  }
  return (
    <>
      <NameForm current={spot.named ? spot.name : ''} currentKind={spot.picked} withKind known={namesNear(spots, spot)} onSave={(name, kind) => nameSpot(spot, name, kind)} onDone={onDone} />
      {spot.pieces && (
        <div className="split trip-title">
          <span className="small">{counted(spot.pieces.length, 'place')} close together share this name.</span>
          <button type="button" className="text-button" onClick={separate}>Separate</button>
        </div>
      )}
      {failed && <NotStored />}
    </>
  )
}
