import { expect, FOLDER, test } from './app'

test('a new version waits until someone taps Update, and keeps everything', async ({ app, page, website }) => {
  await app.open()
  await app.keptOffline()
  await app.load()
  // From now on the copy on the phone answers, as every time after the first.
  const looks = website.looks()
  await page.reload()
  await app.writeNote('Before the update')
  // The browser's own look comes first. Otherwise it can find the newer version before anyone taps, and the button is gone.
  await expect.poll(website.looks).toBeGreaterThan(looks)
  // This is gone as soon as the page is loaded again.
  await page.evaluate(() => { Object.assign(window, { old: true }) })
  website.publishNewer()
  await app.dataPage('About Traces')
  await app.button('Check for updates').tap()
  await expect(page.locator('.about')).toContainText('ready')
  await app.tab('Day')
  // It waits for a tap. Taking over by itself would load the page again, but not always at once. Only Safari's engine can
  // show that, because Edge and Chrome let no version take over by itself while a check looks on.
  await page.waitForTimeout(2000)
  expect(await page.evaluate(() => 'old' in window)).toBe(true)
  const loadedAgain = page.waitForEvent('load')
  await app.button('Update to the new version').tap()
  await loadedAgain
  await expect(app.title).toHaveText('Day')
  await expect(page.locator('.day-note')).toHaveText('Before the update')
  await app.dataPage('Loaded files')
  await expect(page.locator('.kind').first()).toBeVisible()
})

test('opens without a connection after the same version was installed again, as Safari does after a new certificate', async ({ app, page, website }) => {
  await app.open()
  await app.keptOffline()
  website.publishAgain()
  const states = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    const states: string[] = []
    await new Promise<void>(done => {
      registration.addEventListener('updatefound', () => {
        const next = registration.installing!
        next.addEventListener('statechange', () => {
          states.push(next.state)
          done()
        })
      })
      void registration.update().catch(() => done())
    })
    return states
  })
  // It is there although nothing could be downloaded, because all of it was there before.
  expect(states).toEqual(['installed'])
  website.goAway()
  await page.reload()
  for (const tab of ['Diary', 'Map', 'Trends', 'Data'] as const) await app.tab(tab)
})

test('a note and a name that are still open are kept when another window switches to the new version', async ({ app, page }) => {
  await app.open()
  await app.keptOffline()
  await app.load()
  await page.reload()
  await app.tab('Day')
  await app.button('Add a note').tap()
  await page.locator('textarea').fill('Half a thought')
  // What the browser tells every open window once another version has taken over. With a real second window, that could take
  // longer than the four seconds the app waits for it, and then only that window was loaded again.
  const switchOver = async () => {
    const loadedAgain = page.waitForEvent('load')
    await page.evaluate(() => { navigator.serviceWorker.dispatchEvent(new Event('controllerchange')) })
    await loadedAgain
  }
  await switchOver()
  await expect(page.locator('.day-note')).toHaveText('Half a thought')
  await app.openName(page.locator('.story').getByRole('button', { name: 'Rename' }).first())
  await page.getByLabel('Name', { exact: true }).fill('Harbor flat')
  await switchOver()
  await app.tab('Day')
  await expect(page.locator('.story')).toContainText('Harbor flat')
})

test('a version that is only half published is not offered until all of it is there, also without a connection', async ({ app, page, website }) => {
  await app.open()
  await app.keptOffline()
  website.publishHalf()
  await app.dataPage('About Traces')
  await app.button('Check for updates').tap()
  await expect(page.locator('.about')).toContainText('could not be downloaded completely')
  website.publishNewer()
  await app.button('Check for updates').tap()
  await expect(app.button('Update').first()).toBeVisible()
  const loadedAgain = page.waitForEvent('load')
  await app.button('Update').first().tap()
  await loadedAgain
  // The first try broke off. In Safari's engine, what it had stored was missing after the second one, and nothing said so.
  await expect(app.title).toHaveText('About Traces')
  website.goAway()
  await page.reload()
  for (const tab of ['Diary', 'Map', 'Trends', 'Data'] as const) await app.tab(tab)
  // Only the newer version is kept now.
  expect(await page.evaluate(async () => {
    const copies = await caches.keys()
    return { copies: copies.length, newer: (await (await caches.match(`${location.origin}/index.html`, { ignoreSearch: true }))?.text())?.endsWith('<!-- newer -->') }
  })).toEqual({ copies: 1, newer: true })
})

test('Update waits until the files that are being read are stored', async ({ app, page, website }) => {
  await app.open()
  await app.keptOffline()
  website.publishNewer()
  await app.dataPage('About Traces')
  await app.button('Check for updates').tap()
  await expect(app.button('Update').first()).toBeVisible()
  await app.tab('Data')
  const picker = page.waitForEvent('filechooser')
  await app.button('Load Traces folder').tap()
  // Reading takes a while here, so that the tap on Update comes in between.
  await page.evaluate(() => {
    const read = File.prototype.text
    File.prototype.text = async function text() {
      await new Promise(done => { setTimeout(done, 300) })
      return read.call(this)
    }
  })
  await (await picker).setFiles(FOLDER)
  await expect(page.locator('.notice.loading')).toBeVisible()
  const loadedAgain = page.waitForEvent('load')
  await page.locator('.update').tap()
  await loadedAgain
  await app.tab('Data')
  await expect(app.row('Loaded files')).toContainText(/\d+ files/)
})
