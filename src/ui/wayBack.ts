import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'

/** The way back to a page is known again within this time, or something went wrong with it. In milliseconds. */
const SETTLES = 600
/** Two taps on Back within this time are one double tap. In other apps, a page slides in for about as long. */
const DOUBLE_TAP = 350

/** What the app says about itself, so someone can get back to where they were. */
interface App<T> {
  /** Where someone is right now, with everything it takes to show it again. */
  now: () => T
  goTo: (place: T) => void
  /** Closes the page that is open, for a way back that nobody remembers, such as after the app was loaded again. */
  up: () => void
}

export interface WayBack<T> {
  /** Opens a page on top of this one. `below` is what lies under it, when that isn't what is shown now. */
  open: (change: () => void, below?: T) => void
  /** Leaves an opened page, like a swipe from the left edge. */
  back: () => void
  /** Goes to a first page, such as a tab. Nothing lies below it, so a swipe over its map leads nowhere by accident. */
  home: (change: () => void) => void
  /** Drops what was shown before, because it is gone. A step back then only closes the page that is open. */
  forget: () => void
  stop: () => void
}

/**
 * A swipe from the left edge leads back in every iPhone app. In one on the Home Screen it follows the browser's history,
 * so every page that is opened from another one gets an entry there, and the back button of a browser works as well.
 *
 * An entry holds nothing but its number. What was shown stays in memory, because it can name a day or a place, and a
 * browser may write its history down.
 */
export function makeWayBack<T>(app: App<T>, browser: Pick<Window, 'history' | 'addEventListener' | 'removeEventListener' | 'setTimeout' | 'clearTimeout'> = window): WayBack<T> {
  const { history } = browser
  const numberOf = (state: unknown) => Number((state as { at?: number } | null)?.at) || 0
  /** What was shown at each entry when it was left. */
  const left: (T | undefined)[] = []
  let at = numberOf(history.state)
  /** What the browser was asked for and hasn't done yet: one step back, or the way to the first entry. */
  let asked: 'back' | 'home' | undefined
  let timer: number | undefined
  /** Whether Back was tapped a moment ago. */
  let tapped = false
  /** Pages that were opened while the browser was still on its way to the first entry. */
  let waiting: (() => void)[] = []
  history.scrollRestoration = 'manual'
  if (!at) history.replaceState({ at }, '')

  const done = () => {
    browser.clearTimeout(timer)
    asked = undefined
    const pages = waiting
    waiting = []
    for (const open of pages) open()
  }
  const ask = (what: 'back' | 'home') => {
    asked = what
    browser.clearTimeout(timer)
    // Never deaf for good, even if the answer doesn't come.
    timer = browser.setTimeout(done, SETTLES)
  }
  const moved = (event: PopStateEvent) => {
    const to = numberOf(event.state)
    if (asked === 'home') {
      // A step back was still on its way when a tab was tapped, so the first entry isn't reached yet.
      if (to) return history.go(-to)
      return done()
    }
    done()
    left[at] = app.now()
    at = to
    const place = left[at]
    if (place) app.goTo(place)
    else app.up()
  }
  browser.addEventListener('popstate', moved)

  const open = (change: () => void, below?: T) => {
    // The next entry would land in the wrong place while the browser is still on its way.
    if (asked === 'home') return void waiting.push(() => open(change, below))
    // This page is being left, so nothing opens from it any more.
    if (asked) return
    left[at] = below ?? app.now()
    // Whatever could be reached by going forward is gone now.
    left.length = ++at
    history.pushState({ at }, '')
    change()
  }
  return {
    open,
    back: () => {
      // The page below has its own Back button at the same place, so a double tap would skip that page.
      if (asked || tapped) return
      tapped = true
      browser.setTimeout(() => { tapped = false }, DOUBLE_TAP)
      if (!at) return app.up()
      ask('back')
      history.back()
    },
    home: change => {
      // A page that still waits belongs to the tab that is being left.
      waiting = []
      // With a step back still on its way, the rest follows once that is done. Both at once could lead out of the app.
      const isLeaving = asked === 'back'
      if (at) ask('home')
      if (at && !isLeaving) history.go(-at)
      at = 0
      left.length = 0
      change()
    },
    forget: () => { left.length = 0 },
    stop: () => browser.removeEventListener('popstate', moved),
  }
}

/** The same for a screen. It always asks the newest version of it. */
export function useWayBack<T>(app: App<T>): Omit<WayBack<T>, 'stop'> {
  const latest = useRef(app)
  const way = useRef<WayBack<T>>(undefined)
  useLayoutEffect(() => { latest.current = app })
  useEffect(() => {
    const made = makeWayBack<T>({ now: () => latest.current.now(), goTo: place => latest.current.goTo(place), up: () => latest.current.up() })
    way.current = made
    return made.stop
  }, [])
  return useMemo(() => ({ open: (change, below) => way.current!.open(change, below), back: () => way.current!.back(), home: change => way.current!.home(change), forget: () => way.current!.forget() }), [])
}
