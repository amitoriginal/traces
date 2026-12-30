import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { type App, expect, refuse, test, withOldPhotos } from './app'

// Places that no shortcut has saved, which someone adds to a day by hand.

const mine = (page: Page) => page.getByRole('button', { name: 'Change this place' })
/** The rows of a day that are about a place. The engines write a time in different ways, such as 15:00 and 3:00 PM. */
const stops = (page: Page, name: string) => page.locator('.story li').filter({ has: page.locator('h3', { hasText: name }) })
/** A tap this soon after one at the same spot counts as its second one, and is ignored. */
const wait = (page: Page) => page.waitForTimeout(400)
const setTimes = async (page: Page, from: string, to: string) => {
  await page.getByLabel('Arrived').fill(from)
  await page.getByLabel('Left').fill(to)
}
/** What the browser has stored about the places that were added, as their positions. */
const storedAt = (page: Page) => page.evaluate(() => new Promise<{ lat: number; lon: number }[]>((done, fail) => {
  const opening = indexedDB.open('traces')
  opening.onerror = () => fail(opening.error)
  opening.onsuccess = () => {
    const reading = opening.result.transaction('addedPlaces').objectStore('addedPlaces').getAll()
    reading.onsuccess = () => {
      opening.result.close()
      done(reading.result)
    }
  }
}))
const addFromList = async (app: App, page: Page, name: string, from: string, to = '') => {
  await app.button('Add a place').tap()
  await expect(app.title).toHaveText('Add a place')
  await app.row(name).tap()
  await expect(app.title).toHaveText('Set the times')
  await setTimes(page, from, to)
  await wait(page)
  await app.button('Save').tap()
  await expect(app.title).toHaveText('Day')
}

test('a known place is added to a day, is still there later, and can be changed and removed', async ({ app, page }) => {
  await app.open()
  // The made-up person of the first visit has nothing to add.
  await app.tab('Day')
  await expect(app.card('What happened')).toBeVisible()
  await expect(app.button('Add a place')).toHaveCount(0)
  await app.load()
  await app.tab('Day')
  const before = await stops(page, 'Canal flat').count()
  await app.button('Add a place').tap()
  await page.getByLabel('Search your places').fill('nowhere')
  await expect(page.getByRole('status')).toHaveText('None of your places is called that.')
  // Typing it differently finds it too.
  await page.getByLabel('Search your places').fill('CANAL')
  await app.row('Canal flat').tap()
  // Nothing is saved until the times can be true, and what was wrong goes away with the next letter.
  await wait(page)
  await app.button('Save').tap()
  await expect(page.getByRole('alert')).toHaveText('Enter the time you arrived.')
  await setTimes(page, '15:00', '14:00')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await wait(page)
  await app.button('Save').tap()
  await expect(page.getByRole('alert')).toContainText('later than')
  await setTimes(page, '15:00', '16:30')
  await wait(page)
  await app.button('Save').tap()
  await expect(app.title).toHaveText('Day')
  await expect(stops(page, 'Canal flat')).toHaveCount(before + 1)
  await expect(stops(page, 'Canal flat').filter({ has: mine(page) })).toContainText(/(15:00|3:00\sPM)[^]*until (16:30|4:30\sPM)[^]*Added by you/)
  // The pages it was added on are done, so a swipe forward doesn't lead into the form again, where Save would add it twice.
  await page.goForward()
  await page.waitForTimeout(500)
  await expect(app.title).toHaveText('Day')
  await expect(mine(page)).toHaveCount(1)
  await page.reload()
  await expect(mine(page)).toHaveCount(1)
  // The folder doesn't know it, and loading that again takes nothing away.
  await app.load()
  await app.tab('Day')
  // Later than when it was added, or a second place would get the same id and hide behind this one.
  await page.clock.setFixedTime(new Date('2026-12-17T09:05:00Z'))
  await mine(page).tap()
  await expect(app.title).toHaveText('Change place')
  await expect(page.getByLabel('Arrived')).toHaveValue('15:00')
  await setTimes(page, '15:20', '')
  await wait(page)
  await app.button('Save').tap()
  await expect(stops(page, 'Canal flat').filter({ has: mine(page) })).toContainText(/15:20|3:20\sPM/)
  await expect(mine(page)).toHaveCount(1)
  await wait(page)
  await mine(page).tap()
  await app.button('Remove this place').tap()
  await expect(app.title).toHaveText('Day')
  await expect(mine(page)).toHaveCount(0)
  await expect(stops(page, 'Canal flat')).toHaveCount(before)
})

test('one pencil changes the name, the kind and the times of an added place at once', async ({ app, page }) => {
  await app.open()
  await app.load()
  await app.tab('Day')
  const saved = await stops(page, 'Canal flat').count()
  // At a minute before every save there, so the row that was added comes first.
  await addFromList(app, page, 'Canal flat', '00:05', '01:00')
  const row = stops(page, 'Canal flat').filter({ has: mine(page) })
  await expect(row.getByRole('button')).toHaveCount(2)
  await expect(row).toContainText('Added by you')
  // The first row that a shortcut saved keeps its own one.
  await expect(page.locator('.story').getByRole('button', { name: 'Rename' })).toHaveCount(1)
  await mine(page).tap()
  await expect(app.title).toHaveText('Change place')
  await expect(page.getByLabel('Name')).toHaveValue('Canal flat')
  await expect(page.getByLabel('Kind of place')).toHaveValue('home')
  // Nothing is stored before Save, so Back leaves everything as it was.
  await page.getByLabel('Name').fill('Harbor flat')
  await wait(page)
  await app.button('Back').tap()
  await expect(stops(page, 'Canal flat')).toHaveCount(saved + 1)
  await wait(page)
  await mine(page).tap()
  await expect(app.title).toHaveText('Change place')
  await page.getByLabel('Name').fill('Harbor flat')
  await page.getByLabel('Kind of place').selectOption('family')
  await setTimes(page, '00:10', '01:00')
  await wait(page)
  await app.button('Save').tap()
  await expect(app.title).toHaveText('Day')
  // As everywhere, a name counts for each visit.
  await expect(stops(page, 'Harbor flat')).toHaveCount(saved + 1)
  await expect(stops(page, 'Canal flat')).toHaveCount(0)
  await expect(stops(page, 'Harbor flat').filter({ has: mine(page) })).toContainText(/until 0?1:00(\sAM)? · Family/)
  // An empty name changes nothing, and the times are saved all the same.
  await wait(page)
  await mine(page).tap()
  await expect(app.title).toHaveText('Change place')
  await page.getByLabel('Name').fill('')
  await setTimes(page, '00:20', '')
  await wait(page)
  await app.button('Save').tap()
  await expect(stops(page, 'Harbor flat').filter({ has: mine(page) })).toContainText(/0:20|12:20\sAM/)
  await expect(stops(page, 'Harbor flat').filter({ has: mine(page) })).toContainText('Family')
})

test('a day with nothing saved opens from the calendar, and a place there counts everywhere', async ({ app, page }, info) => {
  await app.open()
  await app.load(withOldPhotos(info.outputPath('Traces')))
  await app.tab('Day')
  await page.locator('.day-title').tap()
  // Days that are still to come can't be chosen, and are paler than the ones where nothing was saved.
  const ink = (days: string) => page.locator(`.calendar-grid ${days}`).first().evaluate(day => getComputedStyle(day).color)
  const toCome = await ink('button:disabled')
  await page.locator('.calendar').getByLabel('Month', { exact: true }).selectOption('2025-08')
  expect(await ink('button.nothing:enabled')).not.toBe(toCome)
  await page.locator('.calendar').getByRole('button', { name: /\b(9 August|August 9)\b.*, nothing saved$/ }).tap()
  await expect(page.locator('.day-title')).toContainText('2025')
  await expect(page.locator('main')).toContainText('Nothing was saved on this day.')
  // Nothing else stands there, so the button says in words what it does. Beside a list, a plus is enough.
  await expect(app.button('Add a place')).toHaveText('Add a place')
  await addFromList(app, page, 'Canal flat', '10:00', '12:00')
  await expect(page.locator('.day-title')).toContainText('2025')
  await expect(stops(page, 'Canal flat')).toHaveCount(1)
  await expect(app.button('Add a place')).toHaveText('')
  await app.tab('Diary')
  await page.getByLabel('Month').selectOption('2025-08')
  // The only day of that month, right below its heading.
  await expect(page.locator('h2', { hasText: 'August 2025' }).locator('xpath=following::*[contains(@class, "day-row")][1]')).toContainText('Canal flat')
  // It is a part of the backup.
  await app.dataPage('Names and notes')
  await expect(page.locator('main')).toContainText('1 added place')
  await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }) })
  const saving = page.waitForEvent('download')
  await app.button('Save a backup').tap()
  const saved = info.outputPath('backup.json')
  await (await saving).saveAs(saved)
  expect(JSON.parse(readFileSync(saved, 'utf8')).added).toEqual([expect.objectContaining({ day: '2025-08-09', from: '10:00', to: '12:00' })])
})

test('a place that could not be stored says so and keeps its times', async ({ app, page }) => {
  await app.open()
  await app.load()
  await app.tab('Day')
  await app.button('Add a place').tap()
  await app.row('Canal flat').tap()
  await setTimes(page, '15:00', '16:00')
  await refuse(page, true)
  await wait(page)
  await app.button('Save').tap()
  await expect(page.locator('main')).toContainText('This could not be stored.')
  await expect(page.getByLabel('Arrived')).toHaveValue('15:00')
  await refuse(page, false)
  await wait(page)
  await app.button('Save').tap()
  await expect(app.title).toHaveText('Day')
  await expect(mine(page)).toHaveCount(1)
})

test('the times of a place are kept when a new version loads the page again, and thrown away by Back', async ({ app, page }) => {
  await app.open()
  await app.keptOffline()
  await app.load()
  await page.reload()
  await app.tab('Day')
  await app.button('Add a place').tap()
  await app.row('Canal flat').tap()
  await setTimes(page, '15:00', '16:00')
  await app.button('Back').tap()
  await expect(app.title).toHaveText('Add a place')
  await wait(page)
  await app.row('Canal flat').tap()
  await expect(page.getByLabel('Arrived')).toHaveValue('')
  await setTimes(page, '15:30', '')
  // As in `update.spec.ts`: what the browser tells every open window once another version has taken over.
  const loadedAgain = page.waitForEvent('load')
  await page.evaluate(() => { navigator.serviceWorker.dispatchEvent(new Event('controllerchange')) })
  await loadedAgain
  await app.tab('Day')
  await expect(mine(page)).toHaveCount(1)
  await expect(stops(page, 'Canal flat').filter({ has: mine(page) })).toContainText(/15:30|3:30\sPM/)
})

test.describe('with a map', () => {
  test.use({ withMap: true })

  test('a pin on the map adds a new place with a name, and the map is found again as it was', async ({ app, page }) => {
    await app.open()
    await app.load()
    await app.tab('Day')
    await app.button('Add a place').tap()
    await app.row('Choose on the map').tap()
    await expect(app.title).toHaveText('Choose on the map')
    // From this far away, nobody can put a pin on a house.
    await expect(app.button('Use this spot')).toHaveCount(0)
    await app.button('Zoom in here').tap()
    await expect(app.button('Use this spot')).toBeVisible()
    await expect(page.locator('.stage-panel h2')).toHaveText('A new place')
    await wait(page)
    // The tip of the pin is in the middle of what is free of the map.
    const [tip, middle] = await page.evaluate(() => {
      const box = (part: string) => document.querySelector(part)!.getBoundingClientRect()
      return [box('.map-pin').bottom, (box('.stage-top').bottom + (document.querySelector('.map-notice') ?? document.querySelector('.stage-panel')!).getBoundingClientRect().top) / 2]
    })
    expect(Math.abs(tip! - middle!)).toBeLessThan(4)
    await app.button('Use this spot').tap()
    await expect(app.title).toHaveText('Set the times')
    // Back leads to the same part of the map, and forth again.
    await app.button('Back').tap()
    await expect(app.title).toHaveText('Choose on the map')
    await expect(app.button('Use this spot')).toBeVisible()
    await wait(page)
    await app.button('Use this spot').tap()
    await page.getByLabel('Name').fill('Rowing club')
    await setTimes(page, '13:30', '14:30')
    await wait(page)
    await app.button('Save').tap()
    await expect(app.title).toHaveText('Day')
    await expect(stops(page, 'Rowing club').filter({ has: mine(page) })).toContainText(/(13:30|1:30\sPM)[^]*until (14:30|2:30\sPM)/)
    // The map began with all places of that day in what is free of it, so the pin stood in the middle of them. The middle of
    // the whole map is more than a kilometer further south.
    const [spot] = await storedAt(page)
    expect(Math.abs(spot!.lon - 4.88836)).toBeLessThan(0.0005)
    expect(Math.abs(spot!.lat - 52.3531)).toBeLessThan(0.002)
    await expect(page.locator('.stop-marker').filter({ hasText: 'Rowing club' })).toHaveCount(1)
    // Now it is a place like any other, so the pin finds it there, and the list offers it.
    await wait(page)
    await app.button('Add a place').tap()
    await expect(app.row('Rowing club')).toBeVisible()
    await app.row('Choose on the map').tap()
    await app.button('Rowing club: 1 day').tap()
    await expect(app.title).toHaveText('Set the times')
    await expect(page.locator('main h2')).toHaveText('Rowing club')
    await expect(page.getByLabel('Name')).toHaveCount(0)
  })
})
