import type { Map as MapView } from 'maplibre-gl'
import { useCallback, useEffect, useRef } from 'react'
import { covered, hasSize, type Position } from './useBaseMap'

/**
 * A pin in the middle of what is free of a map. The map moves under it, and `read` tells what it points at.
 *
 * That only changes when the map is moved. With more lines in the panel the free part gets smaller, and with large text the
 * whole map gets taller. Then the pin finds its new middle and the map follows, or it would point somewhere else by itself.
 */
export function usePin(view: MapView | undefined) {
  const pin = useRef<HTMLDivElement>(null)
  /** How far below the middle of the map it stands. */
  const below = useRef(0)
  const at = useRef<Position>(undefined)

  const read = useCallback((view: MapView): Position => {
    const map = view.getContainer()
    const { lat, lng } = view.unproject([map.clientWidth / 2, map.clientHeight / 2 + below.current])
    return (at.current = { lat, lon: lng })
  }, [])

  useEffect(() => {
    if (!view || !pin.current) return
    const settle = () => {
      const { top, bottom } = covered(view.getContainer())
      below.current = (top - bottom) / 2
      if (pin.current) pin.current.style.top = `calc(50% + ${below.current}px)`
    }
    const follow = () => {
      if (!hasSize(view)) return
      settle()
      if (at.current) view.easeTo({ center: [at.current.lon, at.current.lat], offset: [0, below.current], duration: 0 })
    }
    settle()
    view.on('movestart', settle)
    view.on('resize', follow)
    return () => {
      view.off('movestart', settle)
      view.off('resize', follow)
    }
  }, [view])

  return { pin, read }
}
