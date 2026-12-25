import { useSyncExternalStore } from 'react'

/** A value that lives outside of React, such as how far a load has come. When it changes, only what uses it is drawn again. */
export function makeStore<T>(value: T) {
  const listeners = new Set<() => void>()
  return {
    get: () => value,
    set: (next: T) => {
      if (next === value) return
      value = next
      listeners.forEach(tell => tell())
    },
    subscribe: (tell: () => void) => {
      listeners.add(tell)
      return () => { listeners.delete(tell) }
    },
  }
}

export const useStore = <T>({ subscribe, get }: ReturnType<typeof makeStore<T>>): T => useSyncExternalStore(subscribe, get)
