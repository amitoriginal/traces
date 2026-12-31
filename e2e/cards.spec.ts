import type { Page } from '@playwright/test'
import { expect, test, withOldPhotos } from './app'

test.beforeEach(async ({ app, page }) => {
  await app.open()
  await app.load()
  await app.tab('Map')
  await page.getByLabel('Period').selectOption('2026')
})

const card = (page: Page, name: RegExp) => page.locator('.deck').getByRole('img', { name })
const deck = (page: Page) => page.locator('.deck')
/** What the middle of the screen shows of a card: its picture, or the canvas on which its squares still fall. */
const inTheMiddle = (page: Page) => deck(page).evaluate(list => {
  const { left, top, width, height } = list.getBoundingClientRect()
  return document.elementFromPoint(left + width / 2, top + height / 2)?.tagName
})
/** The size of a picture, and how much of it is gold, as the squares of the days away are. */
const drawn = (page: Page, name: RegExp) => card(page, name).evaluate(async (img: HTMLImageElement) => {
  await img.decode()
  const canvas = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight })
  const c = canvas.getContext('2d')!
  c.drawImage(img, 0, 0)
  const { data } = c.getImageData(0, 280, canvas.width, 1300)
  let gold = 0
  for (let i = 0; i < data.length; i += 4) if (data[i] === 242 && data[i + 1] === 169 && data[i + 2] === 59) gold++
  return { width: canvas.width, height: canvas.height, gold }
})
const swipeTo = (page: Page, i: number) => deck(page).evaluate((list, to) => { list.children[to]!.scrollIntoView({ block: 'nearest', inline: 'center' }) }, i)

test('a year and a month become cards to swipe through', async ({ app, page }) => {
  await app.row('2026 recap').tap()
  await expect(app.title).toHaveText('Recap')
  await expect(deck(page).getByRole('img')).toHaveCount(5)
  await expect(card(page, /^Card 1 of 5\. My year so far\. 350 days so far\. /)).toBeVisible()
  const year = await drawn(page, /^Card 1 /)
  expect(year).toMatchObject({ width: 1080, height: 1920 })
  // Two trips of three days each, and a square of a day has more than a thousand pixels.
  expect(year.gold).toBeGreaterThan(6000)
  expect(year.gold).toBeLessThan(12000)
  await expect(card(page, /^Card 2 of 5\. .*Berlin.* 2 escapes\. /)).toHaveCount(1)
  // Home is in Amsterdam, and nobody else gets to know that.
  await expect(page.getByRole('img', { name: /Amsterdam|Canal flat/ })).toHaveCount(0)
  // Its squares fall first, and then the picture itself is there, for a finger that is held on it. Those of the others wait.
  await expect.poll(() => inTheMiddle(page)).toBe('IMG')
  await expect(page.locator('.deck canvas')).toHaveCount(4)
  // Each picture is that of its own card, and every card has a ground of its own.
  const grounds = await deck(page).evaluate(list => Promise.all([...list.children].map(async li => {
    const img = li.querySelector('img')!
    await img.decode()
    const canvas = Object.assign(document.createElement('canvas'), { width: 1, height: 1 })
    const c = canvas.getContext('2d')!
    c.drawImage(img, 0, 0, 20, 20, 0, 0, 1, 1)
    return [`rgb(${[...c.getImageData(0, 0, 1, 1).data.slice(0, 3)].join(', ')})`, getComputedStyle(li).backgroundColor]
  })))
  expect(grounds.map(([drawn]) => drawn)).toEqual(grounds.map(([, meant]) => meant))
  expect(new Set(grounds.flat()).size).toBe(5)
  await swipeTo(page, 1)
  await expect(page.locator('.deck-dots i').nth(1)).toHaveClass('on')
  await expect.poll(() => inTheMiddle(page)).toBe('IMG')
  await page.goBack()
  await expect(app.title).toHaveText('Map')
  await page.getByLabel('Month').selectOption('2026-12')
  await app.row('Dec 2026 recap').tap()
  await expect(card(page, /^Card 1 of 2\. 2026 so far\. December\. Berlin, a long weekend\. 11,750 steps on /)).toBeVisible()
  await app.button('Back').tap()
  await expect(app.title).toHaveText('Map')
  await expect(page.getByLabel('Month')).toHaveValue('2026-12')
})

test('a year without steps says what the other cards need', async ({ app, page }, info) => {
  const hint = page.getByText('If Health has them for 2024, run Save steps year for that year')
  await app.row('2026 recap').tap()
  await expect(deck(page).getByRole('img')).toHaveCount(5)
  await expect(page.getByText('Most cards need steps.')).toHaveCount(0)
  await page.goBack()
  await app.load(withOldPhotos(info.outputPath('Traces')))
  await app.tab('Map')
  await page.getByLabel('Period').selectOption('2024')
  await app.row('2024 recap').tap()
  await expect(card(page, /^Card 1 of 2\. My year\. /)).toBeVisible()
  await expect(card(page, /^Card 2 of 2\. .* days? (away|on the run), \d+ photos?\. /)).toHaveCount(1)
  await expect(hint).toBeVisible()
  await page.goBack()
  await page.getByLabel('Month').selectOption('2024-03')
  // The row is where the one of the year was, and a second tap there this soon would not count.
  await page.waitForTimeout(400)
  await app.row('Mar 2024 recap').tap()
  await expect(deck(page).getByRole('img').first()).toBeVisible()
  await expect(page.getByText('Most cards need steps.')).toHaveCount(0)
})

test('all time has cards of its own, once there is more than one year', async ({ app, page }, info) => {
  await page.getByLabel('Period').selectOption('all')
  await expect(page.getByRole('heading', { name: 'Where you spent your days' })).toBeVisible()
  // Within a single year, they would be the ones of that year.
  await expect(app.row('All-time recap')).toHaveCount(0)
  await app.load(withOldPhotos(info.outputPath('Traces')))
  await app.tab('Map')
  await expect(page.getByLabel('Period')).toHaveValue('all')
  await app.row('All-time recap').tap()
  await expect(card(page, /^Card 1 of \d\. All time\. 2018–2026\. Since 2018\. /)).toBeVisible()
  await expect(page.getByRole('img', { name: /Amsterdam|Canal flat/ })).toHaveCount(0)
  expect((await drawn(page, /^Card 1 /)).gold).toBeGreaterThan(6000)
  await app.button('Back').tap()
  await expect(app.title).toHaveText('Map')
  await expect(page.getByLabel('Period')).toHaveValue('all')
})

test('a trip has cards of its own, with the way back through its page', async ({ app, page }) => {
  await app.tab('Diary')
  await app.button('Trips').tap()
  await app.row('Berlin, a long weekend').tap()
  await expect(app.title).toHaveText('Trip')
  await app.row('Trip recap').tap()
  await expect(app.title).toHaveText('Recap')
  await expect(card(page, /^Card 1 of 3\. My escape\. .* Map with Berlin\. Berlin, a long weekend\. /)).toBeVisible()
  await expect(card(page, /^Card 3 of 3\. Berlin, a long weekend\. .* Each day as a tower of its steps, the highest with 11,750\. /)).toHaveCount(1)
  await expect(page.getByRole('img', { name: /Amsterdam|Canal flat/ })).toHaveCount(0)
  // Also after the app was closed.
  await app.noted('"cards":true')
  await page.reload()
  await expect(card(page, /^Card 1 of 3\. My escape\. /)).toBeVisible()
  await app.button('Back').tap()
  await expect(app.title).toHaveText('Trip')
  // Another name for the trip is on its cards, and on the one of the year with the most steps.
  await app.giveName(app.button('Rename'), 'Lights of Berlin')
  await app.row('Trip recap').tap()
  await expect(card(page, /^Card 1 of 3\. .* Lights of Berlin\. /)).toBeVisible()
  // Another tab closes the cards, but not the trip.
  await app.tab('Map')
  await app.row('2026 recap').tap()
  await expect(card(page, /^Card 4 of 5\. .*day, Lights of Berlin, .* 11,750 steps\. /)).toHaveCount(1)
  await app.tab('Diary', 'Trip')
  await page.goBack()
  await expect(app.title).toHaveText('Diary')
  await expect(app.row('Lights of Berlin')).toBeVisible()
})

test('a card shows where it leads, and fits on the screen', async ({ app, page }) => {
  await app.row('2026 recap').tap()
  await expect(deck(page).getByRole('img')).toHaveCount(5)
  const [first, second, tabs] = await Promise.all([
    page.locator('.deck li').nth(0).boundingBox(), page.locator('.deck li').nth(1).boundingBox(), page.getByRole('navigation', { name: 'Screens' }).boundingBox(),
  ])
  const { width } = page.viewportSize()!
  expect(first!.x + first!.width / 2).toBeCloseTo(width / 2, 0)
  expect(first!.y + first!.height).toBeLessThan(tabs!.y)
  expect(second!.x).toBeLessThan(width - 20)
  // Only the cards move to the side, never the page.
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
})

test('nothing falls for whoever asked for less motion', async ({ app, page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await app.row('2026 recap').tap()
  await expect(deck(page).getByRole('img')).toHaveCount(5)
  await expect(page.locator('.deck canvas')).toHaveCount(0)
  expect(await inTheMiddle(page)).toBe('IMG')
})

test('the share menu gets the card in the middle, as on an iPhone', async ({ app, page }) => {
  await page.evaluate(() => {
    const own = window as { shared?: string; isSeen?: boolean; next?: () => void }
    Object.defineProperty(navigator, 'canShare', { value: () => true })
    Object.defineProperty(navigator, 'share', { value: async ({ files }: { files: File[] }) => {
      const [file] = files
      const { width } = await createImageBitmap(file!)
      own.shared = `${file!.name}, ${file!.type}, ${width}`
      // The same bytes as those of the picture on the page.
      const shown = atob(document.querySelectorAll<HTMLImageElement>('.deck img')[Number(/(\d)\.png$/.exec(file!.name)![1]) - 1]!.src.split(',')[1]!)
      const sent = new Uint8Array(await file!.arrayBuffer())
      own.isSeen = shown.length === sent.length && sent.every((byte, i) => byte === shown.charCodeAt(i))
      own.next?.()
    } })
  })
  await app.row('2026 recap').tap()
  await app.button('Share').tap()
  const shared = () => page.evaluate(() => (window as { shared?: string }).shared)
  await expect.poll(shared).toBe('traces-2026-card-1.png, image/png, 1080')
  await swipeTo(page, 2)
  await expect(page.locator('.deck-dots i').nth(2)).toHaveClass('on')
  await page.waitForTimeout(400)
  await app.button('Share').tap()
  await expect.poll(shared).toBe('traces-2026-card-3.png, image/png, 1080')
  await expect.poll(() => page.evaluate(() => (window as { isSeen?: boolean }).isSeen)).toBe(true)
  // Whoever closes the menu again did nothing wrong, and whatever else goes wrong is said.
  const fail = (name: string) => page.evaluate(error => {
    Object.assign(window, { next: () => { throw new DOMException('Made up', error) }, shared: undefined })
  }, name)
  await fail('AbortError')
  await page.waitForTimeout(400)
  await app.button('Share').tap()
  await expect.poll(shared).toBeTruthy()
  await expect(page.getByRole('status').filter({ hasText: 'card' })).toHaveCount(0)
  await fail('NotAllowedError')
  await page.waitForTimeout(400)
  await app.button('Share').tap()
  await expect(page.getByRole('status').filter({ hasText: 'The card could not be shared. Please try again.' })).toBeVisible()
})

test('where the share menu takes no files, the card is downloaded', async ({ app, page }) => {
  await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: () => false }) })
  await page.getByLabel('Month').selectOption('2026-11')
  await app.row('Nov 2026 recap').tap()
  const download = page.waitForEvent('download')
  await app.button('Share').tap()
  // Without a trip, a month has a single card, and nothing to count.
  expect((await download).suggestedFilename()).toBe('traces-2026-11.png')
  await expect(page.locator('.deck-dots')).toHaveCount(0)
  await expect(page.getByRole('status').filter({ hasText: 'The card is in Downloads.' })).toBeVisible()
})
