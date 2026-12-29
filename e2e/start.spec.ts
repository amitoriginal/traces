import { expect, test } from './app'

test.describe('a first visit', () => {
  test.use({ welcomed: false })

  test('is greeted once, with the promises about privacy', async ({ app, page }) => {
    await app.open()
    const welcome = page.getByRole('dialog', { name: 'Welcome to Traces' })
    await expect(welcome.getByRole('listitem')).toHaveCount(3)
    await welcome.getByRole('button', { name: 'Look around' }).tap()
    await expect(welcome).toBeHidden()
    await page.reload()
    await expect(app.title).toHaveText('Day')
    await expect(welcome).toBeHidden()
  })

  test('leads to loading own files', async ({ app, page }) => {
    await app.open()
    await page.getByRole('button', { name: 'Use my own data' }).tap()
    await expect(app.title).toHaveText('Data')
    await expect(app.button('Load Traces folder')).toBeVisible()
  })
})

test('every tab shows the made-up person until files are loaded', async ({ app, page }) => {
  await app.open()
  for (const name of ['Diary', 'Map', 'Trends', 'Data', 'Day'] as const) {
    await app.tab(name)
    await expect(page.locator('.tag')).toHaveText('Sample')
    await expect(page.locator('.card').first()).toBeVisible()
  }
})

test('what was opened in the made-up data is closed once own files are there', async ({ app, page }) => {
  await app.open()
  await app.button('Today').tap()
  await expect(page.locator('.day-title')).toContainText('17')
  await app.tab('Diary')
  await app.button('Trips').tap()
  await page.locator('main .card .list .plain-row').first().tap()
  await expect(app.title).toHaveText('Trip')
  await app.load()
  await app.tab('Diary')
  await app.tab('Day')
  // The newest finished day of these files, and not the one from before.
  await expect(page.locator('.day-title')).toContainText('15')
})

test('on a first visit, every tab opens although the connection is gone by then', async ({ app, page, website }) => {
  await app.open()
  // Nothing is asked of the copy for offline use yet. The page that made it still loads its parts from the website.
  await page.waitForTimeout(3500)
  website.goAway()
  for (const name of ['Trends', 'Map', 'Diary', 'Day', 'Data'] as const) {
    await app.tab(name)
    await expect(page.locator('.card').first()).toBeVisible()
  }
  await expect(page.getByText('could not be shown.')).toHaveCount(0)
})

test.describe('with maps', () => {
  test.use({ withMap: true })

  test('opens without a connection, with every tab', async ({ app, page, website }) => {
    await app.open()
    await app.keptOffline()
    await app.load()
    website.goAway()
    await page.reload()
    await expect(app.title).toHaveText('Data')
    for (const name of ['Day', 'Diary', 'Map', 'Trends'] as const) {
      await app.tab(name)
      await expect(page.locator('.card').first()).toBeVisible()
      // The outlines of the countries are a file of their own. Without it there is no map at all, and other words.
      if (name === 'Day' || name === 'Map') await expect(page.locator('.stage')).toContainText('No connection to the street map')
    }
    // The chart comes in a part of its own, which has to be in the copy as well.
    await expect(app.card('Steps a day').locator('svg').first()).toBeVisible()
  })
})

test('opens again where it was left', async ({ app, page }) => {
  await app.open()
  await app.load()
  await app.tab('Trends')
  await app.button('Movement').tap()
  await app.card('Most active days').scrollIntoViewIfNeeded()
  await expect.poll(app.scrolled).toBeGreaterThan(200)
  const before = await app.scrolled()
  await page.reload()
  await expect(app.title).toHaveText('Trends')
  await expect(app.card('Most active days')).toBeVisible()
  await expect.poll(app.scrolled).toBe(before)
})

test('says so when it can’t open its storage, and never as if nothing was stored', async ({ app, page }) => {
  await page.addInitScript(() => { IDBFactory.prototype.open = () => { throw new DOMException('no space left', 'QuotaExceededError') } })
  await app.open()
  await expect(page.getByRole('heading', { name: 'Traces could not open its storage' })).toBeVisible()
  await expect(app.button('Open again')).toBeVisible()
  // Someone else's day in place of one's own would look as if everything was gone.
  await expect(page.locator('.tag, .stage, .tabs')).toHaveCount(0)
})

test('says so when the storage never answers, instead of staying empty', async ({ page, website }) => {
  await page.addInitScript(() => { IDBFactory.prototype.open = () => ({}) as IDBOpenDBRequest })
  await page.goto(website.url)
  await expect(page.getByRole('heading', { name: 'Still opening' })).toBeVisible({ timeout: 20_000 })
  await expect(page.locator('.tag, .stage, .tabs')).toHaveCount(0)
})

test('waits for another window that holds the storage, and then goes on', async ({ app, page, website, context }) => {
  const other = await context.newPage()
  await other.goto(`${website.url}version.json`)
  // An older version that doesn't let go, such as a window that the browser has put to sleep.
  await other.evaluate(() => new Promise<void>(done => {
    const opening = indexedDB.open('traces', 1)
    opening.onsuccess = () => {
      Object.assign(window, { held: opening.result })
      done()
    }
  }))
  await page.goto(website.url)
  await expect(page.getByRole('heading', { name: 'Open in another window' })).toBeVisible()
  await other.close()
  await expect(app.title).toHaveText('Day')
})
