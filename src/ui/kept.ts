import { createContext, useCallback, useContext, useState } from 'react'

/** What someone unfolded or picked on one page, each by a name of its own. */
export type Kept = Map<string, unknown>

/** The app gives every page that is opened a new one, and the old one again to a page that someone comes back to. */
export const KeptHere = createContext<Kept>(new Map())

/**
 * Like `useState`, for what someone unfolded or picked on a page: a list, a day in a chart, a week. When they come back
 * to it from one of its days, it is as they left it, and so is its height. Otherwise it would be folded again, and they
 * would look at another part of it.
 */
export function useKept<T>(name: string, first: T): [T, (to: T) => void] {
  const kept = useContext(KeptHere)
  const read = () => ({ of: kept, value: kept.has(name) ? kept.get(name) as T : first })
  const [now, setNow] = useState(read)
  // The Day tab stays the same component when one of its days opens another. Each of the two pages has its own.
  const shown = now.of === kept ? now : read()
  if (shown !== now) setNow(shown)
  const keep = useCallback((to: T) => {
    kept.set(name, to)
    setNow({ of: kept, value: to })
  }, [kept, name])
  return [shown.value, keep]
}
