import type { Page } from '@playwright/test'
import { expect, MORNING_AFTER, test } from './app'

// What the buttons, menus and fields do.

test.beforeEach(async ({ app }) => {
  await app.open()
  await app.load()
})

test('the arrows and the calendar lead to a day, and play runs through it', async ({ app, page }) => {
  await app.tab('Day')
  const title = page.locator('.day-title')
  await expect(title).toContainText('15')
  await app.button('Earlier day').tap()
  await expect(title).toContainText('14')
  await app.button('Later day').tap()
  await expect(title).toContainText('15')
  await title.tap()
  await page.getByRole('region', { name: 'Choose a day' }).getByRole('button', { name: /\b5 December|December 5\b/ }).tap()
  await expect(title).toContainText(/\b5\b/)
  await app.button('Play the day').tap()
  await expect(app.button('Pause')).toBeVisible()
  await expect(page.locator('output')).not.toHaveText('Whole day')
})

test('the diary is searched and goes to a month', async ({ app, page }) => {
  await app.tab('Diary')
  await page.getByLabel('Month').selectOption('2026-11')
  await expect.poll(app.scrolled).toBeGreaterThan(500)
  const all = await page.locator('.day-row').count()
  await page.getByLabel('Search the diary').fill('project')
  await expect(page.locator('.found')).toBeVisible()
  await expect(page.locator('.day-row')).not.toHaveCount(all)
  expect(await page.locator('.day-row').count()).toBeGreaterThan(0)
  for (const row of await page.locator('.day-row').all()) await expect(row).toContainText(/project/i)
})

test('the name of a trip and names of places are kept', async ({ app, page }) => {
  await app.tab('Diary')
  await app.button('Trips').tap()
  await page.locator('main .card .list .plain-row').first().tap()
  await expect(app.title).toHaveText('Trip')
  await app.giveName(page.getByRole('button', { name: /^(Rename|Name this trip)$/ }), 'With Lena')
  await expect(app.title).toHaveText('Trip')
  await expect(page.locator('.trip-title h2')).toHaveText('With Lena')
  await app.tab('Map')
  await app.row('Places without a name').tap()
  const place = page.locator('.day-picker .day-title')
  await expect(place).toContainText('1 of')
  // Nobody types a name in a third of a second. A tap so soon would still count as one on the page before.
  await page.waitForTimeout(400)
  await page.getByLabel('Name', { exact: true }).fill('Boathouse')
  await app.button('Save').tap()
  await expect(place).toContainText('2 of')
  await page.reload()
  // The diary was left with the trip open.
  await app.tab('Diary', 'Trip')
  await expect(page.locator('.trip-title h2')).toHaveText('With Lena')
  await app.dataPage('Names and notes')
  // A place and both notes come from the backup in the folder. One of them was the mark of a day once.
  await expect(page.locator('main')).toContainText('2 place names, your home city, 2 notes and 1 trip name')
})

test('a trip gets another first and last day, and its page stays with it', async ({ app, page }) => {
  await app.tab('Diary')
  await app.button('Trips').tap()
  await page.locator('main .card .list .plain-row').first().tap()
  const [days, name] = [page.locator('.day-picker .day-title'), page.locator('.trip-title h2')]
  const [first, last] = [page.getByLabel('First day'), page.getByLabel('Last day')]
  const [daysBefore, nameBefore] = [await days.textContent(), await name.textContent()]
  await app.button('Change days').tap()
  const [from, to] = [await first.inputValue(), await last.inputValue()]
  const rows = await page.locator('.day-row').count()
  // Neighbors in a menu are days in a row, so the one before and the one after are asked for by their place in it.
  const beside = (menu: typeof first, by: number) => menu.evaluate((select, by) => (select as HTMLSelectElement).options[(select as HTMLSelectElement).selectedIndex + by]!.value, by)
  const earlier = await beside(first, -1)
  await first.selectOption(earlier)
  await expect(days).not.toHaveText(daysBefore!)
  await expect(first).toHaveValue(earlier)
  // The trip still says where it went, and not that it was at home on its first day.
  await expect(name).toHaveText(nameBefore!)
  await expect(page.locator('.day-row')).toHaveCount(rows + 1)
  // Now the day that the page was opened with is no longer part of it.
  await first.selectOption(to)
  await expect(page.locator('.day-row')).toHaveCount(1)
  await expect(app.title).toHaveText('Trip')
  await expect(last).toHaveValue(to)
  await page.waitForTimeout(400)
  await app.button('Done').tap()
  await expect(first).toBeHidden()
  await page.reload()
  await expect(app.title).toHaveText('Trip')
  await expect(page.locator('.day-row')).toHaveCount(1)
  await app.button('Change days').tap()
  await first.selectOption(from)
  await expect(days).toHaveText(daysBefore!)
  await expect(page.locator('.day-row')).toHaveCount(rows)
  await app.dataPage('Names and notes')
  await expect(page.locator('main')).toContainText(/\d+ chosen trip days/)
})

test('a key that is held down leaves no other trip behind', async ({ app, page, browserName }) => {
  test.skip(browserName !== 'chromium', "In Safari's engine, the keys open the menu.")
  const trips = page.locator('main .card .list .plain-row')
  await app.tab('Diary')
  await app.button('Trips').tap()
  await expect(trips.first()).toBeVisible()
  const count = await trips.count()
  await trips.first().tap()
  await app.button('Change days').tap()
  const first = page.getByLabel('First day')
  const before = await first.inputValue()
  await first.focus()
  for (const key of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown']) await page.keyboard.press(key)
  await page.waitForTimeout(600)
  // The menu goes on working, and takes back whatever came out of that.
  await first.selectOption(before)
  await expect(first).toHaveValue(before)
  await page.waitForTimeout(600)
  await app.button('Back').tap()
  await expect(trips).toHaveCount(count)
})

test('the number of photos opens Photos, on a trip and on a day that has some', async ({ app, page }) => {
  const link = (what: string) => page.getByRole('link', { name: `Open Photos at this ${what}` })
  const runs = (day: string) => `shortcuts://run-shortcut?name=Show%20photos&input=text&text=${day}T00%3A00%3A00%2B01%3A00`
  // A day without photos has nothing to open.
  await app.tab('Day')
  await expect(page.locator('.facts')).toBeVisible()
  await expect(link('day')).toHaveCount(0)
  await app.tab('Diary')
  await app.button('Trips').tap()
  await page.locator('main .card .list .plain-row').filter({ hasText: 'Vienna' }).tap()
  await expect(link('trip')).toHaveAttribute('href', runs('2026-02-19'))
  // The number above the words belongs to it.
  const isOnNumber = () => page.locator('.facts > div').filter({ hasText: 'photos' }).locator('dd').evaluate(number => {
    const { left, top, height } = number.getBoundingClientRect()
    return document.elementFromPoint(left + 4, top + height / 2)?.closest('a')?.getAttribute('aria-label')
  })
  // To the middle, because at the lower edge the tabs lie above it.
  await link('trip').evaluate(e => e.scrollIntoView({ block: 'center' }))
  expect(await isOnNumber()).toBe('Open Photos at this trip')
  await page.locator('.day-row').first().tap()
  await expect(link('day')).toHaveAttribute('href', runs('2026-02-19'))
})

test('another city can be home, and glass can be solid', async ({ app, page }) => {
  await app.tab('Trends')
  await app.button('Cities').tap()
  const home = page.getByLabel('Home city', { exact: true })
  await expect(home).toBeVisible()
  const other = (await home.locator('option:not(:checked)').first().textContent())!
  await home.selectOption({ label: other })
  await expect(home.locator('option:checked')).toHaveText(other)
  await app.dataPage('Settings')
  await page.getByRole('switch', { name: 'Solid instead of glass' }).tap()
  await expect(page.locator('html')).toHaveClass(/solid/)
  await page.reload()
  await expect(page.locator('html')).toHaveClass(/solid/)
  // A light map has light colors of its own, and they are solid too.
  const [pane, surface] = await page.evaluate(() => {
    const part = document.body.appendChild(document.createElement('i'))
    part.dataset.look = 'light'
    const colors = ['--glass-panel', '--surface'].map(name => getComputedStyle(part).getPropertyValue(name))
    part.remove()
    return colors
  })
  expect(pane).toBe(surface)
  await app.tab('Trends')
  await expect(home.locator('option:checked')).toHaveText(other)
})

test('the share menu gets the backup, as on an iPhone', async ({ app, page }) => {
  await app.writeNote('Snow at last')
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => true })
    Object.defineProperty(navigator, 'share', { value: async ({ files }: { files?: File[] }) => { Object.assign(window, { shared: files?.[0] && [files[0].name, await files[0].text()] }) } })
  })
  await app.dataPage('Names and notes')
  await app.button('Save a backup').tap()
  const shared = () => page.evaluate(() => (window as { shared?: [string, string] }).shared)
  await expect.poll(shared).toEqual(['backup.json', expect.stringContaining('Snow at last')])
})

test('a map reaches down to the tabs, and the page still shows that it goes on', async ({ app, page }) => {
  const reaches = async () => {
    await expect(page.locator('.stage:not(.plain)')).toBeVisible()
    // Asked again until the page is laid out for what just changed.
    await expect(async () => {
      const [stage, card, tabs] = await page.evaluate(() => [
        document.querySelector('.stage')!.getBoundingClientRect().bottom,
        document.querySelector('.stage ~ .card')!.getBoundingClientRect().top,
        document.querySelector('.tabs')!.getBoundingClientRect().top,
      ])
      expect(stage).toBeGreaterThan(tabs! - 40)
      expect(card).toBeLessThan(tabs! - 8)
    }).toPass({ timeout: 5000 })
  }
  await app.tab('Day')
  await reaches()
  await app.tab('Map')
  await reaches()
  // A box stands on the map only when it has something to say.
  await expect(page.locator('.stage-panel')).toHaveCount(0)
  await page.getByLabel('Period').selectOption('2026')
  await reaches()
  await expect(page.locator('.stage-panel')).toHaveCount(1)
  await app.tab('Diary')
  await page.locator('.month h2 button').first().tap()
  await expect(app.title).toHaveText('Map')
  await reaches()
  // The title gets a second row, and the map moves down by it. It must not take the box behind the tabs.
  const lower = () => page.locator('.stage').evaluate(stage => Math.round(stage.getBoundingClientRect().top + scrollY))
  await page.evaluate(() => { document.documentElement.style.fontSize = '20px' })
  await expect.poll(lower).toBeGreaterThan(30)
  await reaches()
  await page.evaluate(() => { document.documentElement.style.fontSize = '' })
  await app.tab('Diary')
  await app.button('Trips').tap()
  await page.locator('main .card .list .plain-row').first().tap()
  await expect(app.title).toHaveText('Trip')
  await reaches()
})

test.describe('on the map', () => {
  test.use({ withMap: true, serviceWorkers: 'block' })

  test('a circle opens its place, and leads to all days there', async ({ app, page }) => {
    await app.tab('Map')
    const circle = page.locator('.bubble').first()
    const name = (await circle.getAttribute('aria-label'))!.split(':')[0]!
    await circle.tap()
    await expect(page.locator('.stage-panel h2')).toHaveText(name)
    await expect(page.locator('.bubble.chosen')).toHaveAttribute('aria-pressed', 'true')
    await page.getByRole('button', { name: /^See all/ }).tap()
    await expect(page.locator('.found h2')).toHaveText(name)
  })

  test('a place on the Map closes with a second tap, with one beside it, and with another period', async ({ app, page }) => {
    await app.tab('Map')
    await page.getByLabel('Period').selectOption('2026')
    const [circle, panel] = [page.locator('.bubble[aria-label^="Berlin"]'), page.locator('.stage-panel')]
    const [name, numbers] = [panel.locator('h2'), panel.locator('.facts')]
    const open = async () => {
      // The second tap of a double tap is ignored.
      await page.waitForTimeout(450)
      await circle.tap()
      await expect(name).toHaveText('Berlin')
      await expect(numbers).toHaveCount(0)
      await page.waitForTimeout(450)
    }
    const beside = async (taps = 1) => {
      const { x, y } = (await circle.boundingBox())!
      for (let i = 0; i < taps; i++) await page.touchscreen.tap(x - 60, y - 20)
    }
    await expect(numbers).toContainText('steps')
    await open()
    await circle.tap()
    await expect(numbers).toBeVisible()
    await expect(page.locator('.bubble.chosen')).toHaveCount(0)
    await open()
    await beside()
    await expect(numbers).toBeVisible()
    // With a new name it is still open, and a month without this place closes it.
    await open()
    await app.giveName(app.button('Rename').or(app.button('Name this area')), 'Lena’s city')
    await expect(page.locator('.stage-panel h2')).toHaveText('Lena’s city')
    await page.getByLabel('Month').selectOption('2026-02')
    await expect(numbers).toBeVisible()
    await page.getByLabel('Month').selectOption('2026')
    await expect(page.locator('.bubble[aria-label^="Lena’s city"]')).toBeVisible()
    await expect(numbers).toBeVisible()
  })

  test('a double tap opens a place, and one beside it zooms in and closes nothing', async ({ app, page }) => {
    // From within the page, because the browser sends a second tap only when the page is done with the first one. On a slow computer
    // that is too late. A finger doesn't wait, and its tap says when it touched, however late the page hears of it.
    const twice = async (x: number, y: number) => {
      await page.evaluate(([x, y]) => new Promise<void>(done => {
        const tap = (kind = 'click') => new MouseEvent(kind, { bubbles: true, cancelable: true, clientX: x, clientY: y, detail: 1 })
        const send = (event: MouseEvent) => document.elementFromPoint(x, y)!.dispatchEvent(event)
        const touched = performance.now() + 60
        send(tap())
        setTimeout(() => {
          send(Object.defineProperty(tap(), 'timeStamp', { value: touched }))
          send(tap('dblclick'))
          done()
        }, 60)
      }), [x, y] as const)
      await page.waitForTimeout(900)
    }
    const name = page.locator('.stage-panel h2')
    const middle = async (mark: string) => {
      const { x, y, width, height } = (await page.locator(mark).first().boundingBox())!
      return [x + width / 2, y + height / 2] as const
    }
    await app.tab('Day')
    await expect(page.locator('.stop-marker').first()).toBeVisible()
    await page.waitForTimeout(900)
    await twice(...await middle('.stop-marker'))
    await expect(name).toHaveCount(1)
    await app.tab('Map')
    await expect(page.locator('.bubble').first()).toBeVisible()
    await page.waitForTimeout(900)
    await twice(...await middle('.bubble[aria-label^="Berlin"]'))
    await expect(name).toHaveText('Berlin')
    const apart = async () => {
      const [[a, b], [c, d]] = [await middle('.bubble[aria-label^="Berlin"]'), await middle('.bubble[aria-label*="Vienna"]')]
      return Math.hypot(a - c, b - d)
    }
    const [x, y] = await middle('.bubble[aria-label^="Berlin"]')
    const before = await apart()
    await twice(x - 60, y - 20)
    expect(await apart()).toBeGreaterThan(before * 1.2)
    await expect(name).toHaveText('Berlin')
  })

  test('the street map names who made it, and tiles come from no other server', async ({ app, page, asked }) => {
    await streets(page, asked)
    await app.tab('Data')
    await app.tab('Map')
    await expect(app.button('Switch to 2D')).toBeVisible()
    await expect(page.locator('.maplibregl-ctrl-attrib')).toContainText('OpenStreetMap')
    // The style names two servers for its tiles. What the page asked for is looked at in the end (e2e/app.ts).
    await expect.poll(() => asked.filter(url => url.includes('/made-up/')).length).toBeGreaterThan(0)
  })
})

/** A street map that also names another server for its tiles, as one could that was taken over. */
async function streets(page: Page, asked: string[]) {
  const headers = { 'access-control-allow-origin': '*' }
  const style = {
    version: 8,
    sources: { map: { type: 'vector', tiles: ['https://elsewhere.example/{z}/{x}/{y}.pbf', 'https://tiles.openfreemap.org/made-up/{z}/{x}/{y}.pbf'], maxzoom: 14, attribution: '© OpenStreetMap contributors' } },
    layers: [{ id: 'land', type: 'background', paint: { 'background-color': '#dcead0' } }, { id: 'roads', type: 'line', source: 'map', 'source-layer': 'transportation' }],
  }
  await page.route('https://tiles.openfreemap.org/**', async route => {
    const url = route.request().url()
    asked.push(url)
    return url.endsWith('/styles/liberty') ? route.fulfill({ headers, json: style }) : route.fulfill({ headers, contentType: 'application/x-protobuf', body: '' })
  })
}

test('a finger that scrolls over the bars picks no day, one that slides along them or rests on one does', async ({ app, page }) => {
  await app.tab('Trends')
  const chart = app.card('Steps a day').locator('.chart')
  await chart.scrollIntoViewIfNeeded()
  await expect(chart.locator('svg')).toBeVisible()
  /** What a finger does, so far away from the middle of the chart. */
  const touch = (type: string, x: number, y: number) => chart.evaluate(async (box, [type, x, y]) => {
    const { left, top, width, height } = box.getBoundingClientRect()
    const target = document.elementFromPoint(left + width / 2, top + height / 2)!
    const finger = { identifier: 1, target, clientX: left + width / 2 + x, clientY: top + height / 2 + y }
    const touches = type === 'touchend' ? [] : [finger]
    // Safari's engine lets no page make a real one.
    target.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), { touches, targetTouches: touches, changedTouches: [finger] }))
    await new Promise(requestAnimationFrame)
  }, [type, x, y] as const)
  /** A finger that goes from the middle of the chart to somewhere else, step by step. */
  const drag = async (x: number, y: number) => {
    await touch('touchstart', 0, 0)
    for (let step = 1; step <= 6; step++) await touch('touchmove', x * step / 6, y * step / 6)
    await touch('touchend', x, y)
  }
  const readout = page.locator('.day-readout').first()
  await drag(4, -90)
  await page.waitForTimeout(300)
  await expect(readout).toContainText('Tap a bar to see its day.')
  await drag(60, 3)
  await expect(readout.getByRole('button', { name: 'Open day' })).toBeVisible()
  // The box over the bars opens at once, also for a finger that stays longer than a tap. The line below has to follow.
  const before = await readout.innerText()
  await touch('touchstart', 110, 0)
  await page.clock.setFixedTime(MORNING_AFTER.getTime() + 1000)
  await touch('touchend', 110, 0)
  await expect(readout).not.toHaveText(before)
  await expect(chart).toContainText((await readout.innerText()).match(/[\d.,\u202f\u2019]+/)![0])
})

test('the focus goes on from the card when the button that had it is gone', async ({ app, page }) => {
  await app.writeNote('Snow at last')
  await expect(app.card('Notes').getByRole('heading', { name: 'Notes' })).toBeFocused()
  await app.button('Edit the note').tap()
  await expect(page.locator('textarea')).toBeFocused()
  // On a busy phone, storing takes longer and the button goes later.
  await page.evaluate(() => {
    const [card, title, button] = ['section', 'h2', 'button'].map(name => document.createElement(name)) as [HTMLElement, HTMLElement, HTMLElement]
    Object.assign(card, { className: 'card' })
    Object.assign(title, { textContent: 'Slow' })
    Object.assign(button, { className: 'button', textContent: 'Save slowly', onclick: () => { setTimeout(() => { button.remove() }, 900) } })
    card.append(title, button)
    document.querySelector('main')!.append(card)
  })
  await app.button('Save slowly').tap()
  await expect(page.getByRole('heading', { name: 'Slow' })).toBeFocused()
})

test('a description for Siri is copied whole, and shown where that is refused', async ({ app, page }) => {
  await app.dataPage('Shortcuts')
  await page.evaluate(() => { navigator.clipboard.writeText = text => { document.title = text; return Promise.resolve() } })
  await page.locator('.guide summary').filter({ hasText: 'Save steps' }).tap()
  const [steps, year] = [page.locator('.siri:visible').first(), page.locator('.siri:visible').last()]
  await app.button('Copy the description of Save steps').tap()
  await expect(steps.getByRole('status')).toContainText('Copied. In Shortcuts, tap +')
  await expect(page).toHaveTitle(/^Create a shortcut named "Save steps" .* 7\. Save the text .* don't show the result\.$/)
  // Only the last one is what comes out when pasting.
  await app.button('Copy the description of Save steps year').tap()
  await expect(year.getByRole('status')).toContainText('Copied.')
  await expect(steps.getByRole('status')).toHaveText('On iOS 27, Siri makes it from a description.')
  await expect(page).toHaveTitle(/^Create a shortcut named "Save steps year"/)
  await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('refused')) })
  await app.button('Copy the description of Save steps').tap()
  await expect(steps.getByRole('status')).toContainText('This could not be copied.')
  await expect(steps.locator('pre')).toContainText('Create a shortcut named "Save steps" with exactly these steps')
})
