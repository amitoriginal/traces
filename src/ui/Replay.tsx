import { useEffect, useState } from 'react'

const TICK_MS = 100

/** A time that can be moved by hand, or that runs to the end by itself. At its end everything is shown. */
export function useReplay(end: number, step: number) {
  const [minute, setMinute] = useState(end)
  const [playing, setPlaying] = useState(false)
  // Stops by itself at the end, so no timer keeps running in the background.
  const running = playing && minute < end
  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setMinute(m => Math.min(end, m + step)), TICK_MS)
    return () => clearInterval(timer)
  }, [running, end, step])
  const moveTo = (to: number) => {
    setPlaying(false)
    setMinute(to)
  }
  /** Goes on from here, or from the beginning once the end is reached. */
  const play = (beginning: number) => {
    if (running) return setPlaying(false)
    if (minute >= end) setMinute(Math.max(0, beginning))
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
