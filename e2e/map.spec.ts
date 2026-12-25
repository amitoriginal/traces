import { expect, test } from './app'
import type { Page } from '@playwright/test'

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

/** How many colors the map itself has, without the markers and panels on top. A map that is gone has only one. */
const colors = async (page: Page) => {
  const { x, y, width, height } = (await page.locator('.map-canvas').boundingBox())!
  const picture = await page.screenshot({ clip: { x, y: y + height * 0.3, width, height: height * 0.2 }, style: '.stage > :not(.map), .maplibregl-marker, .maplibregl-control-container { visibility: hidden !important }' })
  return page.evaluate(async source => {
    const image = Object.assign(new Image(), { src: source })
    await image.decode()
    const pen = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d')!
    pen.drawImage(image, 0, 0)
    const { data } = pen.getImageData(0, 0, image.width, image.height)
    const seen = new Set<string>()
    for (let i = 0; i < data.length; i += 4) seen.add(data.slice(i, i + 3).join())
    return seen.size
  }, `data:image/png;base64,${picture.toString('base64')}`)
}

/** What the phone tells the page when someone puts the app away or comes back to it. */
const putAway = (page: Page, away: boolean) => page.evaluate(is => {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => is })
  document.dispatchEvent(new Event('visibilitychange'))
}, away)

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
  await page.evaluate(() => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync('html { font-size: 34px !important }')
    document.adoptedStyleSheets = [sheet]
  })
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
