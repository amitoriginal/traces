import { useState, type ReactNode } from 'react'
import { setSetting, useSetting } from '../data/settings'
import type { BaseMap } from './useBaseMap'

/** What the map service learns. It stands next to the switch for streets, and where a map offers to turn them on. */
export const STREETS_NOTE = 'Streets come from OpenFreeMap, a free map service. It receives the areas you look at, your IP address and the address of this app. Your steps, photos, calendar and exact places are never sent.'

/** `children` lie on the map, below its buttons and messages. */
export function MapFrame({ base, children }: { base: BaseMap; children?: ReactNode }) {
  const { box, theme, message, streets, unavailable, retry } = base
  const wanted = useSetting('streets')
  const flat = useSetting('flat')
  const [asking, setAsking] = useState(false)
  return (
    <div className={streets ? 'map streets' : 'map'}>
      {/* What stands on a light map needs light colors too. An attribute, because the map library adds classes of its own. */}
      <div ref={box} className="map-canvas" data-look={theme.dark ? undefined : 'light'} />
      {children}
      {message && <p className="map-message">{message}</p>}
      <div className="map-buttons">
        {wanted === false && !asking && <button className="glass" onClick={() => setAsking(true)}>Show streets</button>}
        {streets && <button className="glass round" onClick={() => setSetting('flat', !flat)} aria-label={flat ? 'Switch to 3D' : 'Switch to 2D'}>{flat ? '3D' : '2D'}</button>}
      </div>
      {asking && (
        <div className="map-question glass panel" role="dialog" aria-label="Show streets">
          <p tabIndex={-1} ref={node => node?.focus({ preventScroll: true })}>{STREETS_NOTE}</p>
          <div>
            <button className="button main" onClick={() => { setAsking(false); void setSetting('streets', true) }}>Turn on</button>
            <button className="button" onClick={() => setAsking(false)}>Not now</button>
          </div>
        </div>
      )}
      {unavailable && !asking && <p className="map-notice glass panel"><span>No connection to the street map. Your own places still show.</span><button className="text-button" onClick={retry}>Try again</button></p>}
    </div>
  )
}
