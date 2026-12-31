import { createHash } from 'node:crypto'
import { cpSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join } from 'node:path'
import { expect, test as base, type Locator, type Page } from '@playwright/test'

/** The made-up files of someone in Amsterdam, up to 16 December 2026. */
export const FOLDER = 'test-data/Traces'
export const MORNING_AFTER = new Date('2026-12-17T10:00:00+01:00')

/** Copies the made-up files to `folder` and adds photos from seven earlier years. 2020 has none. */
export function withOldPhotos(folder: string) {
  cpSync(FOLDER, folder, { recursive: true })
  // Vienna, Madrid, Oslo, Rome and Dublin, so far apart that no circle on the Map covers another one.
  const cities = ['48.20820 | 16.37380', '40.41650 | -3.70256', '59.91273 | 10.74609', '41.89193 | 12.51133', '53.33306 | -6.24889']
  for (const [i, year] of [2018, 2019, 2021, 2022, 2023, 2024, 2025].entries()) {
    writeFileSync(join(folder, `photos-${year}.txt`), cities.slice(0, 1 + i % 5).map((city, k) => `${year}-0${k + 3}-12T12:00:00 | ${city}`).join('\n'))
  }
  return folder
}

/** The only other address that the app may ask, and only while streets are switched on. */
const STREETS = 'https://tiles.openfreemap.org/'

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' }

export type Website = Awaited<ReturnType<typeof makeWebsite>>

const checksum = (text: string) => createHash('sha256').update(text).digest('base64')

/** The website with the built app. It can have a newer version, and it can be out of reach, as without a connection. */
async function makeWebsite() {
  const PAGE = readFileSync('dist/index.html', 'utf8')
  const NEWER_PAGE = `${PAGE}<!-- newer -->`
  const { built } = JSON.parse(readFileSync('dist/version.json', 'utf8')) as { built: string }
  const LATER = '2030-01-01T12:00:00.000Z'
  let newer = false
  let half = false
  let again = false
  let looks = 0
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://localhost').pathname
    const name = path.endsWith('/') ? `${path}index.html` : path
    if (name === '/sw.js') looks++
    if (again && name !== '/sw.js') return request.socket.destroy()
    try {
      let body: string | Buffer = readFileSync(join('dist', decodeURIComponent(name)))
      // A new version differs in the moment it was built, in the page, and so in the list of its files.
      if (newer && name === '/version.json') body = JSON.stringify({ built: LATER })
      if (newer && name === '/sw.js') body = body.toString().replace(built, LATER).replace(checksum(PAGE), checksum(NEWER_PAGE))
      // No engine on a computer looks at certificates, as Safari on an iPhone does. One more word makes it take the program for a new one.
      if (again && name === '/sw.js') body = `${body.toString()}\n// again`
      // In the middle of a publish, the list of files is new and the page itself can still be the one from before.
      if (newer && !half && name === '/index.html') body = NEWER_PAGE
      response.writeHead(200, { 'content-type': TYPES[extname(name)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }).end(body)
    } catch {
      response.writeHead(404).end()
    }
  })
  const listen = () => new Promise<void>(done => { server.listen(0, done) })
  const port = () => (server.address() as AddressInfo).port
  await listen()
  // Browsers refuse some low ports, such as 6667, and some computers hand them out.
  while (port() < 10_100) {
    await new Promise(done => { server.close(done) })
    await listen()
  }
  return {
    url: `http://localhost:${port()}/`,
    /** How often a browser asked for a newer version. It also does so by itself, a moment after a page was loaded. */
    looks: () => looks,
    publishNewer: () => { [newer, half] = [true, false] },
    publishHalf: () => { [newer, half] = [true, true] },
    /** The same version as before, but the browser installs it once more, and the connection breaks right after. */
    publishAgain: () => { again = true },
    goAway: () => {
      server.close()
      server.closeAllConnections()
    },
  }
}

/** Whether the storage takes anything new, as when the phone is full. */
export const refuse = (page: Page, full: boolean) => page.evaluate(is => {
  const own = window as { full?: boolean; put?: typeof IDBObjectStore.prototype.put }
  own.full = is
  if (own.put) return
  const put = own.put = IDBObjectStore.prototype.put
  IDBObjectStore.prototype.put = function store(...what) {
    if (own.full) throw new DOMException('No room', 'QuotaExceededError')
    return put.apply(this, what)
  }
}, full)

/** The title of the page for a name. */
const NAMING = /^(Rename|Add a name)$/

type TabName = 'Day' | 'Diary' | 'Map' | 'Trends' | 'Data'
type DataPageName = 'Shortcuts' | 'Loaded files' | 'Names and notes' | 'Settings' | 'About Traces'

export type App = ReturnType<typeof makeApp>

/** What a person can do in the app. */
function makeApp(page: Page, website: Website) {
  const title = page.getByRole('heading', { level: 1 })
  const app = {
    title,
    /** What loading says, and not the words above the made-up person. */
    notice: page.locator('.notice:not(.welcome)'),
    /** A card by its title. */
    card: (name: string) => page.locator('.card').filter({ has: page.getByRole('heading', { name, exact: true }) }),
    /** A row that leads to a page, by what stands in it. */
    row: (text: string) => page.locator('.plain-row').filter({ hasText: text }).first(),
    button: (name: string) => page.getByRole('button', { name, exact: true }),
    open: async () => {
      await page.goto(website.url)
      await expect(title).toBeVisible()
    },
    /** Waits until the app has its copy for offline use. */
    keptOffline: () => page.evaluate(async () => { await navigator.serviceWorker.ready }),
    tab: async (name: TabName, shows: string | RegExp = name) => {
      await page.getByRole('navigation', { name: 'Screens' }).getByRole('button', { name, exact: true }).tap()
      await expect(title).toHaveText(shows)
    },
    /** The rows lie at the same spot once they are scrolled there, so a quick tap on the next one would count as a double tap. */
    dataPage: async (name: DataPageName) => {
      await app.tab('Data')
      await app.row(name).tap()
      await expect(title).toHaveText(name)
      await page.waitForTimeout(400)
    },
    load: async (folder = FOLDER) => {
      await app.tab('Data')
      const picker = page.waitForEvent('filechooser')
      await app.button('Load Traces folder').tap()
      await (await picker).setFiles(folder)
      await expect(app.notice).toContainText(/Read \d+ files?:|Nothing new\./, { timeout: 30_000 })
      await expect(page.locator('.tag')).toHaveCount(0)
    },
    writeNote: async (text: string) => {
      await app.tab('Day')
      await app.button('Add a note').tap()
      await page.locator('textarea').fill(text)
      await app.card('Notes').getByRole('button', { name: 'Save' }).tap()
      await expect(page.locator('.day-note')).toHaveText(text)
    },
    /** Opens the page for a name with a pencil or with "Name this place". A tap right after a page opened counts for the one before, and is ignored. */
    openName: async (button: Locator) => {
      await button.tap()
      await expect(title).toHaveText(NAMING)
      await page.waitForTimeout(400)
    },
    /** Gives something a name on that page, and a place its kind, and comes back from there. */
    giveName: async (button: Locator, name: string, kind?: string) => {
      await app.openName(button)
      await page.getByLabel(/^Name( of the trip)?$/).fill(name)
      if (kind !== undefined) await page.getByLabel('Kind of place').selectOption(kind)
      await app.button('Save').tap()
      await expect(title).not.toHaveText(NAMING)
    },
    /** Waits until the app has written down where someone is. It does so right after a page is drawn, and a check can reload before that. */
    noted: (what: string) => expect.poll(() => page.evaluate(() => localStorage.getItem('where-i-was'))).toContain(what),
    /** How far the page is scrolled. */
    scrolled: () => page.evaluate(() => Math.round(scrollY)),
    /** How far it was when something was tapped last. The browser may scroll a little to reach it. */
    scrolledAtTap: () => page.evaluate(() => Number(sessionStorage.getItem('scrolled-at-tap'))),
  }
  return app
}

interface Fixtures {
  website: Website
  /** Set to false to meet the welcome of a first visit. */
  welcomed: boolean
  /**
   * Whether maps are drawn. Without a graphics card, as on GitHub, Safari's engine needs most of its time for them. So only the
   * checks where a map matters do it. In the others the app says that the map could not be shown.
   */
  withMap: boolean
  /** Every other address that the page wanted something from. */
  asked: string[]
  app: App
}

export const test = base.extend<Fixtures>({
  welcomed: [true, { option: true }],
  withMap: [false, { option: true }],
  // oxlint-disable-next-line no-empty-pattern
  website: async ({}, provide) => {
    const website = await makeWebsite()
    await provide(website)
    website.goAway()
  },
  // oxlint-disable-next-line no-empty-pattern
  asked: async ({}, provide) => provide([]),
  app: async ({ page, website, welcomed, withMap, asked }, provide) => {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    await page.route(url => url.protocol.startsWith('http') && !url.href.startsWith(website.url), route => {
      asked.push(route.request().url())
      return route.abort()
    })
    await page.clock.setFixedTime(MORNING_AFTER)
    await page.addInitScript(isWelcomed => {
      if (isWelcomed) localStorage.setItem('welcomed', 'yes')
      addEventListener('click', () => sessionStorage.setItem('scrolled-at-tap', String(Math.round(scrollY))), true)
    }, welcomed)
    if (!withMap) {
      await page.addInitScript(() => {
        const { getContext } = HTMLCanvasElement.prototype
        const without = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
          return kind.startsWith('webgl') ? null : Reflect.apply(getContext, this, [kind, ...rest])
        }
        HTMLCanvasElement.prototype.getContext = without as typeof getContext
      })
    }
    await provide(makeApp(page, website))
    // Whatever a check is about, nothing may break on the way, and nothing may be sent anywhere else.
    expect(errors).toEqual([])
    expect(asked.filter(url => !url.startsWith(STREETS))).toEqual([])
  },
})

export { expect }
