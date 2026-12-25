import { lazy, Suspense, type ComponentProps, type ReactNode } from 'react'
import { Rescue } from './Rescue'

const loadDataMap = () => import('../map/DataMap')
const loadDayMap = () => import('../map/DayMap')
const LazyDataMap = lazy(loadDataMap)
const LazyDayMap = lazy(loadDayMap)
export const loadMaps = () => Promise.all([loadDataMap(), loadDayMap()])

const says = (what: ReactNode) => <div className="map"><p className="map-message"><span>{what}</span></p></div>

/** Maps come in parts of their own. Until one is there its place says so, and when it fails the rest of the page stays. */
function Part({ children }: { children: ReactNode }) {
  return (
    <Rescue instead={says(<>The map could not be shown. <button className="text-button" onClick={() => location.reload()}>Open Traces again</button></>)}>
      <Suspense fallback={says('Opening the map…')}>{children}</Suspense>
    </Rescue>
  )
}

export const DayMap = (props: ComponentProps<typeof LazyDayMap>) => <Part><LazyDayMap {...props} /></Part>
export const DataMap = (props: ComponentProps<typeof LazyDataMap>) => <Part><LazyDataMap {...props} /></Part>
