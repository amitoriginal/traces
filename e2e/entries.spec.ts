import { cpSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { expect, FOLDER, refuse, test } from './app'

test.beforeEach(async ({ app }) => {
  await app.open()
  await app.load()
})

test('the name of a place, its kind and a note are still there after closing the app', async ({ app, page }) => {
  await app.tab('Day')
  const stop = page.locator('.story li').filter({ has: page.getByRole('button', { name: 'Name this place' }) }).first()
  await stop.getByRole('button', { name: 'Name this place' }).tap()
  const form = page.locator('.name-form').filter({ has: page.getByLabel('Kind of place') })
  await form.getByLabel('Name').fill('Rowing club')
  // A kind saves as soon as it is picked, and what is typed so far along with it.
  await form.getByLabel('Kind of place').selectOption('sport')
  await app.writeNote('Snow at last')
  await page.reload()
  await expect(page.locator('.day-note')).toHaveText('Snow at last')
  await expect(page.locator('.story')).toContainText('Rowing club')
  await expect(page.locator('.story')).toContainText('Sport')
})

test('a place that is only called by its kind has no name any more once the kind is taken away', async ({ app, page }) => {
  await app.tab('Day')
  const stop = page.locator('.story li').filter({ has: page.getByRole('button', { name: 'Name this place' }) }).first()
  const before = await stop.locator('h3').innerText()
  await stop.getByRole('button', { name: 'Name this place' }).tap()
  const kind = page.locator('.story').getByLabel('Kind of place')
  await kind.selectOption('sport')
  await expect(page.locator('.story h3').filter({ hasText: /^Sport$/ }).first()).toBeVisible()
  await kind.selectOption('')
  await expect(page.locator('.story h3').filter({ hasText: /^Sport$/ })).toHaveCount(0)
  await expect(page.locator('.story h3').filter({ hasText: before }).first()).toBeVisible()
})

test('a place called Home is one, without picking its kind', async ({ app, page }) => {
  await app.tab('Day')
  await page.locator('.story').getByRole('button', { name: 'Name this place' }).first().tap()
  const form = page.locator('.name-form').filter({ has: page.getByLabel('Kind of place') })
  const kind = form.getByLabel('Kind of place')
  await expect(kind).toHaveValue('')
  await form.getByLabel('Name', { exact: true }).fill('home')
  await expect(kind).toHaveValue('home')
  // None would change nothing here, so it isn't offered.
  await expect(kind.getByRole('option')).toHaveText(['Home', 'Work', 'Family', 'Friends', 'Sport'])
  await form.getByRole('button', { name: 'Save' }).tap()
  await expect(form).toHaveCount(0)
  await page.reload()
  const row = page.locator('.story li').filter({ has: page.locator('h3', { hasText: /^home$/ }) }).first()
  await row.getByRole('button', { name: 'Rename' }).tap()
  await expect(kind).toHaveValue('home')
  // The kind that the old name said is gone with it.
  await form.getByLabel('Name', { exact: true }).fill('Work')
  await expect(kind).toHaveValue('work')
  await form.getByLabel('Name', { exact: true }).fill('Café Süd')
  await expect(kind).toHaveValue('')
  await form.getByRole('button', { name: 'Save' }).tap()
  await expect(form).toHaveCount(0)
  const renamed = page.locator('.story li').filter({ has: page.locator('h3', { hasText: 'Café Süd' }) }).first()
  await expect(renamed).not.toContainText('Home')
  // A picked kind wins over what the name says, and the typed name stays. A second tap on Save in the same spot has to wait.
  await page.waitForTimeout(400)
  await renamed.getByRole('button', { name: 'Rename' }).tap()
  await form.getByLabel('Name', { exact: true }).fill('Home')
  await kind.selectOption('family')
  await expect(form.getByLabel('Name', { exact: true })).toHaveValue('Home')
  await form.getByRole('button', { name: 'Save' }).tap()
  await expect(form).toHaveCount(0)
  await expect(page.locator('.story li').filter({ has: page.locator('h3', { hasText: /^Home$/ }) }).first()).toContainText('Family')
})

test('in the row of places, a name that was tapped wins over one that was only typed', async ({ app, page }) => {
  await app.tab('Map')
  await app.row('Places without a name').tap()
  const form = page.locator('.name-form')
  const picked = form.getByRole('group', { name: 'Used for other places' }).getByRole('button').first()
  const name = await picked.innerText()
  await form.getByLabel('Name', { exact: true }).fill('Half a na')
  // A second tap this soon would count for the place before.
  await page.waitForTimeout(400)
  await picked.tap()
  await expect(page.locator('.day-title')).toHaveText(/^2 of/)
  await app.button('Place before').tap()
  await expect(page.locator('.stage-panel h2')).toHaveText(name)
  await expect(form.getByLabel('Name', { exact: true })).toHaveValue(name)
})

test('a tapped name that could not be stored stands in the field, and Save tries it again', async ({ app, page }) => {
  await app.tab('Day')
  await page.getByRole('button', { name: 'Name this place' }).first().tap()
  const form = page.locator('.name-form')
  const picked = form.getByRole('group', { name: 'Used for other places' }).getByRole('button').first()
  const name = await picked.innerText()
  await refuse(page, true)
  await picked.tap()
  await expect(form).toContainText('This could not be stored.')
  await expect(form.getByLabel('Name', { exact: true })).toHaveValue(name)
  await refuse(page, false)
  await form.getByRole('button', { name: 'Save' }).tap()
  await expect(form).toHaveCount(0)
})

test('of two tapped names that could not be stored, the last one is what counts later', async ({ app, page }) => {
  await app.tab('Day')
  await page.getByRole('button', { name: 'Name this place' }).first().tap()
  await page.locator('.name-form').getByLabel('Name', { exact: true }).fill('Rowing club')
  await page.locator('.name-form').getByRole('button', { name: 'Save' }).tap()
  await app.tab('Map')
  await app.row('Places without a name').tap()
  const form = page.locator('.name-form'), field = form.getByLabel('Name', { exact: true })
  const known = form.getByRole('group', { name: 'Used for other places' }).getByRole('button')
  const [first, last] = [await known.nth(0).innerText(), await known.nth(1).innerText()]
  await refuse(page, true)
  // A second tap this soon would count for the place before.
  await page.waitForTimeout(400)
  await known.nth(0).tap()
  await expect(form).toContainText('This could not be stored.')
  await expect(field).toHaveValue(first)
  // The field has the name before it is stored. With room again by then, it would be saved after all, and the next place come up.
  const failed = page.waitForEvent('console', message => message.text().startsWith('The name could not be stored'))
  await known.nth(1).tap()
  await failed
  await expect(field).toHaveValue(last)
  await refuse(page, false)
  // The arrow saves what stands in the field.
  await app.button('Next place').tap()
  await expect(page.locator('.day-title')).toHaveText(/^2 of/)
  await app.button('Place before').tap()
  await expect(page.locator('.stage-panel h2')).toHaveText(last)
})

test('a note that nobody saved is kept when the tab is left', async ({ app, page }) => {
  await app.tab('Day')
  await app.button('Add a note').tap()
  await page.locator('textarea').fill('Half a thought')
  await app.tab('Map')
  await app.tab('Day')
  await expect(page.locator('.day-note')).toHaveText('Half a thought')
})

test('a note that could not be stored stays in its form, says so, and is stored with the next try', async ({ app, page }) => {
  await app.tab('Day')
  await app.button('Add a note').tap()
  await page.locator('textarea').fill('Snow at last')
  await refuse(page, true)
  // It is also stored when someone leaves the field, and then nobody waits for an answer.
  await page.locator('textarea').blur()
  await expect(app.card('Notes')).toContainText('This could not be stored.')
  const failed = page.waitForEvent('console', message => message.text().startsWith('The note could not be stored'))
  await app.card('Notes').getByRole('button', { name: 'Save' }).tap()
  await failed
  await expect(app.card('Notes')).toContainText('This could not be stored.')
  await expect(page.locator('textarea')).toHaveValue('Snow at last')
  await refuse(page, false)
  await app.card('Notes').getByRole('button', { name: 'Save' }).tap()
  await expect(page.locator('.day-note')).toHaveText('Snow at last')
})

/** What the phone tells the page when someone switches to another app. */
const putAway = (page: Page) => page.evaluate(() => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' })
  document.dispatchEvent(new Event('visibilitychange'))
})

test('a name that is typed in the row of places is kept when the app is put away', async ({ app, page }) => {
  await app.tab('Map')
  await app.row('Places without a name').tap()
  await page.locator('.name-form').getByLabel('Name').fill('Rowing club')
  await putAway(page)
  await expect(page.locator('.stage-panel h2')).toHaveText('Rowing club')
})

test('a name that could not be stored says so, and is stored on the way to the next place', async ({ app, page }) => {
  await app.tab('Map')
  await app.row('Places without a name').tap()
  const form = page.locator('.name-form')
  await form.getByLabel('Name').fill('Rowing club')
  await refuse(page, true)
  await putAway(page)
  await expect(form).toContainText('This could not be stored.')
  await refuse(page, false)
  await app.button('Next place').first().tap()
  await expect(form.getByLabel('Name')).toHaveValue('')
  await app.button('Place before').tap()
  await expect(page.locator('.stage-panel h2')).toHaveText('Rowing club')
})

test('a backup brings names and notes back on a new phone', async ({ app, page, browser }, info) => {
  await app.writeNote('Snow at last')
  await app.dataPage('Names and notes')
  // Without the share menu of a phone, the browser saves the file.
  await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }) })
  const saving = page.waitForEvent('download')
  await app.button('Save a backup').tap()
  const saved = info.outputPath('backup.json')
  await (await saving).saveAs(saved)
  expect(JSON.parse(readFileSync(saved, 'utf8'))).toMatchObject({ backup: 'Traces', days: expect.arrayContaining([expect.objectContaining({ note: 'Snow at last' })]) })

  const folder = info.outputPath('Traces')
  cpSync(FOLDER, folder, { recursive: true })
  cpSync(saved, join(folder, 'backup.json'))
  const phone = await browser.newContext()
  const other = await phone.newPage()
  const { origin } = new URL(page.url())
  await other.route(url => url.protocol.startsWith('http') && url.origin !== origin, route => route.abort())
  await other.addInitScript(() => localStorage.setItem('welcomed', 'yes'))
  await other.goto(page.url())
  const load = async (from: string) => {
    await other.getByRole('button', { name: 'Data', exact: true }).click()
    const picker = other.waitForEvent('filechooser')
    await other.getByRole('button', { name: 'Load Traces folder' }).click()
    await (await picker).setFiles(from)
  }
  // Someone begins there before the backup has arrived, and writes a note. It must cost neither the old ones nor itself.
  const early = info.outputPath('early')
  cpSync(FOLDER, early, { recursive: true })
  rmSync(join(early, 'backup.json'))
  await load(early)
  await expect(other.locator('.notice:not(.welcome)')).toContainText(/Read \d+ files/, { timeout: 30_000 })
  await other.getByRole('button', { name: 'Day', exact: true }).click()
  await other.getByRole('button', { name: 'Add a note' }).click()
  await other.locator('textarea').fill('First day with the new phone')
  await other.locator('.note-form').getByRole('button', { name: 'Save' }).click()
  await expect(other.locator('.day-note')).toHaveText('First day with the new phone')
  await other.getByRole('button', { name: 'Data', exact: true }).click()
  // The app must not tell anyone to replace a backup that it has never seen.
  await expect(other.locator('.catch-up')).toContainText('If a backup is already there, cancel')
  await load(folder)
  await expect(other.locator('.notice:not(.welcome)')).toContainText('was added to the names and notes in this app', { timeout: 30_000 })
  await other.getByRole('button', { name: 'Diary', exact: true }).click()
  await expect(other.locator('.day-row').filter({ hasText: 'First day with the new phone' })).toHaveCount(1)
  await phone.close()
})
