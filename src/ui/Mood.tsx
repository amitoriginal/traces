import { useRef, useState } from 'react'
import { setMood } from '../data/db'
import { MOOD_NAMES, MOODS } from '../data/entries'
import type { DayKey, DayNote, Mood } from '../data/types'
import { countMoods } from '../stats/diary'
import { useCloseOutside } from './closeOutside'
import { ignoreSecondTap } from './doubleTap'
import { formatCount } from './format'
import { NotStored } from './NameForm'

/** Each mood has a mouth of its own, so nobody has to tell the colors apart. */
const MOUTHS: Record<Mood, string> = {
  great: 'M7.2 13.2h9.6c-.35 2.9-2.3 4.6-4.8 4.6s-4.45-1.7-4.8-4.6z',
  good: 'M7.8 14.2c1.1 1.55 2.55 2.3 4.2 2.3s3.1-.75 4.2-2.3',
  okay: 'M8.2 15.3h7.6',
  low: 'M8.4 16c1-.8 2.2-1.15 3.6-1.15s2.6.35 3.6 1.15',
  bad: 'M7.8 17.6c.7-2.5 2.3-3.7 4.2-3.7s3.5 1.2 4.2 3.7',
}

/** The class that gives something the color of a mood. The styles have the colors, all in one place. */
export const moodColor = (mood?: Mood) => (mood ? `mood-${mood}` : undefined)

/** A mood as a small face. Without one it is blank and gray. No word stands next to it, so `named` tells its name to a
 * screen reader, where nothing around it does. */
export function Face({ mood, gray = false, named = false }: { mood?: Mood; gray?: boolean; named?: boolean }) {
  return (
    <svg className={['face', !gray && moodColor(mood)].filter(Boolean).join(' ')} viewBox="0 0 24 24" {...(named && mood ? { role: 'img', 'aria-label': `Mood: ${MOOD_NAMES[mood]}` } : { 'aria-hidden': true })}>
      <circle cx="12" cy="12" r="10.8" />
      <path className="eyes" d={mood ? 'M8.7 9.6v.8M15.3 9.6v.8' : 'M8.7 10.6v.8M15.3 10.6v.8'} />
      {mood && <path className={mood === 'great' ? 'mouth full' : 'mouth'} d={MOUTHS[mood]} />}
    </svg>
  )
}

/** The faces to choose from, and a blank one to take a mood away again. */
function Faces({ mood, onPick, onClose }: { mood?: Mood; onPick: (mood?: Mood) => void; onClose: (byKey: boolean) => void }) {
  const group = useRef<HTMLDivElement>(null)
  useCloseOutside(group, onClose)
  return (
    <div ref={group} className="faces" role="group" aria-label="Mood">
      {[...(mood ? [undefined] : []), ...MOODS].map(one => (
        <button key={one ?? 'none'} autoFocus={one === (mood ?? MOODS[0])} aria-label={one ? MOOD_NAMES[one] : 'No mood'} aria-pressed={one === mood} onClick={() => onPick(one)}><Face mood={one} /></button>
      ))}
    </div>
  )
}

/** How a day was, as one face, which is blank until someone says it. A tap on it shows all of them, and one more saves.
 * It stands at the end of a card's head. Its look says what it is for, so no word stands next to it. */
export function MoodPicker({ day, mood }: { day: DayKey; mood?: Mood }) {
  // The pressed button makes room for others each time, so one of those takes the focus. Not after a tap somewhere else.
  const [is, setIs] = useState<'closed' | 'open' | 'closed again'>('closed')
  const [failed, setFailed] = useState(false)
  const pick = async (picked?: Mood) => {
    ignoreSecondTap()
    setIs('closed again')
    setFailed(false)
    if (picked === mood) return
    try {
      await setMood(day, picked)
    } catch (error) {
      console.error('The mood could not be stored', error)
      setFailed(true)
    }
  }
  return (
    <>
      {/* A box of its own, because a tap on what shares it with the open faces wouldn't close them. */}
      <div className="mood">
        {is === 'open' ? <Faces mood={mood} onPick={picked => void pick(picked)} onClose={byKey => setIs(byKey ? 'closed again' : 'closed')} /> : (
          <div className="faces">
            <button autoFocus={is === 'closed again'} aria-expanded={false} aria-label={mood ? `Mood: ${MOOD_NAMES[mood]}. Change` : 'Add a mood'} onClick={() => { ignoreSecondTap(); setIs('open') }}><Face mood={mood} /></button>
          </div>
        )}
      </div>
      {failed && <NotStored />}
    </>
  )
}

/** How many of the days had each mood, as a bar and in numbers. Nothing at all while no day has one. With `onPick`, a mood can be chosen. */
export function MoodSummary({ days, picked, onPick }: { days: Pick<DayNote, 'mood'>[]; picked?: Mood; onPick?: (mood: Mood) => void }) {
  const counts = countMoods(days)
  if (!counts.some(c => c.count)) return null
  return (
    <>
      <div className="mood-bar" aria-hidden="true">{counts.map(({ mood, count }) => count > 0 && <i key={mood} className={moodColor(mood)} style={{ flexGrow: count }} />)}</div>
      <ul className="mood-counts">
        {counts.map(({ mood, count }) => {
          const what = <><Face mood={mood} gray={!count} named /> <span className={count ? undefined : 'none'}>{formatCount(count)}</span></>
          return <li key={mood}>{onPick ? <button disabled={!count} aria-pressed={mood === picked} onClick={() => onPick(mood)}>{what}</button> : what}</li>
        })}
      </ul>
    </>
  )
}
