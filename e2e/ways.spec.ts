import { expect, test, withOldPhotos } from './app'

// On the Home Screen a swipe from the left edge does what the browser's own way back does here. With maps, because they are
// what takes the longest to build on the way to another page.

test.use({ withMap: true })

test.beforeEach(async ({ app }) => {
  await app.open()
  await app.load()
})

test('a day opened from deep in the diary leads back to the same place', async ({ app, page }) => {
  await app.tab('Diary')
  const row = page.locator('.day-row').nth(25)
  await row.scrollIntoViewIfNeeded()
  // Nobody taps what isn't drawn yet, and the list notes its place with every picture that is.
  await page.evaluate(() => new Promise(drawn => { requestAnimationFrame(() => requestAnimationFrame(drawn)) }))
  await row.tap()
  await expect(app.title).toHaveText('Day')
  const before = await app.scrolledAtTap()
  expect(before).toBeGreaterThan(1000)
  await page.goBack()
  await expect(app.title).toHaveText('Diary')
  await expect.poll(app.scrolled).toBe(before)
})

test('from a year to a trip to a day, and back step by step', async ({ app, page }) => {
  await app.tab('Diary')
  await app.button('Trips').tap()
  await app.button('The year 2026').tap()
  await expect(app.title).toHaveText('Year')
  await app.card('Trips').locator('.plain-row').first().tap()
  await expect(app.title).toHaveText('Trip')
  await page.locator('.day-row').first().tap()
  await expect(app.title).toHaveText('Day')
  for (const below of ['Trip', 'Year', 'Diary']) {
    await page.goBack()
    await expect(app.title).toHaveText(below)
  }
})

test('the years next to each other open a year, and are as they were on the way back', async ({ app, page }, info) => {
  await app.tab('Diary')
  await app.button('Trips').tap()
  const years = app.card('Your years')
  // One year alone has nothing to be compared with.
  await expect(app.button('The year 2026')).toBeVisible()
  await expect(years).toHaveCount(0)
  await app.load(withOldPhotos(info.outputPath('Traces')))
  await app.tab('Diary')
  const rows = years.getByRole('listitem')
  await expect(rows).toHaveCount(5)
  await app.button('Show all 8 years').tap()
  await expect(rows).toHaveCount(8)
  await expect(rows.last()).toContainText('1 area, 1 new')
  await rows.filter({ hasText: '2019' }).getByRole('button').tap()
  await expect(app.title).toHaveText('Year')
  // The page of the year says the same.
  await expect(page.locator('.day-title')).toHaveText('2019')
  await expect(page.locator('.stage-panel h2')).toContainText('2 areas')
  await page.goBack()
  await expect(rows).toHaveCount(8)
  await page.getByRole('searchbox').fill('Madrid')
  await expect(years).toHaveCount(0)
})

test('what someone switched to on a page is still so on the way back', async ({ app, page }) => {
  await app.tab('Trends')
  await app.button('Movement').tap()
  const week = app.card('Your typical week')
  await week.getByRole('button', { name: 'Show table' }).tap()
  await app.card('Most active days').locator('.plain-row').first().tap()
  await expect(app.title).toHaveText('Day')
  await page.goBack()
  await expect(app.title).toHaveText('Trends')
  await expect(week.getByRole('button', { name: 'Show chart' })).toBeVisible()
})

test('another tab starts at its top', async ({ app, page }) => {
  await app.tab('Trends')
  await page.evaluate(() => scrollTo(0, 700))
  await expect.poll(app.scrolled).toBeGreaterThan(100)
  await app.tab('Map')
  await expect.poll(app.scrolled).toBe(0)
})

test('two quick taps on Back leave only one page', async ({ app, page }) => {
  await app.tab('Diary')
  await app.button('Trips').tap()
  await app.button('The year 2026').tap()
  await app.card('Trips').locator('.plain-row').first().tap()
  await expect(app.title).toHaveText('Trip')
  await page.evaluate(() => {
    const back = () => document.querySelector<HTMLButtonElement>('.head.back > button')?.click()
    back()
    setTimeout(back, 60)
  })
  await expect(app.title).toHaveText('Year')
  await page.waitForTimeout(700)
  await expect(app.title).toHaveText('Year')
})

test('each page behind the Data tab has its row, and leads back to it', async ({ app, page }) => {
  for (const name of ['Shortcuts', 'Loaded files', 'Names and notes', 'Settings', 'About Traces'] as const) {
    await app.dataPage(name)
    await expect.poll(app.scrolled).toBe(0)
    // No finger is as fast as this check. Two taps on Back within a third of a second count as one.
    await page.waitForTimeout(400)
    await app.button('Back').tap()
    await expect(app.title).toHaveText('Data')
  }
})

test('all days at a place lead back to the Map with that place still open', async ({ app, page }) => {
  await app.tab('Map')
  await page.locator('.card .list .plain-row').first().tap()
  const place = page.locator('.stage-panel h2')
  const name = await place.innerText()
  await page.getByRole('button', { name: /^See all/ }).tap()
  await expect(app.title).toHaveText('Diary')
  await page.goBack()
  await expect(app.title).toHaveText('Map')
  await expect(place).toHaveText(name)
})

test('a day on which nothing was saved leaves nothing behind on the other tabs', async ({ app, page }) => {
  await app.tab('Trends')
  await app.button('Movement').tap()
  // Long before the first file of steps, places or photos.
  await page.locator('.heat [data-day="2026-04-15"]').evaluate(square => (square as HTMLElement).click())
  await app.button('Open day').tap()
  await expect(page.getByText('Nothing was saved on this day.')).toBeVisible()
  await expect(app.card('Notes')).toHaveCount(1)
  for (const name of ['Trends', 'Map', 'Data'] as const) {
    await app.tab(name)
    await expect(app.card('Notes')).toHaveCount(0)
  }
})

test('the diary comes back to the same row, also after a name made the rows above it taller', async ({ app, page }) => {
  await app.tab('Diary')
  const row = page.locator('.day-row').nth(30)
  await row.scrollIntoViewIfNeeded()
  await page.evaluate(() => new Promise(drawn => { requestAnimationFrame(() => requestAnimationFrame(drawn)) }))
  const day = await row.getAttribute('data-day')
  const top = (await row.boundingBox())!.y
  await row.tap()
  await expect(app.title).toHaveText('Day')
  const name = page.getByRole('button', { name: 'Name this place' }).first()
  await name.tap()
  const form = page.locator('.name-form').filter({ has: page.getByLabel('Kind of place') })
  await form.getByLabel('Name').fill('The place with a rather long name on the corner')
  await form.getByRole('button', { name: 'Save' }).tap()
  await expect(page.locator('.story')).toContainText('rather long name')
  await page.goBack()
  await expect(app.title).toHaveText('Diary')
  await expect.poll(async () => Math.abs((await page.locator(`[data-day="${day}"]`).boundingBox())!.y - top)).toBeLessThan(2)
})

test('from the days at a place, a tap on the Diary tab leads to the top of all days', async ({ app, page }) => {
  await app.tab('Map')
  await page.locator('.card .list .plain-row').first().tap()
  await page.getByRole('button', { name: /^See all/ }).tap()
  await expect(app.title).toHaveText('Diary')
  const row = page.locator('.day-row').nth(18)
  await row.scrollIntoViewIfNeeded()
  await row.tap()
  await expect(app.title).toHaveText('Day')
  await page.waitForTimeout(400)
  await page.goBack()
  await expect(app.title).toHaveText('Diary')
  await expect.poll(app.scrolled).toBeGreaterThan(300)
  await app.tab('Diary')
  await expect(page.locator('.found')).toHaveCount(0)
  await page.waitForTimeout(500)
  expect(await app.scrolled()).toBe(0)
})

test('Loaded files opened from the diary closes with a tap on that tab', async ({ app, page }) => {
  await app.tab('Data')
  // Reading waits here until someone is in the diary.
  await page.evaluate(() => {
    const read = File.prototype.text
    const later = new Promise<void>(goOn => { Object.assign(window, { goOn }) })
    File.prototype.text = async function text() {
      await later
      return read.call(this)
    }
  })
  const picker = page.waitForEvent('filechooser')
  await app.dataPage('Loaded files')
  await app.button('Choose single files').tap()
  await (await picker).setFiles({ name: 'screentime-2026-12-01.txt', mimeType: 'text/plain', buffer: Buffer.from('Safari (3 xyz)') })
  await app.tab('Diary')
  await page.evaluate(() => { (window as { goOn?: () => void }).goOn!() })
  await page.getByRole('button', { name: 'See which' }).tap()
  await expect(app.title).toHaveText('Loaded files')
  await app.tab('Diary')
  await expect(page.locator('.day-row').first()).toBeVisible()
})

test('each place that waits for a name is in sight on its map', async ({ app, page }) => {
  await app.tab('Map')
  await page.getByRole('button', { name: /^Name (them|it)$/ }).tap()
  await expect(app.title).toHaveText('Name places')
  const free = () => page.evaluate(() => {
    const [circle, top, panel] = ['.bubble.chosen', '.stage-top', '.stage-panel'].map(part => document.querySelector(part)?.getBoundingClientRect())
    if (!circle || !top || !panel) return 'nothing'
    return circle.left >= 0 && circle.right <= innerWidth && circle.top >= top.bottom && circle.bottom <= panel.top ? 'in sight' : `at ${Math.round(circle.x)}, ${Math.round(circle.y)}`
  })
  const place = page.locator('.day-picker .day-title')
  for (const step of [1, 2, 3, 4]) {
    await expect(place).toHaveText(new RegExp(`^${step} of `))
    await expect.poll(free, `place ${step}`).toBe('in sight')
    // The map glides there, and must not leave again afterwards.
    await page.waitForTimeout(700)
    expect(await free(), `place ${step}`).toBe('in sight')
    await app.button('Next place').tap()
  }
})

test('a double tap on Needs no name answers for one place only', async ({ app, page }) => {
  await app.tab('Map')
  await page.getByRole('button', { name: /^Name (them|it)$/ }).tap()
  const place = page.locator('.day-picker .day-title')
  await expect(place).toHaveText(/^1 of /)
  // A tap so soon would count as a second one on the page before.
  await page.waitForTimeout(500)
  await page.evaluate(() => {
    const tap = () => [...document.querySelectorAll('button')].find(b => b.textContent === 'Needs no name')?.click()
    // The second tap comes the moment the next place is there. After a time, it could be late on a slow computer.
    new MutationObserver((_, watcher) => {
      if (!document.querySelector('.day-title')?.textContent?.startsWith('2 of')) return
      watcher.disconnect()
      tap()
    }).observe(document.body, { subtree: true, childList: true, characterData: true })
    tap()
  })
  await expect(place).toHaveText(/^2 of /)
  await page.waitForTimeout(500)
  await expect(place).toHaveText(/^2 of /)
})
