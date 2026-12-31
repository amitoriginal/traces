import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, refuse, test } from './app'
import type { Locator, Page } from '@playwright/test'

const STREETS = 'https://tiles.openfreemap.org'
/** A street map of our own, small enough to answer here. */
const STYLE = {
  version: 8,
  sources: { openmaptiles: { type: 'vector', url: `${STREETS}/planet` } },
  layers: [{ id: 'land', type: 'background', paint: { 'background-color': '#dcead0' } }, { id: 'roads', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation' }],
}
const headers = { 'access-control-allow-origin': '*' }

// Safari's engine doesn't let a check answer for an address that a service worker is asked first.
test.use({ serviceWorkers: 'block', withMap: true })

/** A picture without the parts that `hidden` names. The security rule of the app blocks the style that Playwright would add for this. */
const pictureWithout = async (page: Page, hidden: string, clip: { x: number; y: number; width: number; height: number }) => {
  const sheet = await page.evaluateHandle(css => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(css)
    document.adoptedStyleSheets.push(sheet)
    return sheet
  }, `${hidden} { visibility: hidden !important }`)
  const picture = await page.screenshot({ clip, scale: 'css' })
  await sheet.evaluate(sheet => { document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => s !== sheet) })
  return `data:image/png;base64,${picture.toString('base64')}`
}

/** How many colors the map itself has, without the markers and panels on top. A map that is gone has only one. */
const colors = async (page: Page) => {
  const { x, y, width, height } = (await page.locator('.map-canvas').boundingBox())!
  const picture = await pictureWithout(page, '.stage > :not(.map), .maplibregl-marker, .maplibregl-control-container', { x, y: y + height * 0.3, width, height: height * 0.2 })
  return page.evaluate(async source => {
    const image = Object.assign(new Image(), { src: source })
    await image.decode()
    const pen = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d')!
    pen.drawImage(image, 0, 0)
    const { data } = pen.getImageData(0, 0, image.width, image.height)
    const seen = new Set<string>()
    for (let i = 0; i < data.length; i += 4) seen.add(data.slice(i, i + 3).join())
    return seen.size
  }, picture)
}

/** What the phone tells the page when someone puts the app away or comes back to it. */
const putAway = (page: Page, away: boolean) => page.evaluate(is => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => is })
  document.dispatchEvent(new Event('visibilitychange'))
}, away)

/** The size that someone chose for text, in pixels. 17 is the usual one, and 34 the largest that has to fit. */
const textSize = (page: Page, size: number) => page.evaluate(px => {
  const sheet = new CSSStyleSheet()
  sheet.replaceSync(`html { font-size: ${px}px !important }`)
  document.adoptedStyleSheets = [sheet]
}, size)

/** Answers for the street map as it does: its style, where its pieces are, and the pieces, which are empty here. */
const answerStreets = (page: Page, { style, piece = 0 }: { style?: Promise<void>; piece?: number } = {}) => page.route(`${STREETS}/**`, async route => {
  const { pathname } = new URL(route.request().url())
  if (pathname === '/styles/liberty') {
    await style
    return route.fulfill({ headers, json: STYLE })
  }
  if (pathname === '/planet') return route.fulfill({ headers, json: { tilejson: '3.0.0', tiles: [`${STREETS}/planet/{z}/{x}/{y}.pbf`], minzoom: 0, maxzoom: 14 } })
  await new Promise(done => { setTimeout(done, piece) })
  return route.fulfill({ headers, contentType: 'application/x-protobuf', body: '' })
})

test('the streets are dark in dark mode, and the map service is asked for the same as in light mode', async ({ app, page }) => {
  await answerStreets(page)
  const asked = new Set<string>()
  page.on('request', request => { if (request.url().includes('/styles/')) asked.add(request.url()) })
  await app.open()
  await app.load()
  /** How light the middle of the map is, from 0 to 255. */
  const light = async () => {
    const { x, y, width, height } = (await page.locator('.map-canvas').boundingBox())!
    const picture = await page.screenshot({ clip: { x: x + width * 0.1, y: y + height * 0.32, width: 4, height: 4 } })
    return page.evaluate(async source => {
      const image = Object.assign(new Image(), { src: source })
      await image.decode()
      const pen = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d')!
      pen.drawImage(image, 0, 0, 1, 1)
      return Math.max(...pen.getImageData(0, 0, 1, 1).data.slice(0, 3))
    }, `data:image/png;base64,${picture.toString('base64')}`)
  }
  for (const [colorScheme, least, most] of [['light', 200, 255], ['dark', 40, 90], ['light', 200, 255]] as const) {
    await page.emulateMedia({ colorScheme })
    await app.tab('Map')
    await expect(page.locator('.map.streets')).toBeVisible()
    await expect.poll(light, colorScheme).toBeGreaterThanOrEqual(least)
    await expect.poll(light, colorScheme).toBeLessThanOrEqual(most)
  }
  // On a light phone, the map is dark once Dark was chosen.
  await app.dataPage('Settings')
  await page.getByLabel('Light or dark', { exact: true }).selectOption('Dark')
  await app.tab('Map')
  await expect.poll(light).toBeLessThanOrEqual(90)

  // Someone can keep the map light. Then what stands on it is light too, and everything around it stays dark.
  const ground = (name: string) => page.locator(name).first().evaluate(element => getComputedStyle(element).getPropertyValue('--surface'))
  const dark = await ground('.glass')
  expect(await ground('.bubble')).toBe(dark)
  const staysLight = page.getByRole('switch', { name: 'Always keep the map light' })
  await app.dataPage('Settings')
  await staysLight.tap()
  await expect(staysLight).toBeChecked()
  await app.tab('Map')
  await expect.poll(light).toBeGreaterThanOrEqual(200)
  expect([await ground('.bubble'), await ground('.glass')]).toEqual(['#fff', dark])
  // Also after the app was closed, and without a dark one before it.
  let opened = 0
  page.on('request', request => { if (request.url().includes('/styles/')) opened++ })
  await page.reload()
  await expect(page.locator('.map.streets')).toBeVisible()
  await expect.poll(light).toBeGreaterThanOrEqual(200)
  expect(opened).toBe(1)
  await app.dataPage('Settings')
  await staysLight.tap()
  await app.tab('Map')
  await expect.poll(light).toBeLessThanOrEqual(90)
  expect([...asked]).toEqual([`${STREETS}/styles/liberty`])
})

for (const where of ['while someone looks', 'in the background']) {
  test(`the map opens again when the phone took its graphics away ${where} and didn’t give them back`, async ({ app, page }) => {
    await app.open()
    await app.load()
    await app.tab('Day')
    await expect(page.locator('.stop-marker').first()).toBeVisible()
    await expect.poll(() => colors(page)).toBeGreaterThan(2)
    const isAway = where === 'in the background'
    if (isAway) await putAway(page, true)
    // Safari's engine gets them back by itself, and Edge doesn't. In the background, nobody is given any.
    await page.evaluate(() => {
      const lose = document.querySelector<HTMLCanvasElement>('.map-canvas canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!
      const give = HTMLCanvasElement.prototype.getContext as (...what: unknown[]) => RenderingContext | null
      Object.assign(HTMLCanvasElement.prototype, { getContext(this: HTMLCanvasElement, ...what: unknown[]) { return document.hidden ? null : give.apply(this, what) } })
      lose.loseContext()
    })
    await expect(page.locator('.map-message')).toHaveText('Opening the map…')
    if (isAway) {
      // Longer than the map waits for its graphics.
      await page.waitForTimeout(4000)
      await putAway(page, false)
    }
    await expect(page.locator('.map-message')).toHaveCount(0, { timeout: 15_000 })
    await expect.poll(() => colors(page)).toBeGreaterThan(2)
    await expect(page.locator('.stop-marker').first()).toBeVisible()
  })
}

test('the map comes back when the phone took its graphics away while a day played', async ({ app, page }) => {
  await app.open()
  await app.load()
  await app.tab('Day')
  await expect(page.locator('.stop-marker').first()).toBeVisible()
  await app.button('Play the day').tap()
  await expect.poll(() => colors(page)).toBeGreaterThan(2)
  // Several times, because it depends on what is drawn in the moment without graphics.
  for (const gone of [30, 100, 300]) {
    if (await app.button('Play the day').count()) await app.button('Play the day').tap()
    await page.evaluate(async time => {
      const graphics = document.querySelector<HTMLCanvasElement>('.map-canvas canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!
      graphics.loseContext()
      await new Promise(done => { setTimeout(done, time) })
      graphics.restoreContext()
    }, gone)
    await expect(page.locator('.map-message')).toHaveCount(0)
    if (await app.button('Play the day').count()) await app.button('Play the day').tap()
    await expect.poll(() => colors(page), `after ${gone} ms without graphics`).toBeGreaterThan(2)
  }
  await expect(page.locator('.stop-marker').first()).toBeVisible()
  await expect(page.getByText('could not be shown')).toHaveCount(0)
})

test('with a connection that answers nothing, the own places show soon, and then it says what is missing', async ({ app, page }) => {
  await app.open()
  await app.load()
  await page.route(`${STREETS}/**`, () => {})
  await page.reload()
  await app.tab('Day')
  // The street map gets eight seconds to answer. Nobody has to look at an empty map for so long.
  await expect(page.locator('.stop-marker').first()).toBeVisible({ timeout: 7000 })
  await expect(page.locator('.map-notice')).toBeHidden()
  await expect(page.locator('.map-notice')).toContainText('No connection to the street map', { timeout: 15_000 })
  await expect(page.locator('.stop-marker').first()).toBeVisible()
})

test('says so when the street map comes without its streets', async ({ app, page }) => {
  await app.open()
  await app.load()
  await page.route(`${STREETS}/**`, route => (route.request().url().endsWith('/styles/liberty') ? route.fulfill({ headers, json: STYLE }) : route.abort()))
  await page.reload()
  await app.tab('Day')
  await expect(page.locator('.map-notice')).toContainText('No connection to the street map', { timeout: 15_000 })
  await expect(page.locator('.stop-marker').first()).toBeVisible()
})

test('the map is not built anew while nobody looks, although the phone turns dark for a picture of it', async ({ app, page }) => {
  await app.open()
  const map = page.locator('.map-canvas canvas')
  await expect(page.locator('.stop-marker').first()).toBeVisible()
  await map.evaluate(canvas => { canvas.dataset.first = 'yes' })
  /** Done once the page was told about it, as the app is. Safari's engine tells it later than it answers when asked. */
  const turn = async (colorScheme: 'light' | 'dark') => {
    const told = page.evaluate(scheme => new Promise<void>(done => {
      const query = matchMedia(`(prefers-color-scheme: ${scheme})`)
      Object.assign(window, { query })
      query.addEventListener('change', () => done(), { once: true })
    }), colorScheme)
    await page.emulateMedia({ colorScheme })
    await told
  }
  await putAway(page, true)
  await turn('dark')
  await turn('light')
  await putAway(page, false)
  // A new map would have taken its place by then.
  await page.waitForTimeout(700)
  await expect(map).toHaveAttribute('data-first', 'yes')
  // With someone looking, it follows.
  await turn('dark')
  await expect(map).not.toHaveAttribute('data-first', 'yes')
  await expect(page.locator('.stop-marker').first()).toBeVisible()
})

test('on every day the stops stand clear of the notice, and the calendar lies on top of it', async ({ app, page }) => {
  await app.open()
  await app.load()
  await app.tab('Day')
  await expect(page.locator('.map-notice')).toBeVisible()
  // Here the two meet, once the calendar has unfolded. On a day with fewer rows below the map, the notice stands lower.
  await page.locator('.day-title').tap()
  await page.waitForTimeout(400)
  const covered = await page.locator('.calendar').evaluate(calendar => [...calendar.querySelectorAll('button')].filter(day => {
    const { left, top, width, height } = day.getBoundingClientRect()
    return !calendar.contains(document.elementFromPoint(left + width / 2, top + height / 2))
  }).map(day => day.textContent))
  expect(covered).toEqual([])
  await page.locator('.day-title').tap()
  await expect(page.locator('.calendar')).toHaveCount(0)
  // Some days have more rows below the map than the one before, so the notice moves up with them.
  for (let day = 0; day < 9; day++) {
    // The map moves to the places of the next day.
    await page.waitForTimeout(250)
    const close = await page.evaluate(() => {
      const [top, notice] = ['.stage-top', '.map-notice'].map(part => document.querySelector(part)!.getBoundingClientRect())
      return [...document.querySelectorAll('.stop-marker b')].map(number => number.getBoundingClientRect()).filter(n => n.top < top!.bottom + 15 || n.bottom > notice!.top - 15).map(n => Math.round(n.top))
    })
    expect(close, await page.locator('.day-title').innerText()).toEqual([])
    await app.button('Earlier day').tap()
  }
})

test('with large text and no street map, no stop hides below the notice', async ({ app, page }) => {
  await app.open()
  await textSize(page, 34)
  await app.load()
  // The notice about the street map makes the map taller, a moment after it was opened. It depended on that moment.
  for (let time = 0; time < 5; time++) {
    await app.tab('Data')
    await app.tab('Day')
    await expect(page.locator('.map-notice')).toBeVisible()
    await page.waitForTimeout(600)
    const hidden = await page.evaluate(() => {
      const [top, notice] = ['.stage-top', '.map-notice'].map(part => document.querySelector(part)!.getBoundingClientRect())
      const stops = [...document.querySelectorAll('.stop-marker')].map(stop => stop.getBoundingClientRect())
      return [stops.length > 1, stops.filter(stop => stop.top < top!.bottom || stop.bottom > notice!.top).map(stop => Math.round(stop.top))]
    })
    expect(hidden).toEqual([true, []])
  }
})

test('streets that come late take over', async ({ app, page }) => {
  await app.open()
  await app.load()
  let answer = () => {}
  await answerStreets(page, { style: new Promise(done => { answer = done }) })
  await page.reload()
  await app.tab('Day')
  await expect(page.locator('.stop-marker').first()).toBeVisible()
  await expect(page.locator('.map.streets')).toHaveCount(0)
  answer()
  await expect(page.locator('.map.streets')).toBeVisible()
  await expect(page.locator('.stop-marker').first()).toBeVisible()
})

test('on a weak connection the streets stay, although their first piece takes nine seconds', async ({ app, page }) => {
  await app.open()
  await app.load()
  await answerStreets(page, { piece: 9000 })
  await page.reload()
  await app.tab('Day')
  await expect(page.locator('.map.streets')).toBeVisible()
  await page.waitForTimeout(10_000)
  await expect(page.locator('.map.streets')).toBeVisible()
  await expect(page.locator('.map-notice')).toHaveCount(0)
})

/** Waits until something on the map stands still. While the map moves, it can be drawn anew and is gone for a moment. */
const atRest = (page: Page, mark: Locator) => expect.poll(async () => {
  const before = await mark.boundingBox()
  await page.waitForTimeout(100)
  return before !== null && JSON.stringify(await mark.boundingBox()) === JSON.stringify(before)
}).toBe(true)

/** The numbers that hide below the notice or the panel, or behind the date. */
const hiddenNumbers = (page: Page) => page.evaluate(() => {
  const [top, ...below] = ['.stage-top', '.map-notice', '.stage-panel'].map(part => document.querySelector(part)?.getBoundingClientRect())
  const end = Math.min(...below.map(part => part?.top ?? Infinity))
  return [...document.querySelectorAll<HTMLElement>('.stop-marker')].filter(stop => stop.style.visibility !== 'hidden').map(stop => ({ name: stop.textContent, ...stop.getBoundingClientRect().toJSON() })).filter(stop => stop.top < top!.bottom || stop.bottom > end).map(stop => stop.name)
})

for (const size of [17, 34]) {
  test(`a number on the map of a day opens its place, which gets its name there, with text at ${size} px`, async ({ app, page }) => {
    await app.open()
    await textSize(page, size)
    await app.load()
    await app.tab('Day')
    const panel = page.locator('.stage-panel'), number = (n: number) => page.locator('.stop-marker').nth(n - 1)
    await number(1).tap()
    await expect(panel.locator('h2')).toHaveText('Canal flat')
    // With large text the panel begins below the tabs, so the page moves up a little.
    await expect.poll(() => page.evaluate(() => document.querySelector('.tabs')!.getBoundingClientRect().top - document.querySelector('.stage-panel h2')!.getBoundingClientRect().bottom)).toBeGreaterThan(0)
    await expect(panel).toContainText(/Home · \d+:\d+.*\sto\s/)
    await expect(number(1)).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(() => hiddenNumbers(page)).toEqual([])
    // A number is small, and a finger needs 44 px.
    await expect.poll(() => number(2).evaluate(stop => {
      const { x, y, width, height } = stop.getBoundingClientRect()
      return [[-21, 0], [21, 0], [0, -21], [0, 21]].every(([right, down]) => stop.contains(document.elementFromPoint(x + width / 2 + right!, y + height / 2 + down!)))
    })).toBe(true)
    await number(2).tap()
    await expect(panel.locator('h2')).toHaveText('Place in Amsterdam')
    await app.giveName(panel.getByRole('button', { name: 'Name this place' }), 'Bakery')
    // The place is still open under its new name, and the map shows the whole day beside it.
    await expect(panel.locator('h2')).toHaveText('Bakery')
    await expect(number(2)).toHaveAttribute('aria-pressed', 'true')
    await expect.poll(() => hiddenNumbers(page)).toEqual([])
    await expect(number(2)).toContainText('Bakery')
    await expect(page.locator('.story')).toContainText('Bakery')
    // A second tap closes it, and so does another day.
    await atRest(page, number(2))
    await number(2).tap()
    await expect(panel.locator('h2')).toHaveCount(0)
    await number(1).tap()
    await expect(panel.locator('h2')).toHaveCount(1)
    for (const step of ['Earlier day', 'Later day']) {
      await app.button(step).tap()
      await expect(panel.locator('h2')).toHaveCount(0)
    }
  })

  test(`a number on the map of a trip opens its place too, also after coming back, with text at ${size} px`, async ({ app, page }) => {
    await app.open()
    await textSize(page, size)
    await app.load()
    await app.tab('Diary')
    await app.button('Trips').tap()
    await page.locator('.plain-row').filter({ hasText: 'Berlin' }).first().tap()
    await page.locator('.stop-marker').first().tap()
    const place = page.locator('.stage-panel .trip-title').nth(1)
    await expect(place.locator('h2')).toHaveText('Place in Berlin')
    await expect(place).toContainText(/on (Dec 5|5 Dec)/)
    await expect(place.getByRole('button', { name: 'Name this place' })).toBeVisible()
    await page.locator('.day-row').last().tap()
    await expect(app.title).toHaveText('Day')
    const before = await app.scrolledAtTap()
    await page.goBack()
    await expect(place.locator('h2')).toHaveText('Place in Berlin')
    // At the very end of a page, whose height is no whole number, a browser rounds up at one time and down at another.
    const moved = async () => Math.abs(await app.scrolled() - before)
    await expect.poll(moved).toBeLessThanOrEqual(1)
    // Nothing moves the page a moment later either.
    await page.waitForTimeout(700)
    expect(await moved()).toBeLessThanOrEqual(1)
  })
}

test('a number opens all days at its place, on a day and on a trip, and Back leads to it again', async ({ app, page }, info) => {
  const folder = info.outputPath('Traces')
  mkdirSync(folder, { recursive: true })
  const saves = Array.from({ length: 16 }, (_, i) => i + 1).map(day => `2026-12-${String(day).padStart(2, '0')}T08:00:00 | ${[2, 11, 12].includes(day) ? '52.52 | 13.4 | Berlin' : '52.37 | 4.9 | Amsterdam'}`)
  // Two places with a single day each: one on the newest day, and one on the trip.
  writeFileSync(join(folder, 'places-2026-12.txt'), [...saves, '2026-12-12T15:00:00 | 52.5 | 13.45 | Berlin', '2026-12-16T15:00:00 | 52.35 | 4.85 | Amsterdam'].join('\n'))
  await app.open()
  await app.load(folder)
  const panel = page.locator('.stage-panel'), found = page.locator('.found'), all = panel.getByRole('button', { name: /^See all/ })
  /** Opens the number, follows it to all days there, and comes back. */
  const follow = async (from: 'Day' | 'Trip', city: string, days: number) => {
    const place = panel.locator('h2').last()
    await page.locator('.stop-marker').first().tap()
    await expect(place).toHaveText(`Place in ${city}`)
    await expect(all).toHaveText(`See all ${days} days here`)
    await all.tap()
    await expect(app.title).toHaveText('Diary')
    await expect(found.locator('h2')).toHaveText(`Place in ${city}`)
    await expect(found).toContainText(`${days}days`)
    await expect(page.locator('.day-row')).toHaveCount(days)
    const before = await app.scrolledAtTap()
    await page.goBack()
    await expect(app.title).toHaveText(from)
    await expect(place).toHaveText(`Place in ${city}`)
    await expect(all).toBeVisible()
    await expect.poll(async () => Math.abs(await app.scrolled() - before)).toBeLessThanOrEqual(1)
    // A single day is already open, so there is nothing to follow.
    await page.locator('.stop-marker').nth(1).tap()
    await expect(page.locator('.stop-marker').nth(1)).toHaveAttribute('aria-pressed', 'true')
    await expect(place).toHaveText(`Place in ${city}`)
    await expect(all).toHaveCount(0)
  }
  await app.tab('Day')
  await follow('Day', 'Amsterdam', 13)
  // After the trip, the place also says when someone was there before it. The day right before would be no news.
  await page.locator('.stop-marker').first().tap()
  await expect(page.locator('.stop-marker').first()).toHaveAttribute('aria-pressed', 'true')
  await expect(all).toHaveText('See all 13 days here')
  await expect(panel).not.toContainText('Last here')
  for (const day of [15, 14, 13]) {
    await app.button('Earlier day').tap()
    await expect(page.locator('.day-title')).toContainText(`${day}`)
    await page.waitForTimeout(400)
  }
  await page.locator('.stop-marker').first().tap()
  await expect(panel).toContainText(/Last here 3 days before, on (Dec 10|10 Dec)/)
  await app.tab('Diary')
  await app.button('Trips').tap()
  await app.row('Berlin').tap()
  await expect(app.title).toHaveText('Trip')
  await follow('Trip', 'Berlin', 3)
  // On a trip, it counts from its first day.
  await page.locator('.stop-marker').first().tap()
  await expect(panel).toContainText(/Last here 9 days before, on (Dec 2|2 Dec)/)
  // The way back ends at the list of trips, where it began.
  await page.goBack()
  await expect(app.title).toHaveText('Diary')
  await expect(found).toHaveCount(0)
  await expect(app.button('Trips')).toHaveAttribute('aria-pressed', 'true')
})

/** Where the dots of photos are on the screen: the middle of each group of points in their color, from left to right. */
const photoDots = async (page: Page) => {
  const { x, y, width, height } = (await page.locator('.map-canvas').boundingBox())!
  // The glass bends and colors what lies behind it, so only the free part of the map is read.
  const [top, bottom] = await page.evaluate(() => [
    Math.max(...[...document.querySelectorAll('.head, .stage-top')].map(part => part.getBoundingClientRect().bottom)),
    Math.min(...[...document.querySelectorAll('.map-notice, .stage-panel, .tabs')].map(part => part.getBoundingClientRect().top)),
  ])
  const from = Math.max(0, y, top!), until = Math.min(y + height, bottom!)
  const picture = await pictureWithout(page, '.maplibregl-marker, .maplibregl-control-container', { x, y: from, width, height: until - from })
  const found = await page.evaluate(async source => {
    const image = Object.assign(new Image(), { src: source })
    await image.decode()
    const pen = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d')!
    pen.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--photos')
    pen.fillRect(0, 0, 1, 1)
    const color = pen.getImageData(0, 0, 1, 1).data
    pen.drawImage(image, 0, 0)
    const { data } = pen.getImageData(0, 0, image.width, image.height)
    const groups: { x: number; y: number; points: number }[] = []
    for (let i = 0; i < data.length; i += 4) {
      if ([0, 1, 2].some(k => Math.abs(data[i + k]! - color[k]!) > 12)) continue
      const [px, py] = [(i / 4) % image.width, Math.floor(i / 4 / image.width)]
      const group = groups.find(g => Math.hypot(g.x - px, g.y - py) < 12)
      if (!group) groups.push({ x: px, y: py, points: 1 })
      else Object.assign(group, { x: group.x + (px - group.x) / (group.points + 1), y: group.y + (py - group.y) / (group.points + 1), points: group.points + 1 })
    }
    return groups.filter(g => g.points > 20)
  }, picture)
  return found.map(g => ({ x: g.x + x, y: g.y + from })).sort((a, b) => a.x - b.x)
}

/** The dots once the map has come to rest, as many as there should be. */
const dotsAtRest = async (page: Page, count: number) => {
  let dots: { x: number; y: number }[] = []
  await expect.poll(async () => {
    const before = JSON.stringify(dots)
    dots = await photoDots(page)
    return dots.length === count && JSON.stringify(dots) === before
  }, { intervals: [200] }).toBe(true)
  return dots
}

for (const size of [17, 34]) {
  test(`a photo on the map opens its place, which gets its name there, also on a day with nothing but photos, with text at ${size} px`, async ({ app, page }, info) => {
    const folder = info.outputPath('Traces')
    mkdirSync(folder, { recursive: true })
    const park = '52.37000 | 4.90000'
    writeFileSync(join(folder, 'photos-2026.txt'), [`2026-12-02T10:00:00 | ${park}`, `2026-12-15T10:00:00 | ${park}`, `2026-12-15T10:20:00 | ${park}`, '2026-12-15T12:00:00 | 52.37000 | 4.95000'].join('\n'))
    await app.open()
    await textSize(page, size)
    await app.load(folder)
    await app.tab('Day')
    const panel = page.locator('.stage-panel'), place = panel.locator('h2')
    const tapDot = async (n: number, count = 2) => {
      // This close to the last tap, one right after it is taken for the second of a double tap.
      await page.waitForTimeout(400)
      // With large text, the page has moved up to the name of the last place.
      await page.evaluate(() => scrollTo(0, 0))
      const { x, y } = (await dotsAtRest(page, count))[n]!
      await page.touchscreen.tap(x, y)
    }
    await tapDot(0)
    await expect(place).toHaveText(/^Place (in|near) /)
    await expect(panel).toContainText(/\d+:00.*\sto\s.*:20.* · 2 photos/)
    await expect(panel).toContainText(/Last here 13 days before/)
    await expect(panel.getByRole('button', { name: 'See all 2 days here' })).toBeVisible()
    await app.giveName(panel.getByRole('button', { name: 'Name this place' }), 'Park')
    // The place is still open under its new name, and the map still shows both.
    await expect(place).toHaveText('Park')
    await expect(page.locator('.story')).toContainText('Park')
    await tapDot(1)
    await expect(panel).toContainText('1 photo')
    await expect(place).not.toHaveText('Park')
    // A second tap closes it.
    await tapDot(1)
    await expect(place).toHaveCount(0)
    await tapDot(0)
    await expect(place).toHaveText('Park')
    await panel.getByRole('button', { name: 'See all 2 days here' }).tap()
    await expect(app.title).toHaveText('Diary')
    await page.goBack()
    await expect(place).toHaveText('Park')
  })
}

test('photos at a place with a number open that place, and the one nearest to the finger wins', async ({ app, page }, info) => {
  const folder = info.outputPath('Traces')
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'places-2026-12.txt'), ['2026-12-15T08:00:00 | 52.37 | 4.9 | Amsterdam', '2026-12-15T12:00:00 | 52.37 | 5 | Amsterdam'].join('\n'))
  // One photo right beside the first number, at another place, and one so near to the second number that it is the same place.
  writeFileSync(join(folder, 'photos-2026.txt'), ['2026-12-15T09:00:00 | 52.37 | 4.909', '2026-12-15T12:10:00 | 52.371 | 5'].join('\n'))
  await app.open()
  await app.load(folder)
  await app.tab('Day')
  const [first, second] = [page.locator('.stop-marker').first(), page.locator('.stop-marker').nth(1)], panel = page.locator('.stage-panel')
  const [beside] = await dotsAtRest(page, 2)
  const number = (await first.locator('b').boundingBox())!
  // The number's own area for a finger reaches over the photo.
  expect(beside!.x - number.x - number.width).toBeGreaterThan(8)
  expect(beside!.x - number.x - number.width).toBeLessThan(30)
  await page.touchscreen.tap(beside!.x - 4, beside!.y)
  await expect(panel).toContainText('1 photo')
  await expect(first).toHaveAttribute('aria-pressed', 'false')
  await page.waitForTimeout(400)
  await atRest(page, first)
  await first.locator('b').tap()
  await expect(first).toHaveAttribute('aria-pressed', 'true')
  await expect(panel).not.toContainText('photo')
  // The place with both says when it was saved, and how many photos there are.
  await second.locator('b').tap()
  await expect(second).toHaveAttribute('aria-pressed', 'true')
  await expect(panel).toContainText('1 photo')
})

test('photos of several places that lie on each other come apart first', async ({ app, page }, info) => {
  const folder = info.outputPath('Traces')
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'photos-2026.txt'), ['2026-12-15T09:00:00 | 52.37 | 4.9', '2026-12-15T09:30:00 | 52.37 | 4.904', '2026-12-15T12:00:00 | 52.37 | 5.3'].join('\n'))
  await app.open()
  await app.load(folder)
  await app.tab('Day')
  const place = page.locator('.stage-panel h2')
  const [both] = await dotsAtRest(page, 2)
  await page.touchscreen.tap(both!.x, both!.y)
  const [left, right] = await dotsAtRest(page, 2)
  expect(right!.x - left!.x).toBeGreaterThan(100)
  await expect(place).toHaveCount(0)
  await page.touchscreen.tap(right!.x, right!.y)
  await expect(page.locator('.stage-panel')).toContainText(/:30.* · 1 photo/)
  // The map stays as close as it is, so they stay apart.
  const [one, other] = await dotsAtRest(page, 2)
  expect(other!.x - one!.x).toBeGreaterThan(100)
})

test('photos that lie on each other as close as the tilted street map goes open with the second tap', async ({ app, page }, info) => {
  const folder = info.outputPath('Traces')
  mkdirSync(folder, { recursive: true })
  await answerStreets(page)
  // The last two are 2 meters apart, but only one of them is less than 200 meters from the first, so they are two places.
  writeFileSync(join(folder, 'photos-2026.txt'), ['2026-12-15T09:00:00 | 52.37 | 4.9', '2026-12-15T10:00:00 | 52.371787 | 4.9', '2026-12-15T11:00:00 | 52.371806 | 4.9'].join('\n'))
  await app.open()
  await app.load(folder)
  await app.tab('Day')
  await expect(app.button('Switch to 2D')).toBeVisible()
  const place = page.locator('.stage-panel h2')
  const upper = async () => (await photoDots(page)).sort((a, b) => a.y - b.y)[0]!
  await dotsAtRest(page, 2)
  const first = await upper()
  await page.touchscreen.tap(first.x, first.y)
  await dotsAtRest(page, 1)
  await expect(place).toHaveCount(0)
  const second = await upper()
  await page.touchscreen.tap(second.x, second.y)
  await expect(place).toHaveCount(1)
  await expect(page.locator('.stage-panel')).toContainText('1 photo')
})

test('a photo on the map of a trip opens its place, and it is still open on the way back', async ({ app, page }, info) => {
  const folder = info.outputPath('Traces')
  mkdirSync(folder, { recursive: true })
  const home = Array.from({ length: 16 }, (_, i) => i + 1).filter(day => day !== 11 && day !== 12).map(day => `2026-12-${String(day).padStart(2, '0')}T08:00:00 | 52.37 | 4.9 | Amsterdam`)
  writeFileSync(join(folder, 'places-2026-12.txt'), home.join('\n'))
  writeFileSync(join(folder, 'photos-2026.txt'), ['2026-12-11T09:00:00 | 52.52 | 13.4', '2026-12-12T09:00:00 | 52.52 | 13.4', '2026-12-12T15:00:00 | 52.52 | 13.5'].join('\n'))
  await app.open()
  await app.load(folder)
  await app.tab('Diary')
  await app.button('Trips').tap()
  await app.row('Berlin').tap()
  await expect(app.title).toHaveText('Trip')
  const place = page.locator('.stage-panel .trip-title').nth(1)
  const [left] = await dotsAtRest(page, 2)
  await page.touchscreen.tap(left!.x, left!.y)
  await expect(place).toContainText(/on (Dec 11|11 Dec) and .* on (Dec 12|12 Dec) · 2 photos/)
  await page.locator('.day-row').last().tap()
  await expect(app.title).toHaveText('Day')
  await expect(page.locator('.stage-panel h2')).toHaveCount(0)
  await page.goBack()
  await expect(app.title).toHaveText('Trip')
  await expect(place).toContainText('2 photos')
})

test('of two numbers next to each other, the one nearest to the finger opens', async ({ app, page }, info) => {
  const folder = info.outputPath('Traces')
  mkdirSync(folder, { recursive: true })
  // The third place lies a tenth of the way from the first one to the second. That puts it just next to the first one.
  const saves = [['08:00', 4.9], ['10:00', 4.95], ['12:00', 4.905]].map(([time, lon]) => `2026-12-15T${time}:00 | 52.37 | ${lon} | Amsterdam`)
  writeFileSync(join(folder, 'places-2026-12.txt'), saves.join('\n'))
  await app.open()
  await app.load(folder)
  await app.tab('Day')
  const first = page.locator('.stop-marker').first(), third = page.locator('.stop-marker').nth(2)
  const both = async () => [(await first.boundingBox())!, (await third.boundingBox())!] as const
  const tapBetween = async (share: number) => {
    // This close to the last tap, one right after it is taken for the second of a double tap.
    await page.waitForTimeout(450)
    // The map makes room for what opens below it, and can still be on its way.
    await atRest(page, first)
    const [a, b] = await both()
    const gap = b.x - a.x - a.width
    expect(gap).toBeGreaterThan(0)
    expect(gap).toBeLessThan(22)
    await page.touchscreen.tap(a.x + a.width + gap * share, a.y + a.height / 2)
  }
  await tapBetween(0.2)
  await expect(first).toHaveAttribute('aria-pressed', 'true')
  await tapBetween(0.8)
  await expect(third).toHaveAttribute('aria-pressed', 'true')
  // A keyboard has no finger. It opens the one it is on, however soon after another one.
  await page.waitForTimeout(450)
  for (const number of [first, third]) {
    await number.focus()
    await page.keyboard.press('Enter')
    await expect(number).toHaveAttribute('aria-pressed', 'true')
  }
})

test('a number is still open on the way back from another day, and the slider stands where it was', async ({ app, page }, info) => {
  const folder = info.outputPath('Traces')
  mkdirSync(folder, { recursive: true })
  for (const year of [2025, 2026]) {
    const saves = [['15T08:00', 52.37], ['15T12:00', 52.34], ['16T08:00', 52.37]].map(([time, lat]) => `${year}-12-${time}:00 | ${lat} | 4.9 | Amsterdam`)
    writeFileSync(join(folder, `places-${year}-12.txt`), saves.join('\n'))
  }
  await app.open()
  await app.load(folder)
  await app.tab('Day')
  // The newest day brings up what happened on today's date, and any other day what happened on its own.
  await app.button('Earlier day').tap()
  const day = page.locator('.day-title'), number = page.locator('.stop-marker').nth(1), place = page.locator('.stage-panel h2')
  await expect(day).toContainText('2026')
  await number.tap()
  await expect(number).toHaveAttribute('aria-pressed', 'true')
  const time = page.locator('.scrub output')
  await page.getByLabel('Time of day').fill('900')
  const before = await time.innerText()
  await page.locator('.year-row').tap()
  await expect(day).toContainText('2025')
  await expect(time).toHaveText('Whole day')
  // The same place was visited on that day too, but nobody opened it there.
  await expect(place).toHaveCount(0)
  await page.goBack()
  await expect(day).toContainText('2026')
  await expect(number).toHaveAttribute('aria-pressed', 'true')
  await expect(place).toHaveCount(1)
  await expect(time).toHaveText(before)
})

test('what is open below the map fits what is chosen in the list', async ({ app, page }) => {
  await app.open()
  await app.load()
  await app.tab('Day')
  const panel = page.locator('.stage-panel'), story = page.locator('.story')
  const row = (name: string) => story.locator('.plain-row').filter({ hasText: name }).first()
  await page.locator('.stop-marker').first().tap()
  await expect(panel.locator('h2')).toHaveText('Canal flat')
  await row('Canal flat').tap()
  await expect(panel).not.toContainText('Whole day')
  await expect(panel.locator('h2')).toHaveText('Canal flat')
  await row('Place in Amsterdam').tap()
  await expect(panel.locator('h2')).toHaveCount(0)
})

test('a number that stands for several places brings them apart, and then each of them opens', async ({ app, page }) => {
  await app.open()
  await app.load()
  await app.tab('Day')
  const title = page.locator('.day-title'), group = page.locator('.stop-marker.group')
  // On this day, two places lie next to each other.
  while (!/11/.test(await title.innerText())) await app.button('Earlier day').tap()
  await expect(group).toHaveCount(1)
  await group.tap()
  await expect(page.locator('.stage-panel h2')).toHaveCount(0)
  await expect(group).toHaveCount(0)
  const second = page.locator('.stop-marker').nth(1)
  await atRest(page, second)
  await second.tap()
  await expect(page.locator('.stage-panel h2')).toHaveText('Place in Amsterdam')
  // The map stays as close as it is, so they stay apart.
  await atRest(page, second)
  await expect(group).toHaveCount(0)
  await expect(second).toHaveAttribute('aria-pressed', 'true')
})

/** From something on the map down to the notice or the panel. Below zero, it hides there. No number while it is drawn anew. */
const roomBelow = async (page: Page, mark: Locator) => {
  const end = await page.evaluate(() => Math.min(...['.map-notice', '.stage-panel'].map(part => document.querySelector(part)?.getBoundingClientRect().top ?? Infinity)))
  const box = await mark.boundingBox()
  return box ? end - box.y - box.height : NaN
}

/** Pulls the map down until something on it stands just above the notice or the panel. Held a moment, or the map glides on. */
const pullDown = async (page: Page, mark: Locator) => {
  await atRest(page, mark)
  const down = await roomBelow(page, mark) - 10
  await page.mouse.move(40, 260)
  await page.mouse.down()
  await page.mouse.move(40, 260 + down, { steps: 10 })
  await page.waitForTimeout(250)
  await page.mouse.up()
  await atRest(page, mark)
}

test('on the Map, the way back from the page for a name leads to the same part of the map, with the place open', async ({ app, page }) => {
  await app.open()
  await app.load()
  await app.tab('Map')
  // The list leads to a city. Its single places are circles of their own.
  await page.locator('.card .list .plain-row').first().tap()
  const circle = page.locator('.bubble[aria-label^="Canal flat"]'), panel = page.locator('.stage-panel')
  await expect(circle).toBeVisible()
  await pullDown(page, circle)
  // A smaller circle covers its middle.
  await circle.tap({ position: { x: 32, y: 58 } })
  await expect(circle).toHaveAttribute('aria-pressed', 'true')
  await atRest(page, circle)
  await expect.poll(() => roomBelow(page, circle)).toBeGreaterThan(0)
  await atRest(page, circle)
  const before = (await circle.boundingBox())!
  await app.openName(panel.getByRole('button', { name: 'Rename' }))
  await app.button('Back').tap()
  await expect(circle).toHaveAttribute('aria-pressed', 'true')
  await expect(panel.locator('h2')).toHaveText('Canal flat')
  await atRest(page, circle)
  // On a busy computer, the circles can be drawn anew right now, and then this one is nowhere for a moment.
  await expect(async () => {
    const after = (await circle.boundingBox())!
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(3)
  }).toPass({ timeout: 5000 })
})

test('on the Map, the way back from the page for a name moves nothing, also when the open place was moved out of sight', async ({ app, page }) => {
  await app.open()
  await app.load()
  await app.tab('Map')
  await page.locator('.card .list .plain-row').first().tap()
  const circle = page.locator('.bubble[aria-label^="Canal flat"]'), panel = page.locator('.stage-panel')
  await expect(circle).toBeVisible()
  await atRest(page, circle)
  await circle.tap({ position: { x: 32, y: 58 } })
  await expect(circle).toHaveAttribute('aria-pressed', 'true')
  await atRest(page, circle)
  for (let i = 0; i < 2; i++) {
    await page.mouse.move(380, 200)
    await page.mouse.down()
    await page.mouse.move(20, 200, { steps: 10 })
    // Held still first, so the map does not go on by itself.
    await page.waitForTimeout(250)
    await page.mouse.up()
  }
  await expect(circle).toHaveCount(0)
  await app.openName(panel.getByRole('button', { name: 'Rename' }))
  await app.button('Back').tap()
  await expect(panel.locator('h2')).toHaveText('Canal flat')
  // That nothing moves can only be waited for. The outlines alone take a second and a half to appear.
  await page.waitForTimeout(6000)
  await expect(circle).toHaveCount(0)
})

test('on the Map, a place that is opened again comes into sight again', async ({ app, page }) => {
  await app.open()
  await app.load()
  await app.tab('Map')
  const circle = page.locator('.bubble').first(), panel = page.locator('.stage-panel')
  const tap = async (shows: number) => {
    // The second tap of a double tap is ignored.
    await page.waitForTimeout(450)
    await circle.tap()
    await expect(panel.locator('h2')).toHaveCount(shows)
    await atRest(page, circle)
  }
  await tap(1)
  await tap(0)
  // Nothing covers the lower part of the map now. What opens there covers this circle.
  await pullDown(page, circle)
  await tap(1)
  await expect.poll(() => roomBelow(page, circle)).toBeGreaterThan(0)
})

test('without a box, nothing stands where the map fades out', async ({ app, page }, info) => {
  const folder = info.outputPath('Traces')
  mkdirSync(folder, { recursive: true })
  // From far north to far south, so the map is fitted by its height. The 48 places between them are more than it shows at once,
  // which it doesn't say.
  const ends = [[69.65, 18.96, 'Tromsø'], [59.91, 10.75, 'Oslo'], [38.12, 13.36, 'Palermo']] as const
  const saves = ends.flatMap(([lat, lon, city], i) => [0, 1].map(week => `2026-12-${week}${i + 1}T08:00:00 | ${lat} | ${lon} | ${city}`))
  const between = Array.from({ length: 48 }, (_, i) => `2026-12-0${1 + i % 9}T${10 + Math.floor(i / 9)}:00:00 | ${42 + 2 * Math.floor(i / 6)} | ${4 + 4 * (i % 6)} |`)
  writeFileSync(join(folder, 'places-2026-12.txt'), [...saves, ...between].join('\n'))
  await app.open()
  await app.load(folder)
  await app.tab('Map')
  const south = page.locator('.bubble[aria-label^="Palermo"]')
  await expect(south).toBeVisible()
  await atRest(page, south)
  await expect(page.locator('.bubble')).toHaveCount(40)
  await expect(page.locator('.stage-panel')).toHaveCount(0)
  const faint = await page.evaluate(() => {
    const full = document.querySelector('.stage')!.getBoundingClientRect().bottom - 64
    const marks = [...document.querySelectorAll('.maplibregl-ctrl-scale, .maplibregl-ctrl-attrib, .bubble, .bubble span')].filter(mark => mark.getClientRects().length)
    return { marks: marks.length, faint: marks.filter(mark => mark.getBoundingClientRect().bottom > full + 1).map(mark => mark.className || mark.textContent) }
  })
  expect(faint.marks).toBeGreaterThan(3)
  expect(faint.faint).toEqual([])
})

test('one tap gives a place a name that another one has already, with its kind', async ({ app, page }, info) => {
  const folder = info.outputPath('Traces')
  mkdirSync(folder, { recursive: true })
  // Three places on one day. The second is 300 m from the first, which can be the same place saved less exactly.
  const saves = [['08:00', 52.37, 4.9], ['12:00', 52.3727, 4.9], ['15:00', 52.34, 4.87]].map(([time, lat, lon]) => `2026-12-16T${time}:00 | ${lat} | ${lon} | Amsterdam`)
  writeFileSync(join(folder, 'places-2026-12.txt'), saves.join('\n'))
  await app.open()
  await app.load(folder)
  await app.tab('Day')
  const rows = page.locator('.story li'), form = page.locator('.name-form'), known = form.getByRole('group', { name: 'Used for other places' })
  await app.giveName(rows.nth(2).getByRole('button', { name: 'Name this place' }), 'Rowing club', 'sport')
  await app.openName(rows.nth(1).getByRole('button', { name: 'Name this place' }))
  await known.getByRole('button', { name: 'Rowing club' }).tap()
  await expect(app.title).toHaveText('Day')
  await expect(rows.nth(1)).toContainText('Rowing club')
  await expect(rows.nth(1)).toContainText('Sport')
  // Now a pencil beside the name is enough. It says what it does only to a screen reader.
  const pencil = rows.nth(1).getByRole('button', { name: 'Rename' })
  await expect(pencil).toHaveText('')
  const [name, button] = [await rows.nth(1).locator('.plain-row').boundingBox(), await pencil.boundingBox()]
  expect(button!.x).toBeGreaterThanOrEqual(name!.x + name!.width)
  // Who renames a place has a name in mind, so none of the others is offered.
  await app.openName(pencil)
  await expect(form.getByLabel('Name', { exact: true })).toHaveValue('Rowing club')
  await expect(known).toHaveCount(0)
  await page.reload()
  await expect(rows.nth(1)).toContainText('Rowing club')
})

test('a place on the Map stays open when a tapped name joins it with one nearby', async ({ app, page }, info) => {
  const folder = info.outputPath('Traces')
  mkdirSync(folder, { recursive: true })
  // The second place is 300 m from the first, so the same name makes them one.
  const saves = [['14T08:00', 52.37], ['15T08:00', 52.37], ['16T08:00', 52.3727]].map(([time, lat]) => `2026-12-${time}:00 | ${lat} | 4.9 | Amsterdam`)
  writeFileSync(join(folder, 'places-2026-12.txt'), saves.join('\n'))
  await app.open()
  await app.load(folder)
  await app.tab('Map')
  await page.locator('.card .list .plain-row').first().tap()
  const panel = page.locator('.stage-panel'), rows = page.locator('.card .list .plain-row')
  await expect(rows).toHaveCount(2)
  await rows.first().tap()
  await app.giveName(panel.getByRole('button', { name: 'Name this place' }), 'Canal house')
  await expect(panel.locator('h2')).toHaveText('Canal house')
  await rows.last().tap()
  await expect(panel.locator('h2')).toHaveText('Place in Amsterdam')
  await app.openName(panel.getByRole('button', { name: 'Name this place' }))
  await app.button('Canal house').tap()
  await expect(rows).toHaveCount(1)
  await expect(panel.locator('h2')).toHaveText('Canal house')
  await expect(panel.getByRole('button', { name: 'See all 3 days here' })).toBeVisible()
  // A new name is for both, so the place stays open under it.
  await app.giveName(panel.getByRole('button', { name: 'Rename' }), 'Boathouse')
  await expect(panel.locator('h2')).toHaveText('Boathouse')
  await expect(rows).toHaveCount(1)
  // They weren't the same after all. The one with fewer saves was named by mistake.
  await app.openName(panel.getByRole('button', { name: 'Rename' }))
  await expect(page.locator('.name-form')).toContainText('2 places close together share this name.')
  await refuse(page, true)
  await app.button('Separate').tap()
  await expect(page.getByRole('status').filter({ hasText: 'could not be stored' })).toBeVisible()
  await expect(app.title).toHaveText('Rename')
  await refuse(page, false)
  await app.button('Separate').tap()
  await expect(rows).toHaveCount(2)
  await expect(panel.locator('h2')).toHaveText('Place in Amsterdam')
  await expect(rows.first()).toContainText('Boathouse')
})

test('the second tap of a double tap on a name does nothing to the page below it', async ({ app, page }, info) => {
  const folder = info.outputPath('Traces')
  mkdirSync(folder, { recursive: true })
  const saves = [['08:00', 52.37], ['12:00', 52.39], ['15:00', 52.35], ['18:00', 52.33]].map(([time, lat]) => `2026-12-16T${time}:00 | ${lat} | 4.9 | Amsterdam`)
  writeFileSync(join(folder, 'places-2026-12.txt'), saves.join('\n'))
  await app.open()
  await app.load(folder)
  await app.tab('Day')
  const rows = page.locator('.story li'), form = page.locator('.name-form'), known = form.getByRole('button', { name: 'Rowing club' })
  await app.giveName(rows.nth(0).getByRole('button', { name: 'Name this place' }), 'Rowing club')
  await app.openName(rows.nth(1).getByRole('button', { name: 'Name this place' }))
  const { x, y, width, height } = (await known.boundingBox())!
  const [left, top] = [x + width / 2, y + height / 2]
  await page.touchscreen.tap(left, top)
  await expect(form).toHaveCount(0)
  // Whatever stands there now, a tap right after the first one was not meant for it.
  const reached = await page.evaluate(([x, y]) => {
    let count = 0
    const root = document.getElementById('root')!
    const heard = () => { count++ }
    root.addEventListener('click', heard, true)
    document.elementFromPoint(x!, y!)!.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x!, clientY: y! }))
    root.removeEventListener('click', heard, true)
    return count
  }, [left, top])
  expect(reached).toBe(0)
  await expect(form).toHaveCount(0)
  // A moment later, taps count there again.
  await page.waitForTimeout(400)
  await app.openName(rows.nth(2).getByRole('button', { name: 'Name this place' }))
  await expect(known).toBeVisible()
})

test('once someone moved the map of a day, it stays there, also after a name, and only the open number comes into sight', async ({ app, page }) => {
  await app.open()
  await app.load()
  await app.tab('Day')
  const [first, second] = [page.locator('.stop-marker').first(), page.locator('.stop-marker').nth(1)], panel = page.locator('.stage-panel')
  await pullDown(page, first)
  await expect.poll(() => roomBelow(page, second)).toBeLessThan(0)
  await first.tap()
  await expect(first).toHaveAttribute('aria-pressed', 'true')
  const isLeft = async () => {
    await expect.poll(() => roomBelow(page, first)).toBeGreaterThan(0)
    await atRest(page, first)
    expect(await roomBelow(page, second)).toBeLessThan(0)
    return (await first.boundingBox())!
  }
  const before = await isLeft()
  await app.giveName(panel.getByRole('button', { name: 'Rename' }), 'Harbor flat')
  await expect(panel.locator('h2')).toHaveText('Harbor flat')
  const after = await isLeft()
  expect(Math.abs(after.y - before.y)).toBeLessThan(3)
})

test('a place that the list led to stays where it is when its number is tapped', async ({ app, page }) => {
  await app.open()
  await app.load()
  await app.tab('Day')
  const [first, second] = [page.locator('.stop-marker').first(), page.locator('.stop-marker').nth(1)]
  const apart = async () => {
    const [a, b] = [(await first.boundingBox())!, (await second.boundingBox())!]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  await atRest(page, second)
  const before = await apart()
  await page.locator('.story .plain-row').filter({ hasText: 'Place in Amsterdam' }).first().tap()
  // The map comes closer, so the two numbers move away from each other.
  await expect.poll(apart).toBeGreaterThan(before * 2)
  await atRest(page, second)
  await second.tap()
  await expect(second).toHaveAttribute('aria-pressed', 'true')
  await atRest(page, second)
  expect(await apart()).toBeGreaterThan(before * 2)
})
