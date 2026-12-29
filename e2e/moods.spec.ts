import { cpSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { type App, expect, FOLDER, refuse, test } from './app'

test.beforeEach(async ({ app }) => {
  await app.open()
  await app.load()
})

/** Says how the shown day was. */
async function say(app: App, page: Page, mood: 'Great' | 'Good' | 'Okay' | 'Low' | 'Bad') {
  // Nobody chooses in a third of a second. A tap so soon would still count as the second one of a double tap.
  for (const next of ['Add a mood', mood]) {
    await page.waitForTimeout(400)
    await app.button(next).tap()
  }
  await expect(app.button(`Mood: ${mood}. Change`)).toBeVisible()
  // The faces were closed by this tap, so the same goes for whatever is tapped next at this spot, on whichever page.
  await page.waitForTimeout(400)
}

test('a blank face shows five to choose from, and the chosen one stays until it is taken away', async ({ app, page }) => {
  await app.tab('Day')
  const faces = page.getByRole('group', { name: 'Mood' }).getByRole('button')
  await expect(faces).toHaveCount(0)
  // The face says what it is for, so no word stands next to it.
  await expect(app.card('Notes').getByText('Mood')).toHaveCount(0)
  await app.button('Add a mood').tap()
  await expect(faces).toHaveCount(5)
  await expect(app.button('Great')).toBeFocused()
  await app.button('Good').tap()
  await expect(faces).toHaveCount(0)
  await expect(app.button('Mood: Good. Change')).toBeFocused()
  await page.reload()
  // The blank face only comes up for a day that has a mood already.
  await app.button('Mood: Good. Change').tap()
  await expect(faces).toHaveCount(6)
  await expect(app.button('Good')).toHaveAttribute('aria-pressed', 'true')
  await app.button('No mood').tap()
  await expect(app.button('Add a mood')).toBeVisible()
})

test('a double tap on the blank face chooses nothing, and a tap beside the faces closes them', async ({ app, page }) => {
  await app.tab('Day')
  const blank = app.button('Add a mood')
  // To the middle, because at the lower edge it would lie under the tab bar.
  await blank.evaluate(face => face.scrollIntoView({ block: 'center' }))
  const { x, y, width, height } = (await blank.boundingBox())!
  await page.touchscreen.tap(x + width / 2, y + height / 2)
  await page.touchscreen.tap(x + width / 2, y + height / 2)
  await expect(app.button('Bad')).toBeVisible()
  await page.waitForTimeout(400)
  await expect(app.button('Bad')).toBeVisible()
  await app.card('Notes').getByRole('heading').tap()
  await expect(app.button('Bad')).toHaveCount(0)
  await expect(blank).toBeVisible()
})

test('a mood that could not be stored says so, and the face stays as it was', async ({ app, page }) => {
  await app.tab('Day')
  await refuse(page, true)
  await app.button('Add a mood').tap()
  await app.button('Low').tap()
  await expect(app.card('Notes')).toContainText('This could not be stored.')
  await expect(app.button('Add a mood')).toBeVisible()
  await refuse(page, false)
  await say(app, page, 'Low')
  await expect(app.card('Notes')).not.toContainText('This could not be stored.')
  // Whoever stays with the mood that is stored already doesn't need to hear about the other one any more.
  await refuse(page, true)
  await app.button('Mood: Low. Change').tap()
  await page.waitForTimeout(400)
  await app.button('Good').tap()
  await expect(app.card('Notes')).toContainText('This could not be stored.')
  await page.waitForTimeout(400)
  await app.button('Mood: Low. Change').tap()
  await page.waitForTimeout(400)
  await app.button('Low').tap()
  await expect(app.button('Mood: Low. Change')).toBeVisible()
  await expect(app.card('Notes')).not.toContainText('This could not be stored.')
})

test('with large text, a tap below the open faces still does what it says', async ({ app, page }) => {
  await app.tab('Day')
  await say(app, page, 'Good')
  await page.evaluate(() => { document.documentElement.style.fontSize = '34px' })
  await app.button('Mood: Good. Change').tap()
  // Six faces need a row of their own now. When they close, everything below them moves up.
  await expect(app.button('No mood')).toBeVisible()
  await page.waitForTimeout(400)
  await app.button('Add a note').tap()
  await expect(page.locator('textarea')).toBeFocused()
  await expect(app.button('No mood')).toHaveCount(0)
})

test('today is there before its files are, and gets into the diary with its mood', async ({ app, page }) => {
  const row = page.locator('.day-row').first()
  await app.tab('Diary')
  await expect(row).toHaveAttribute('data-day', '2026-12-16')
  await app.tab('Day')
  // The newest finished day, because the last files were saved before the 16th was over.
  await expect(page.locator('.day-title')).toContainText('15')
  await app.button('Today').tap()
  await expect(page.locator('.day-title')).toContainText('17')
  await expect(app.button('Today')).toHaveCount(0)
  await expect(page.getByText('No files are loaded for this day yet.')).toBeVisible()
  await expect(app.button('Later day')).toHaveAttribute('aria-disabled', 'true')
  await say(app, page, 'Great')
  await app.tab('Diary')
  await expect(row).toHaveAttribute('data-day', '2026-12-17')
  await expect(row.getByRole('img', { name: 'Mood: Great' })).toBeVisible()
  // Nobody knows yet whether it has none.
  await expect(row).not.toContainText('No places or steps')
  await page.getByLabel('Search the diary').fill('great')
  await expect(page.locator('.day-row')).toHaveCount(1)
})

test('the memories of today stand below the newest day and today, and any other day has its own', async ({ app, page }, info) => {
  const folder = info.outputPath('Traces')
  cpSync(FOLDER, folder, { recursive: true })
  writeFileSync(join(folder, 'photos-2025.txt'), ['2025-12-16', '2025-12-17'].map(day => `${day}T12:00:00 | 48.2082 | 16.3738`).join('\n'))
  await app.load(folder)
  await app.tab('Day')
  const memories = app.card('On this day')
  // Each engine writes a date in the order of its own region.
  const inDecember = (day: number) => new RegExp(`December ${day}|${day} December`)
  // The newest finished day is the 15th.
  await expect(memories).toContainText(inDecember(17))
  await app.button('Later day').tap()
  await expect(page.locator('.day-title')).toContainText('16')
  await expect(memories).toContainText(inDecember(16))
  await page.waitForTimeout(400)
  await app.button('Later day').tap()
  await expect(page.locator('.day-title')).toContainText('17')
  await expect(memories).toContainText(inDecember(17))
})

test('a trip and the days at a place add up their moods', async ({ app, page }) => {
  const counts = page.locator('.mood-counts')
  await app.tab('Diary')
  await app.button('Trips').tap()
  await page.locator('main .card .list .plain-row').first().tap()
  await expect(app.title).toHaveText('Trip')
  // Nothing about moods stands there while no day has one.
  await expect(counts).toHaveCount(0)
  await page.locator('.day-row').first().tap()
  await expect(app.title).toHaveText('Day')
  await say(app, page, 'Great')
  await page.goBack()
  await expect(app.title).toHaveText('Trip')
  await expect(counts.getByRole('listitem').first()).toHaveText('1')
  await expect(counts.getByRole('img', { name: 'Mood: Great' })).toBeVisible()
  const city = await page.locator('.day-row .day-where b').first().innerText()
  await app.tab('Map')
  await page.getByLabel('Period').selectOption('2026')
  await app.card('Where you spent your days').getByRole('button').filter({ hasText: city }).tap()
  await page.getByRole('button', { name: /^See (all|the)/ }).tap()
  await expect(app.title).toHaveText('Diary')
  await expect(page.locator('.found')).toContainText(city)
  await expect(page.locator('.found .mood-counts li').first()).toHaveText('1')
})

test('a month and a year show their moods, and lead to the days', async ({ app, page }) => {
  await app.tab('Day')
  await say(app, page, 'Good')
  await app.button('Earlier day').tap()
  await say(app, page, 'Bad')
  await app.tab('Diary')
  await page.locator('.month h2 button').first().tap()
  await expect(app.title).toHaveText('Map')
  const mood = page.getByRole('button', { name: 'Mood All 2' })
  const card = page.locator('.card').filter({ has: mood })
  await expect(card).toContainText('On 2 of 16 days.')
  await mood.tap()
  await expect(app.title).toHaveText('Mood Dec 2026')
  const rows = page.locator('.day-row')
  await expect(rows).toHaveCount(2)
  await page.getByRole('button', { name: 'Mood: Bad 1' }).tap()
  await expect(rows).toHaveCount(1)
  await expect(app.card('Days with this mood')).toBeVisible()
  // A day of the calendar opens, and the way back leads to the same choice.
  await page.locator('.calendar-grid').getByRole('button', { name: /\b15\b.*, Good$/ }).tap()
  await expect(page.locator('.day-title')).toContainText('15')
  await page.goBack()
  await expect(app.title).toHaveText('Mood Dec 2026')
  await expect(rows).toHaveCount(1)
  await page.getByRole('button', { name: 'Mood: Bad 1' }).tap()
  await expect(rows).toHaveCount(2)
  await page.goBack()
  await page.getByLabel('Month').selectOption('2026')
  // Until the year is there, the old numbers stay on the screen, and a tap on them doesn't count.
  await expect(card).toContainText(/On 2 of \d{3} days/)
  // The last tap on this card was only a moment ago.
  await page.waitForTimeout(400)
  await mood.tap()
  await expect(app.title).toHaveText('Mood 2026')
  await expect(page.locator('.mood-year .mood-good')).toHaveCount(1)
  await expect(rows).toHaveCount(2)
})
