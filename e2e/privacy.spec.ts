import { expect, test } from './app'

// Every check fails when the app asks any address other than its own and the street map (e2e/app.ts). With streets
// switched off, not even that one may be asked.

test.describe('without the copy for offline use', () => {
  // Safari's engine tells nothing about what a page asks for once a service worker runs.
  test.use({ serviceWorkers: 'block' })

  test('with streets switched off, nothing leaves the phone', async ({ app, page, asked }) => {
    await app.open()
    await app.dataPage('Settings')
    const streets = page.getByRole('switch', { name: 'Show streets on maps' })
    await streets.tap()
    // It shows what is stored. Loading the page again before that would leave streets on.
    await expect(streets).not.toBeChecked()
    await page.reload()
    await expect(app.title).toHaveText('Settings')
    await expect(streets).not.toBeChecked()
    // Wherever the app opened first may have shown a map with streets, before they were switched off.
    asked.length = 0
    await app.load()
    await app.writeNote('Snow at last')
    for (const name of ['Map', 'Diary', 'Trends', 'Data', 'Day'] as const) {
      await app.tab(name)
      await expect(page.locator('.card').first()).toBeVisible()
    }
    await app.tab('Diary')
    await page.locator('.day-row').first().tap()
    await expect(app.title).toHaveText('Day')
    // Long enough for a request that comes late.
    await page.waitForTimeout(1500)
    expect(asked).toEqual([])
  })
})

test('the page itself forbids any other address', async ({ app, page }) => {
  await app.open()
  const refused = await page.evaluate(() => fetch('https://example.com/').then(() => 'answered', () => 'refused'))
  expect(refused).toBe('refused')
  const policy = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content')
  expect(policy).toContain("default-src 'none'")
  expect(policy).toContain("connect-src 'self' https://tiles.openfreemap.org")
})

test.describe('with maps', () => {
  test.use({ withMap: true })

  test('a street map that names other servers can’t make the app ask them', async ({ app, page }) => {
    await page.route('https://tiles.openfreemap.org/**', route => route.fulfill({
      headers: { 'access-control-allow-origin': '*' },
      json: { version: 8, sources: { elsewhere: { type: 'geojson', data: 'https://elsewhere.example/points.json' } }, layers: [{ id: 'elsewhere', type: 'circle', source: 'elsewhere' }] },
    }))
    await app.open()
    await expect(page.locator('.map.streets')).toBeVisible()
    // The map library loads this in a worker of its own. Whatever it asks for shows up at the end (e2e/app.ts), as far as
    // the browser tells. Safari's engine doesn't, so there this check can't fail.
    await page.waitForTimeout(1500)
  })
})
