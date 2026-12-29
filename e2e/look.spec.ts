import type { Page } from '@playwright/test'
import { expect, test } from './app'

/** What someone sees: the ground of the page, the color for the edge of the screen, and how the phone's own menus look. */
const seen = (page: Page) => page.evaluate(() => {
  const [root, edge] = [getComputedStyle(document.documentElement), [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].filter(meta => matchMedia(meta.media).matches)]
  return { page: root.getPropertyValue('--page').trim(), edge: edge.map(meta => meta.content), menus: root.colorScheme }
})
const LIGHT = { page: '#f2f2f7', edge: ['#f2f2f7'], menus: 'light' }
const DARK = { page: '#08080a', edge: ['#08080a'], menus: 'dark' }

test('the app is light or dark as chosen, also after it was closed, and Automatic follows the phone', async ({ app, page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await app.open()
  await app.dataPage('Settings')
  const choice = page.getByLabel('Light or dark', { exact: true })
  await expect(choice).toHaveValue('auto')
  expect(await seen(page)).toEqual(LIGHT)
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect.poll(() => seen(page)).toEqual(DARK)

  await choice.selectOption('Light')
  expect(await seen(page)).toEqual(LIGHT)
  await page.reload()
  await expect(choice).toHaveValue('light')
  expect(await seen(page)).toEqual(LIGHT)

  await choice.selectOption('Dark')
  await page.emulateMedia({ colorScheme: 'light' })
  expect(await seen(page)).toEqual(DARK)

  await choice.selectOption('Automatic')
  expect(await seen(page)).toEqual(LIGHT)
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect.poll(() => seen(page)).toEqual(DARK)
})

test('another window follows, and shows the choice in its menu', async ({ app, page, context }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await app.open()
  await app.dataPage('Settings')
  const other = await context.newPage()
  await other.emulateMedia({ colorScheme: 'light' })
  await other.goto(page.url())
  const choice = other.getByLabel('Light or dark', { exact: true })
  await expect(choice).toHaveValue('auto')
  await page.getByLabel('Light or dark', { exact: true }).selectOption('Dark')
  await expect(choice).toHaveValue('dark')
  // A window that nobody sees changes its maps and charts once it is looked at, and everything else at once.
  await expect.poll(() => seen(other)).toEqual(DARK)
})

test('the app also starts when its styles could not be loaded', async ({ app, page }) => {
  await page.addInitScript(() => localStorage.setItem('look', 'dark'))
  await page.route(/\/assets\/index-.*\.css$/, route => route.abort())
  await app.open()
  await expect(app.title).toHaveText('Day')
})

test.describe('while the app starts', () => {
  // Its script is held back here, which a service worker would get in the way of.
  test.use({ serviceWorkers: 'block' })

  test('nothing is shown before the chosen look is there', async ({ app, page, browserName }) => {
    test.skip(browserName !== 'chromium', "Safari's engine takes no picture of a page that is still loading, whatever it shows.")
    await page.emulateMedia({ colorScheme: 'light' })
    await page.addInitScript(() => localStorage.setItem('look', 'dark'))
    let start = () => {}
    const held = new Promise<void>(done => { start = done })
    const scripts = /\/assets\/index-.*\.js$/
    await page.route(scripts, async route => {
      await held
      await route.continue()
    })
    const isAsked = page.waitForRequest(scripts)
    const opened = app.open()
    await isAsked
    // A picture can only be taken once there is something to see.
    const picture = page.screenshot().then(() => 'a page')
    const soon = await Promise.race([picture, new Promise(done => { setTimeout(() => done('nothing'), 700) })])
    start()
    await Promise.all([opened, picture])
    expect(soon).toBe('nothing')
    expect(await seen(page)).toEqual(DARK)
  })
})
