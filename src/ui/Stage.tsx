import { useEffectEvent, useLayoutEffect, useRef, type ReactNode } from 'react'

/**
 * A map over the full width, with glass controls floating on it. This is where glass looks like glass, because there is
 * something behind it. Without a map, the same parts simply stand below each other.
 */
export function Stage({ map, top, children }: { map?: ReactNode; top: ReactNode; children?: ReactNode }) {
  const stage = useRef<HTMLElement>(null)
  const controls = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLElement>(null)

  const [hasMap, hasPanel] = [Boolean(map), Boolean(children)]
  // The map's own buttons, scale and credits stay between the controls on top and the panel, however tall those are.
  const measure = useEffectEvent(() => {
    stage.current!.style.setProperty('--controls', `${controls.current!.offsetTop + controls.current!.offsetHeight}px`)
    stage.current!.style.setProperty('--panel', `${panel.current?.offsetHeight ?? 0}px`)
    // How far a title of more than one row moves everything down.
    stage.current!.style.setProperty('--down', `${Math.max(0, Math.round(stage.current!.getBoundingClientRect().top + scrollY))}px`)
  })
  // Right after every change, because the map is fitted next. With the height of the day before, a stop hid below a notice.
  useLayoutEffect(() => measure())
  useLayoutEffect(() => {
    const watcher = new ResizeObserver(() => measure())
    watcher.observe(controls.current!)
    if (panel.current) watcher.observe(panel.current)
    // The title gets a second row by itself when a new version is there.
    const title = stage.current!.previousElementSibling
    if (title) watcher.observe(title)
    return () => watcher.disconnect()
  }, [hasMap, hasPanel])

  return (
    <div ref={node => { stage.current = node }} className={hasMap ? 'stage' : 'stage plain'}>
      {/* Before the map, so a screen reader meets the date first, as the eye does. */}
      <div ref={controls} className="stage-top">{top}</div>
      {map}
      {hasPanel && <section ref={panel} className={hasMap ? 'stage-panel glass panel' : 'card'}>{children}</section>}
    </div>
  )
}
