import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeWayBack } from '../src/ui/wayBack'

/** A browser's history as an iPhone has it: going back takes a moment, and says so afterwards. */
function madeUpBrowser(before: unknown[] = []) {
  const entries: unknown[] = [...before, null]
  let at = before.length
  let listener: ((event: { state: unknown }) => void) | undefined
  const go = (steps: number) => setTimeout(() => {
    if (!entries.hasOwnProperty(at + steps)) return
    at += steps
    listener?.({ state: entries[at] })
  }, 20)
  const history = {
    get state() { return entries[at] },
    scrollRestoration: 'auto',
    replaceState: (state: unknown) => { entries[at] = state },
    pushState: (state: unknown) => { entries.length = ++at; entries[at] = state },
    go,
    back: () => go(-1),
  }
  return {
    window: { history, addEventListener: (_: string, l: typeof listener) => { listener = l }, removeEventListener: () => { listener = undefined }, setTimeout, clearTimeout } as unknown as Window,
    swipe: async (steps = -1) => { go(steps); await vi.advanceTimersByTimeAsync(30) },
    entries, at: () => at,
  }
}

/** An app that is nothing but the name of its page. */
function start(browser = madeUpBrowser(), first = 'Day') {
  let page = first
  const way = makeWayBack<string>({ now: () => page, goTo: place => { page = place }, up: () => { page = `above ${page}` } }, browser.window)
  return { browser, way, page: () => page, step: (to: string) => { page = to }, open: (to: string, below?: string) => way.open(() => { page = to }, below), home: (to: string) => way.home(() => { page = to }) }
}

beforeEach(() => { vi.useFakeTimers() })

describe('the way back', () => {
  it('leads through every opened page, and forward again', async () => {
    const app = start()
    app.open('Diary')
    app.open('Trip')
    app.open('Day of the trip')
    await app.browser.swipe()
    expect(app.page()).toBe('Trip')
    app.way.back()
    await vi.advanceTimersByTimeAsync(30)
    expect(app.page()).toBe('Diary')
    await app.browser.swipe()
    expect(app.page()).toBe('Day')
    await app.browser.swipe(2)
    expect(app.page()).toBe('Trip')
  })

  it('closes several pages at once, where what they were about is done', async () => {
    const app = start()
    app.open('Places')
    app.open('Map with a pin')
    app.open('Times')
    app.way.close(3)
    // Nothing opens from a page that is being left, and a second tap doesn't lead further.
    app.open('Map with a pin')
    app.way.close(3)
    await vi.advanceTimersByTimeAsync(400)
    expect([app.page(), app.browser.at()]).toEqual(['Day', 0])
    // The browser still has an entry for each of them, but a swipe forward leads into none.
    for (const steps of [1, 3]) {
      await app.browser.swipe(steps)
      await vi.advanceTimersByTimeAsync(30)
      expect([steps, app.page(), app.browser.at()]).toEqual([steps, 'Day', 0])
    }
    app.open('Trip')
    await app.browser.swipe()
    expect([app.page(), app.browser.at()]).toEqual(['Day', 0])
    // Whoever loaded the app again meanwhile has nothing left to go back to, so the page only closes.
    app.step('Times')
    app.way.close(2)
    expect([app.page(), app.browser.at()]).toEqual(['above Times', 0])
  })

  it('still knows the pages below the ones that are done', async () => {
    const app = start()
    app.open('Trip')
    app.open('Day of the trip')
    app.open('Places')
    app.open('Times')
    app.way.close(2)
    await vi.advanceTimersByTimeAsync(400)
    expect(app.page()).toBe('Day of the trip')
    await app.browser.swipe()
    expect(app.page()).toBe('Trip')
    await app.browser.swipe(1)
    expect(app.page()).toBe('Day of the trip')
    await app.browser.swipe(1)
    await vi.advanceTimersByTimeAsync(30)
    expect([app.page(), app.browser.at()]).toEqual(['Day of the trip', 2])
  })

  it('reaches the first page when a tab is tapped while pages are being closed', async () => {
    const app = start()
    app.open('Places')
    app.open('Times')
    app.way.close(2)
    app.home('Map')
    await vi.advanceTimersByTimeAsync(700)
    expect([app.page(), app.browser.at()]).toEqual(['Map', 0])
    app.open('Day')
    await app.browser.swipe()
    expect([app.page(), app.browser.at()]).toEqual(['Map', 0])
  })

  it('finds a page again as it was left, also after a step to the next one', async () => {
    const app = start()
    app.open('Trip')
    app.step('The trip after it')
    await app.browser.swipe()
    expect(app.page()).toBe('Day')
    await app.browser.swipe(1)
    expect(app.page()).toBe('The trip after it')
  })

  it('writes nothing but numbers into the browser\'s history', () => {
    const app = start()
    app.open('Diary, days at 48.2082, 16.3738')
    app.open('Trip')
    expect(app.browser.entries).toEqual([{ at: 0 }, { at: 1 }, { at: 2 }])
  })

  it('ends at a first page, also when another one is opened right after', async () => {
    const app = start()
    app.open('Trip')
    app.open('Day of the trip')
    app.home('Map')
    expect(app.page()).toBe('Map')
    app.open('Name places')
    // The browser is still on its way to the first entry, so the page waits for a moment.
    await vi.advanceTimersByTimeAsync(30)
    expect([app.page(), app.browser.at()]).toEqual(['Name places', 1])
    await app.browser.swipe()
    expect([app.page(), app.browser.at()]).toEqual(['Map', 0])
    // Nothing lies below a first page.
    await app.browser.swipe()
    expect(app.page()).toBe('Map')
    // And going forward finds nothing of what was open before the tab.
    app.open('Trip')
    app.open('Day of the trip')
    app.home('Data')
    await vi.advanceTimersByTimeAsync(30)
    await app.browser.swipe(1)
    await vi.advanceTimersByTimeAsync(30)
    expect([app.page(), app.browser.at()]).toEqual(['Data', 0])
  })

  it('takes one step for a double tap on Back, however quick the browser is', async () => {
    // The browser answers after 20 milliseconds here, and then the page below has a Back button of its own.
    for (const apart of [0, 10, 60, 150, 300]) {
      const app = start()
      app.open('Year')
      app.open('Trip')
      app.way.back()
      await vi.advanceTimersByTimeAsync(apart)
      app.way.back()
      await vi.advanceTimersByTimeAsync(400)
      expect([apart, app.page(), app.browser.at()]).toEqual([apart, 'Year', 1])
      app.way.back()
      await vi.advanceTimersByTimeAsync(400)
      expect(app.page()).toBe('Day')
    }
  })

  it('reaches the first page when a tab is tapped while a step back is on its way, and never leaves the app', async () => {
    for (const opened of [['Trip'], ['Year', 'Trip'], ['Year', 'Trip', 'Day']]) {
      const app = start(madeUpBrowser(['another website']))
      for (const page of opened) app.open(page)
      app.way.back()
      app.home('Map')
      await vi.advanceTimersByTimeAsync(700)
      expect([app.page(), app.browser.at(), app.browser.entries[1]]).toEqual(['Map', 1, { at: 0 }])
      // From there, everything goes on as usual.
      app.open('Day')
      await app.browser.swipe()
      expect([app.page(), app.browser.at()]).toEqual(['Map', 1])
    }
  })

  it('opens nothing from a page that is being left', async () => {
    const app = start()
    app.open('Trip')
    app.way.back()
    app.open('Day of the trip')
    await vi.advanceTimersByTimeAsync(30)
    expect([app.page(), app.browser.at()]).toEqual(['Day', 0])
    app.open('Year')
    expect([app.page(), app.browser.at()]).toEqual(['Year', 1])
  })

  it('only closes the page that is open once everything before it was forgotten', async () => {
    const app = start()
    app.open('Diary of 2025')
    app.open('About')
    app.way.forget()
    await app.browser.swipe()
    expect([app.page(), app.browser.at()]).toEqual(['above About', 1])
    // From there on, the way back works as always.
    app.open('Settings')
    await app.browser.swipe()
    expect(app.page()).toBe('above About')
  })

  it('hears the next tap on Back even if the browser never answered the last one', async () => {
    const browser = madeUpBrowser()
    const app = start(browser)
    app.open('Trip')
    const { go } = browser.window.history
    browser.window.history.go = () => {}
    app.way.back()
    await vi.advanceTimersByTimeAsync(700)
    browser.window.history.go = go
    app.way.back()
    await vi.advanceTimersByTimeAsync(30)
    expect(app.page()).toBe('Day')
  })

  it('forgets a page that still waited when another tab is tapped', async () => {
    const app = start()
    app.open('Trip')
    app.home('Diary')
    app.open('Another trip')
    app.home('Map')
    await vi.advanceTimersByTimeAsync(700)
    expect([app.page(), app.browser.at()]).toEqual(['Map', 0])
  })

  it('opens two pages on top of each other right after a tab', async () => {
    const app = start()
    app.open('Day of the trip')
    app.home('Trip of the year')
    app.open('Trip of the year', 'Diary')
    app.open('Trip of the year', 'Year')
    await vi.advanceTimersByTimeAsync(30)
    expect([app.page(), app.browser.at()]).toEqual(['Trip of the year', 2])
    await app.browser.swipe()
    expect(app.page()).toBe('Year')
    await app.browser.swipe()
    expect(app.page()).toBe('Diary')
  })

  it('has nothing further on once a page was opened', async () => {
    const app = start()
    app.open('Year')
    app.open('Trip')
    await app.browser.swipe(-2)
    app.open('Guide')
    await app.browser.swipe()
    await app.browser.swipe(1)
    expect(app.page()).toBe('Guide')
    app.open('Day')
    expect(app.browser.entries).toHaveLength(3)
  })

  it('goes on when the browser never answers', async () => {
    const browser = madeUpBrowser()
    const app = start(browser)
    app.open('Trip')
    browser.window.history.go = () => {}
    app.home('Map')
    app.open('Name places')
    expect(app.page()).toBe('Map')
    await vi.advanceTimersByTimeAsync(700)
    expect(app.page()).toBe('Name places')
  })

  it('can put another page below than the one that is shown', async () => {
    const app = start()
    app.open('Trip', 'Diary')
    await app.browser.swipe()
    expect(app.page()).toBe('Diary')
  })

  it('closes the page that is open when the app was loaded again in between', async () => {
    const browser = madeUpBrowser()
    start(browser).open('Trip')
    const again = start(browser, 'Trip')
    again.way.back()
    await vi.advanceTimersByTimeAsync(400)
    expect([again.page(), browser.at()]).toEqual(['above Trip', 0])
    // With nothing below, the button on the page still works.
    again.way.back()
    expect(again.page()).toBe('above above Trip')
  })
})
