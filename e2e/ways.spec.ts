import type { Page } from '@playwright/test'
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
  await expect(app.title).toHaveText('Map')
  await app.card('Trips').locator('.plain-row').first().tap()
  await expect(app.title).toHaveText('Trip')
  await page.locator('.day-row').first().tap()
  await expect(app.title).toHaveText('Day')
  for (const below of ['Trip', 'Map', 'Diary']) {
    await page.goBack()
    await expect(app.title).toHaveText(below)
  }
})

test('the years next to each other open a year, and are as they were on the way back', async ({ app, page }, info) => {
  await app.tab('Diary')
  await app.button('Trips').tap()
  const years = page.locator('.card').filter({ has: page.locator('.year-bars') })
  // One year alone has nothing to be compared with.
  await expect(app.button('The year 2026')).toBeVisible()
  await expect(years).toHaveCount(0)
  await app.load(withOldPhotos(info.outputPath('Traces')))
  await app.tab('Diary')
  const rows = years.getByRole('listitem')
  await expect(rows).toHaveCount(5)
  // The title shows all of them right there, and only the first ones again.
  await app.button('Your years All 8').tap()
  await expect(rows).toHaveCount(8)
  await page.waitForTimeout(400)
  await app.button('Your years Only 5').tap()
  await expect(rows).toHaveCount(5)
  await page.waitForTimeout(400)
  await app.button('Your years All 8').tap()
  await expect(rows).toHaveCount(8)
  await expect(rows.last()).toContainText('1 area, 1 new')
  await rows.filter({ hasText: '2019' }).getByRole('button').tap()
  await expect(app.title).toHaveText('Map')
  // The Map says the same.
  await expect(page.getByLabel('Period')).toHaveValue('2019')
  await expect(app.card('Where you spent your days').getByRole('listitem')).toHaveCount(2)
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
  await expect(app.title).toHaveText('Map')
  await page.waitForTimeout(700)
  await expect(app.title).toHaveText('Map')
})

test('a month in the diary opens on the Map, and the Map keeps its own period', async ({ app, page }) => {
  const [period, month] = [page.getByLabel('Period'), page.getByLabel('Month')]
  const [panel, days, trips] = [page.locator('.stage-panel'), app.card('Where you spent your days'), app.card('Trips')]
  await app.tab('Map')
  await period.selectOption('90')
  // Only a year has months.
  await expect(month).toHaveCount(0)
  await app.tab('Diary')
  await page.locator('.month h2 button').first().tap()
  await expect(app.title).toHaveText('Map')
  await expect(period).toHaveValue('2026')
  await expect(month).toHaveValue('2026-12')
  await expect(panel).toContainText('112,817')
  // The last save was in the evening of a day that wasn't over yet.
  await expect(panel).toContainText('steps so far')
  // Only months with any day can be chosen, and no other period is another page.
  const listed = month.getByRole('option')
  expect(await listed.first().innerText()).toBe('All year')
  await month.selectOption('2026-02')
  await expect(days).toContainText('Places are known for 3 of 28 days.')
  // The map flies in to the one trip of this month, and from close up the list names its single places.
  await expect(days.getByRole('listitem')).toHaveCount(3)
  await expect(trips.getByRole('listitem')).toHaveCount(1)
  await month.selectOption('2026')
  await expect(panel).toContainText('Steps and distance are known for 45 of 350 days.')
  await expect(days.getByRole('listitem')).toHaveCount(3)
  await expect(trips.getByRole('listitem')).toHaveCount(2)
  await page.goBack()
  await expect(app.title).toHaveText('Diary')
  await app.tab('Map')
  await expect(period).toHaveValue('90')
  await expect(app.button('Back')).toHaveCount(0)
})

test('the full lists of a year lead back step by step, and a place in one opens on the Map', async ({ app, page }, info) => {
  await app.load(withOldPhotos(info.outputPath('Traces')))
  const [rows, panel] = [page.locator('main .list .plain-row'), page.locator('.stage-panel')]
  await app.tab('Map')
  await page.getByLabel('Period').selectOption('2023')
  await expect(panel.locator('.facts')).toBeVisible()
  // That so few days have a place is said once: at the list of places, or in the box when there is no list.
  const known = 'Places are known for 5 of 365 days.'
  await expect(panel).not.toContainText(known)
  await app.button('Steps').tap()
  await expect(panel).toContainText(known)
  await app.button('Time').tap()
  // Three stand below the map, and the title of the card opens all of them.
  await expect(app.card('Where you spent your days All 5').getByRole('listitem')).toHaveCount(3)
  await page.getByRole('button', { name: /^Where you spent your days/ }).tap()
  await expect(app.title).toHaveText('Places 2023')
  await expect(rows).toHaveCount(5)
  await expect(app.card('Where you spent your days')).toContainText(known)
  const name = await rows.last().locator('span').first().innerText()
  // The last row can stand where the title of the card was, and a second tap there this soon is ignored.
  await page.waitForTimeout(400)
  await rows.last().tap()
  await expect(app.title).toHaveText('Map')
  await expect(panel.locator('h2')).toHaveText(name)
  await expect(page.getByLabel('Period')).toHaveValue('2023')
  for (const below of ['Places 2023', 'Map']) {
    await page.goBack()
    await expect(app.title).toHaveText(below)
  }
  await expect(panel.locator('.facts')).toBeVisible()
  await expect(app.button('Back')).toHaveCount(0)
  await page.getByLabel('Period').selectOption('2026')
  const highlights = page.getByRole('button', { name: /^Highlights All/ })
  const all = Number((await highlights.innerText()).match(/\d+/)![0])
  await highlights.tap()
  await expect(app.title).toHaveText('Highlights 2026')
  // The number on the card is what the page has.
  await expect(rows).toHaveCount(all)
  // A tap on the open tab closes the page.
  await app.tab('Map')
  await expect(page.getByLabel('Period')).toHaveValue('2026')
})

test('someone who comes back finds the same period, and the list that was open', async ({ app, page }, info) => {
  const month = page.getByLabel('Month')
  await app.tab('Diary')
  await page.locator('.month h2 button').first().tap()
  await expect(app.title).toHaveText('Map')
  await app.noted('"opened":"2026-12"')
  await page.reload()
  await expect(app.title).toHaveText('Map')
  await expect(month).toHaveValue('2026-12')
  await month.selectOption('2026')
  await page.getByRole('button', { name: /^Highlights All/ }).tap()
  await expect(app.title).toHaveText('Highlights 2026')
  await app.noted('"list":"highlights"')
  await page.reload()
  await expect(app.title).toHaveText('Highlights 2026')
  await app.button('Back').tap()
  await expect(app.title).toHaveText('Map')
  await expect(month).toHaveValue('2026')
  // A list of places is about what the circles count.
  await app.load(withOldPhotos(info.outputPath('Traces')))
  await app.tab('Map')
  await page.getByLabel('Period').selectOption('2023')
  await app.button('Photos').tap()
  await page.getByRole('button', { name: /^Where you took photos All/ }).tap()
  await expect(app.title).toHaveText('Places 2023')
  await app.noted('"list":"places"')
  await page.reload()
  await expect(app.title).toHaveText('Places 2023')
  await expect(page.locator('main h2')).toHaveText('Where you took photos')
})

/** Where the circles of the map stand, by what they are called, once they stand still. */
async function circles(page: Page) {
  const read = () => page.locator('.bubble').evaluateAll(all => all.map(circle => {
    const { x, y, width } = circle.getBoundingClientRect()
    return [circle.getAttribute('aria-label'), Math.round(x + width / 2), Math.round(y + width / 2 + scrollY)] as const
  }))
  let before = ''
  await expect.poll(async () => {
    const [now, last] = [JSON.stringify(await read()), before]
    before = now
    return now !== '[]' && now === last
  }, { intervals: [300] }).toBe(true)
  return read()
}
/** Whether they are the same ones at the same places, give or take a pixel. */
const same = (a: Awaited<ReturnType<typeof circles>>, b: typeof a) => a.length === b.length && a.every(([name, x, y], i) => name === b[i]![0] && Math.hypot(x - b[i]![1], y - b[i]![2]) <= 2)

test('a map is as it was left on the way back, however far it was zoomed in', async ({ app, page }) => {
  await app.tab('Map')
  await page.getByLabel('Period').selectOption('2026')
  const whole = await circles(page)
  // Two quick taps between the circles zoom in.
  const free = await page.locator('.maplibregl-canvas').evaluate(canvas => {
    const { left, right, top, bottom } = canvas.getBoundingClientRect()
    for (let y = top + 130; y < bottom; y += 20) for (let x = left + 80; x < right - 60; x += 20) if (document.elementFromPoint(x, y) === canvas) return { x, y }
    throw new Error('No room between the circles')
  })
  await page.touchscreen.tap(free.x, free.y)
  await page.touchscreen.tap(free.x, free.y)
  await page.waitForTimeout(500)
  const near = await circles(page)
  expect(same(near, whole)).toBe(false)
  for (const row of [page.getByRole('button', { name: /^Highlights All/ }), app.card('Trips').locator('.plain-row').first()]) {
    await row.tap()
    await expect(page.locator('.bubble')).toHaveCount(0)
    await page.goBack()
    await expect(app.title).toHaveText('Map')
    expect(same(await circles(page), near)).toBe(true)
  }
  // Another tab starts afresh.
  await app.tab('Day')
  await app.tab('Map')
  expect(same(await circles(page), whole)).toBe(true)
})

test('a map on a busy phone is as high as its frame at once on the way back', async ({ app, page }) => {
  // The library hears late about a new size, and with larger text the notice without a connection needs more room.
  await page.addInitScript(() => {
    const Real = ResizeObserver
    window.ResizeObserver = class extends Real {
      constructor(run: ResizeObserverCallback) {
        super((entries, observer) => void setTimeout(run, 3000, entries, observer))
      }
    }
  })
  await page.reload()
  await page.evaluate(() => { document.documentElement.style.fontSize = '22px' })
  await app.tab('Map')
  await page.getByLabel('Period').selectOption('2026')
  const before = await circles(page)
  await page.getByRole('button', { name: /^Highlights All/ }).tap()
  await expect(page.locator('.bubble')).toHaveCount(0)
  await page.goBack()
  expect(same(await circles(page), before)).toBe(true)
  const [frame, drawn] = await Promise.all(['.map-canvas', '.maplibregl-canvas'].map(part => page.locator(part).evaluate(map => map.clientHeight)))
  expect(drawn).toBe(frame)
})

test('the numbers of a year cover a part of the map, and the same places stand above them', async ({ app, page }) => {
  await app.tab('Map')
  const all = await circles(page)
  await page.getByLabel('Period').selectOption('2026')
  await page.waitForTimeout(500)
  const chosen = await circles(page)
  expect(chosen.map(([name]) => name)).toEqual(all.map(([name]) => name))
  await app.tab('Day')
  await app.tab('Map')
  // Opened with that year, the map stands no different.
  expect(same(await circles(page), chosen)).toBe(true)
})

test('two quick taps on a list open it, and none of its rows', async ({ app, page }) => {
  // On a lower screen, the title can stand high enough for a row of its page to come up right there.
  await page.setViewportSize({ width: 402, height: 700 })
  await app.tab('Map')
  await page.getByLabel('Period').selectOption('2026')
  const title = page.getByRole('button', { name: /^Highlights All/ })
  await title.evaluate(button => scrollTo(0, button.getBoundingClientRect().top + scrollY - 260))
  const { x, y, width, height } = (await title.boundingBox())!
  await page.touchscreen.tap(x + width / 2, y + height / 2)
  await page.waitForTimeout(120)
  await page.touchscreen.tap(x + width / 2, y + height / 2)
  await expect(app.title).toHaveText('Highlights 2026')
  const under = await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.closest('.plain-row') !== null, [x + width / 2, y + height / 2])
  expect(under).toBe(true)
  await page.waitForTimeout(500)
  await expect(app.title).toHaveText('Highlights 2026')
  // One that is meant counts.
  await page.touchscreen.tap(x + width / 2, y + height / 2)
  await expect(app.title).toHaveText('Day')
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
  // It can come to rest where See all was, and there a tap this soon would still count as the second one of that.
  await page.waitForTimeout(400)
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
  await app.row('Places without a name').tap()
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
  await app.row('Places without a name').tap()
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
