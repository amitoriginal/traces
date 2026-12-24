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
  const [value, setValue] = useState(() => (kept.has(name) ? kept.get(name) as T : first))
  const keep = useCallback((to: T) => {
    kept.set(name, to)
    setValue(() => to)
  }, [kept, name])
  return [value, keep]
}
