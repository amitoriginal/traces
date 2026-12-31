import { cpSync, mkdirSync, readdirSync, readFileSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, FOLDER, test } from './app'

const files = readdirSync(FOLDER).length

test('the folder takes the place of the made-up person, and a second time only news are read', async ({ app, page }) => {
  await app.open()
  await app.load()
  await expect(app.notice).toContainText(`Read ${files} files`)
  await expect(page.locator('.tag')).toHaveCount(0)
  await expect(app.row('Loaded files')).toContainText(`${files} files`)
  await app.button('Close').tap()
  await app.load()
  await expect(app.notice).toContainText(`Nothing new. ${files} files had not changed since the last load.`)
})

test('a recap that is open while files load never mixes old cards with new ones', async ({ app, page }, info) => {
  await app.open()
  // Reading waits until the recap is open.
  await page.evaluate(() => {
    const read = File.prototype.text
    let isAllowed = Promise.resolve()
    File.prototype.text = async function () {
      await isAllowed
      return read.call(this)
    }
    addEventListener('hold', () => { isAllowed = new Promise(go => { addEventListener('read', () => go(), { once: true }) }) })
  })
  const pictures = page.locator('.deck').getByRole('img')
  const loadWithRecap = async (folder: string, count: number) => {
    await page.evaluate(() => dispatchEvent(new Event('hold')))
    await app.tab('Data')
    const picker = page.waitForEvent('filechooser')
    await app.button('Load Traces folder').tap()
    await (await picker).setFiles(folder)
    await app.tab('Map')
    await page.getByLabel('Period').selectOption('2026')
    await app.row('2026 recap').tap()
    await expect(pictures).toHaveCount(count)
    await page.locator('.deck li').last().evaluate(card => card.scrollIntoView({ block: 'nearest', inline: 'center' }))
    await expect(page.locator('.deck-dots i').last()).toHaveClass('on')
    await page.evaluate(() => dispatchEvent(new Event('read')))
  }
  // The made-up person has one card more. Their pages close once own files are here.
  await loadWithRecap(FOLDER, 6)
  await expect(app.title).toHaveText('Map', { timeout: 30_000 })
  await expect(app.row('2026 recap')).toBeVisible()
  const folder = info.outputPath('Traces')
  cpSync(FOLDER, folder, { recursive: true })
  for (const name of ['places-2026-11.txt', 'places-2026-12.txt']) {
    writeFileSync(join(folder, name), readFileSync(join(folder, name), 'utf8').replace(/ \| 5\d\.\d+ \| \d+\.\d+ \| (?!Amsterdam)[^|\r\n]+/g, ' | 52.3702 | 4.8952 | Amsterdam'))
  }
  const photos = join(folder, 'photos-2026-12-16.txt')
  writeFileSync(photos, readFileSync(photos, 'utf8').replace(/ \| 48\.\d+ \| 16\.\d+/g, ' | 52.3702 | 4.8952'))
  // Own pages stay open. Without its trips, the same year has one card less.
  await loadWithRecap(folder, 5)
  await expect(pictures.first()).toHaveAccessibleName(/^Card 1 of 4\. My year so far\. 350 days so far\. Some assembly still required\.$/, { timeout: 30_000 })
  await expect(app.title).toHaveText('Recap')
  await expect(pictures).toHaveCount(4)
  await expect(page.locator('.deck-dots i').first()).toHaveClass('on')
  await expect(app.button('Share')).toBeVisible()
})

test('a file that can’t be read is named, and the others still count', async ({ app, page }, info) => {
  const folder = info.outputPath('Traces')
  cpSync(FOLDER, folder, { recursive: true })
  writeFileSync(join(folder, 'health-2026-12-09.txt'), 'steps\nyesterday\n4000\n')
  await app.open()
  await app.load(folder)
  await expect(app.notice).toContainText('1 file had a problem')
  await app.dataPage('Loaded files')
  await expect(page.locator('main .card').first()).toContainText('health-2026-12-09.txt')
  await app.tab('Diary')
  await expect(page.locator('.day-row').first()).toBeVisible()
})

test('says that no more places are saved, although photos still come with one', async ({ app, page }, info) => {
  const folder = info.outputPath('Traces')
  cpSync(FOLDER, folder, { recursive: true })
  const places = join(folder, 'places-2026-12.txt')
  writeFileSync(places, readFileSync(places, 'utf8').split(/\r?\n/).filter(line => line < '2026-12-11').join('\n'))
  writeFileSync(join(folder, 'photos-2026-12-17.txt'), [11, 12, 13, 14, 15, 16].map(day => `2026-12-${day}T12:00:00 | 52.36800 | 4.90421`).join('\n'))
  await app.open()
  await app.load(folder)
  await expect(page.locator('.catch-up')).toContainText(/No place was saved after Thu,? (10 Dec|Dec 10)\./)
  await expect(page.getByRole('link', { name: 'Open Save places' })).toHaveAttribute('href', 'shortcuts://open-shortcut?name=Save%20places')
  await expect(page.locator('.coverage > div').filter({ hasText: 'Places' })).toContainText(/\d+ days missing/)
})

test('a week after the folder was loaded, nothing is called missing that may lie there already', async ({ app, page }) => {
  await app.open()
  await app.load()
  await page.clock.setFixedTime(new Date('2026-12-24T10:00:00+01:00'))
  await page.reload()
  await app.tab('Data')
  await expect(page.locator('.catch-up')).toContainText('Steps are missing after')
  await expect(page.locator('.catch-up')).not.toContainText(/Screen time|place/)
})

test('after a long break, the box still says what to run once its button was tapped', async ({ app, page }) => {
  await page.clock.setFixedTime(new Date('2027-03-05T10:00:00+01:00'))
  await app.open()
  await app.load()
  // No browser here has the Shortcuts app.
  await page.evaluate(() => { addEventListener('click', event => { if ((event.target as Element).closest('a[href^="shortcuts:"]')) event.preventDefault() }, true) })
  const box = page.locator('.catch-up')
  await expect(box).toContainText('That is too long ago for Save steps. Run Save steps year for 2026, then for 2027.')
  await expect(box).toContainText('so run Save photos year from 2026-12-16 as well.')
  await box.getByRole('link', { name: 'Run Save steps year' }).tap()
  await box.getByRole('link', { name: 'Run Save photo places' }).tap()
  await expect(box).toContainText('Run Save steps year for 2026, then for 2027. Once Save steps year is done, load the Traces folder')
  await expect(box).toContainText('so run Save photos year from 2026-12-16 as well. Once Save photo places is done, load the Traces folder')
})

test('a single file leaves the others in the list', async ({ app, page }) => {
  await app.open()
  await app.load()
  await app.dataPage('Loaded files')
  const picker = page.waitForEvent('filechooser')
  await app.button('Choose single files').tap()
  await (await picker).setFiles(join(FOLDER, 'places-2026-12.txt'))
  await expect(app.notice).toContainText(/Read 1 file:|Nothing new\./)
  await expect(page.getByRole('heading', { name: `${files} loaded files` })).toBeVisible()
})

test('loaded files stand by kind, with the day they go up to, and a tap unfolds them', async ({ app, page }, info) => {
  const folder = info.outputPath('Traces')
  cpSync(FOLDER, folder, { recursive: true })
  // The clock of the camera was wrong for the second one.
  writeFileSync(join(folder, 'photos-2026-12-17.txt'), ['2026-12-14', '2031-01-01'].map(day => `${day}T12:00:00 | 52.36800 | 4.90421`).join('\n'))
  // When a copy counts as changed depends on the computer, so each gets a time of its own. One was changed after all others.
  // They are minutes apart, because Safari's engine on Windows can be a second off.
  readdirSync(folder).sort().forEach((name, i) => utimesSync(join(folder, name), new Date(), new Date(2026, 11, name === 'screentime-2026-12-12.txt' ? 17 : 16, 0, i)))
  await app.open()
  await app.load(folder)
  await app.dataPage('Loaded files')
  const kinds = page.locator('.kind')
  await expect(kinds).toHaveText([/^Steps8 files, up to/, /^Places2 files, up to/, /^Photos2 files, up to (14 Dec|Dec 14)File/, /^Screen time21 files, up to (15 Dec|Dec 15)File/, /^Calendar1 file, up to/, /^Backups1 fileFile/])
  await expect(page.locator('td:visible')).toHaveCount(0)
  await kinds.nth(3).locator('summary').tap()
  await expect(page.locator('td:visible')).toHaveCount(2 * 21)
  await expect(page.locator('td:visible').first()).toHaveText('screentime-2026-12-12.txt')
  await expect(page.locator('td:visible').nth(2)).toHaveText('screentime-2026-12-15.txt')
})

test('a file without anything to use says nothing about days, as those on the screen are made up', async ({ app, page }, info) => {
  const folder = info.outputPath('Traces')
  mkdirSync(folder)
  writeFileSync(join(folder, 'health-2026-12-09.txt'), 'steps\n')
  await app.open()
  await app.tab('Data')
  const picker = page.waitForEvent('filechooser')
  await app.button('Load Traces folder').tap()
  await (await picker).setFiles(folder)
  await expect(app.notice).toContainText('1 file had a problem')
  await app.dataPage('Loaded files')
  await expect(page.locator('.kind summary')).toHaveText('Steps1 file')
})

test('Safari is told that only the Home Screen keeps everything', async ({ app, page }) => {
  const hint = page.getByText('First put Traces on the Home Screen.')
  await app.open()
  await app.tab('Data')
  await expect(app.button('Load Traces folder')).toBeVisible()
  await expect(hint).toHaveCount(0)
  await app.noted('"tab":"data"')
  for (const [standalone, count] of [[false, 1], [true, 0]] as const) {
    await page.addInitScript(is => { Object.defineProperty(navigator, 'standalone', { configurable: true, value: is }) }, standalone)
    await page.reload()
    await expect(app.button('Load Traces folder')).toBeVisible()
    await expect(hint).toHaveCount(count)
  }
})

test('a double tap on Delete only asks', async ({ app, page }) => {
  await app.open()
  await app.load()
  await app.dataPage('About Traces')
  await page.evaluate(() => {
    const press = () => [...document.querySelectorAll('button')].findLast(b => /^Delete/.test(b.textContent ?? ''))?.click()
    // The second tap comes the moment the question is there. After a time, it could be late on a slow computer.
    new MutationObserver((_, watcher) => {
      if (![...document.querySelectorAll('button')].some(b => b.textContent === 'Delete everything')) return
      watcher.disconnect()
      press()
    }).observe(document.body, { subtree: true, childList: true })
    press()
  })
  await expect(app.button('Delete everything')).toBeVisible()
  // Long enough for everything to be gone.
  await page.waitForTimeout(900)
  await expect(page.getByText('Traces deleted everything')).toHaveCount(0)
  await app.tab('Diary')
  await expect(page.locator('.day-row').first()).toBeVisible()
  await expect(page.locator('.tag')).toHaveCount(0)
})

test('deleting takes everything away after a question', async ({ app, page }) => {
  await app.open()
  await app.load()
  await app.writeNote('Snow at last')
  await app.dataPage('About Traces')
  await app.button('Delete all data').tap()
  const answer = page.locator('main').getByRole('button', { name: /^Delete/ }).last()
  // The answer only counts after a moment, so a double tap can't give it by accident.
  await expect(async () => {
    // On a slow computer it can be gone already, and the words come a moment later.
    if (await answer.isVisible()) await answer.tap({ timeout: 1000 })
    await expect(page.getByText('Traces deleted everything')).toBeVisible({ timeout: 1000 })
  }).toPass({ timeout: 15_000 })
  await app.tab('Diary')
  await expect(page.locator('.tag')).toHaveText('Sample')
  // The made-up person would hide a note that is still there. With files of one's own, it would show again.
  await app.load()
  await app.tab('Day')
  await expect(app.button('Add a note')).toBeVisible()
  await app.tab('Diary')
  await expect(page.getByText('Snow at last')).toHaveCount(0)
})
