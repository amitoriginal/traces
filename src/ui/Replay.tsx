import { useEffect, useState } from 'react'
import { useKept } from './kept'

const TICK_MS = 100

/**
 * A time that can be moved by hand, or that runs to the end by itself. At its end everything is shown. Another day or trip (`of`)
 * starts afresh. Whoever comes back to one from another page finds the time where they left it.
 */
export function useReplay(of: string, end: number, step: number) {
  const [kept, keep] = useKept('time of the replay', { of, minute: end })
  const [playing, setPlaying] = useState(false)
  const [shown, setShown] = useState(of)
  if (shown !== of) {
    setShown(of)
    setPlaying(false)
    if (kept.of !== of) keep({ of, minute: end })
  }
  const minute = kept.of === of ? Math.min(kept.minute, end) : end
  // Stops by itself at the end, so no timer keeps running in the background.
  const running = playing && minute < end
  useEffect(() => {
    if (!running) return
    const timer = setTimeout(() => keep({ of, minute: Math.min(end, minute + step) }), TICK_MS)
    return () => clearTimeout(timer)
  }, [running, of, end, step, minute, keep])
  const moveTo = (to: number) => {
    setPlaying(false)
    keep({ of, minute: to })
  }
  /** Goes on from here, or from the beginning once the end is reached. */
  const play = (beginning: number) => {
    if (running) return setPlaying(false)
    if (minute >= end) keep({ of, minute: Math.max(0, beginning) })
    setPlaying(true)
  }
  return { minute, running, end, moveTo, play }
}

export function Replay({ replay, beginning, what, say }: {
  replay: ReturnType<typeof useReplay>
  /** The first minute with something to see. */
  beginning: number
  /** What is played: a day or a trip. */
  what: 'day' | 'trip'
  say: (minute: number) => string
}) {
  const { minute, running, end, moveTo, play } = replay
  const shown = minute < end ? say(minute) : what === 'day' ? 'Whole day' : 'Whole trip'
  return (
    <div className="scrub">
      <button onClick={() => play(beginning)} aria-label={running ? 'Pause' : `Play the ${what}`}>
        <svg width="20" height="20" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true"><path d={running ? 'M4 3h3.500v12H4zM10.500 3H14v12h-3.500z' : 'M5 2.800v12.400L15 9z'} /></svg>
      </button>
      <input type="range" min={0} max={end} step={5} value={minute} onChange={e => moveTo(Number(e.target.value))} aria-label={what === 'day' ? 'Time of day' : 'Time of the trip'} aria-valuetext={shown} />
      {/* The slider already says it. Read out by itself, it would never stop talking while a day plays. */}
      <output aria-live="off">{shown}</output>
    </div>
  )
}
