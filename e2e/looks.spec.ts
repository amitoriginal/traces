import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { type App, expect, test, withOldPhotos } from './app'

// Contrast, names for screen readers, sizes for a finger, and whether everything fits, also with the largest text. The
// engine makes no difference for these, so one is enough.
test.skip(({ browserName }) => browserName !== 'chromium', 'Only in the engine of Chrome')

/** Smaller than a finger needs, cut off, or wider than the screen. */
const misfits = (page: Page) => page.evaluate(() => {
  const name = (e: Element) => `${e.tagName.toLowerCase()} "${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 30)}"`
  // The seven days of a week are lines close together. In the year of colored squares, a tap finds the nearest one.
  const least = (e: Element) => (e.closest('.week-strip') ? 28 : 44)
  const small = [...document.querySelectorAll('button, a, input, select, summary')].filter(e => {
    const { width, height } = e.getBoundingClientRect()
    if (!width || !height || getComputedStyle(e).visibility === 'hidden' || e.closest('.maplibregl-map, .switch, .heat')) return false
    // What lies over a link can make it larger for a finger, as with the number of photos.
    const over = getComputedStyle(e, '::after')
    const larger = (own: number, its: string) => (over.position === 'absolute' && over.pointerEvents !== 'none' ? Math.max(own, parseFloat(its) || 0) : own)
    return Math.round(Math.min(larger(width, over.width), larger(height, over.height))) < least(e)
  })
  // Letters that the edge of their own box hides. What scrolls sideways, such as a table, can be reached.
  const cut = [...document.querySelectorAll('main *, nav *')].filter(e => {
    if (e.closest('.maplibregl-map, svg, select, option') || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent?.trim())) return false
    const { overflowX, overflowY, visibility, position, width } = getComputedStyle(e)
    // Words for screen readers only are a box of one pixel.
    if (visibility === 'hidden' || (position === 'absolute' && parseFloat(width) <= 1)) return false
    return (/hidden|clip/.test(overflowX) && e.scrollWidth > e.clientWidth + 1) || (/hidden|clip/.test(overflowY) && e.scrollHeight > e.clientHeight + 1)
  })
  // The chosen entry of a menu, which ends in dots where it doesn't fit. Letters are measured with the font that the menu has.
  const pen = document.createElement('canvas').getContext('2d')!
  const dotted = [...document.querySelectorAll('select')].filter(e => {
    const { font, paddingLeft, paddingRight } = getComputedStyle(e)
    pen.font = font
    return e.clientWidth > 0 && pen.measureText(e.selectedOptions[0]?.text ?? '').width > e.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight) + 1
  })
  // The titles of pages with Save are short, so with normal text both stand in one line.
  const save = document.querySelector('.head.back .head-tools')
  const isBelow = save && parseFloat(getComputedStyle(document.documentElement).fontSize) < 20 && save.getBoundingClientRect().top >= document.querySelector('h1')!.getBoundingClientRect().bottom
  return [...(isBelow ? ['Save stands below the title'] : []), ...cut.map(e => `cut off: ${name(e)}`), ...dotted.map(e => `ends in dots: ${e.selectedOptions[0]?.text}`), ...small.map(e => `too small: ${name(e)}`), ...(document.documentElement.scrollWidth > document.documentElement.clientWidth ? ['the page is wider than the screen'] : [])]
})

// The buttons on the maps belong to it.
test.use({ withMap: true })

type Look = (screen: string) => Promise<void>

/** Gives a page what makes every measurement come out the same, and returns the one for contrast, names and sizes. */
async function measuring(page: Page, size: number): Promise<Look> {
  // Arial is as wide as its stand-in on Linux, and close to the font of an iPhone. So every computer comes to the same result.
  // Axe can't measure text on a see-through card or on the soft color of the page, and says nothing about it. So the page gets
  // the least favorable of its colors, and the cards what shines through them there. tests/rules.test.ts makes sure that it is this one.
  const ground = 'color-mix(in srgb, var(--events) var(--glow), var(--page))'
  const card = `color-mix(in srgb, #fff var(--card-light), color-mix(in srgb, var(--card-color, var(--surface)) var(--card-fill), ${ground}))`
  // The page's own security rule lets nobody add styles as text, so they come as an object.
  await page.evaluate(css => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(css)
    document.adoptedStyleSheets = [sheet]
  }, `html { font-size: ${size}px !important } * { font-family: Arial, 'Liberation Sans' !important } .card, .tile, .notice { background: ${card} !important } body::before { content: none !important } body { background: ${ground} !important }`)
  return async screen => {
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
    expect.soft(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).slice(0, 3).join(', ')}`), `${screen}, accessibility`).toEqual([])
    expect.soft(await misfits(page), `${screen}, sizes`).toEqual([])
  }
}

/**
 * Every screen, in rounds that can run side by side. None may take more than half a minute on GitHub: a slow computer there needs
 * nearly twice as long, and a check ends after a minute. Only the page about a closed storage is missing.
 */
const ROUNDS: Record<string, (app: App, page: Page, looksRight: Look) => Promise<void>> = {
  'the Data tab and its pages': async (app, page, looksRight) => {
    await looksRight('Data')
    for (const name of ['Shortcuts', 'Loaded files', 'Names and notes', 'Settings', 'About Traces'] as const) {
      await app.dataPage(name)
      await looksRight(name)
    }
    await app.dataPage('Loaded files')
    await page.locator('.kind summary').first().tap()
    await looksRight('Loaded files, one kind unfolded')
    await app.dataPage('Shortcuts')
    await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('refused')) })
    // At the same spot, a tap this soon after the last one would still count as its second one.
    await page.waitForTimeout(400)
    await page.locator('.guide summary').filter({ hasText: 'Save steps' }).tap()
    await app.button('Copy the description of Save steps year').tap()
    await expect(page.getByText('This could not be copied.')).toBeVisible()
    await looksRight('Shortcuts, a description that could not be copied')
  },
  'the Day tab and its pages': async (app, page, looksRight) => {
    await app.tab('Day')
    await app.openName(page.locator('.story').getByRole('button', { name: 'Name this place' }).first())
    await looksRight('Add a name')
    await app.button('Back').tap()
    await expect(app.title).toHaveText('Day')
    await page.locator('.stop-marker').first().tap()
    await app.openName(page.locator('.stage-panel').getByRole('button', { name: 'Rename' }))
    await looksRight('Rename')
    await app.button('Back').tap()
    await expect(app.title).toHaveText('Day')
    await app.button('Add a note').tap()
    await app.button('Add a mood').tap()
    await looksRight('Day')
    await app.button('Good').tap()
    // At the same spot, a tap this soon after the last one would still count as its second one.
    await page.waitForTimeout(400)
    await app.button('Mood: Good. Change').tap()
    await looksRight('Day, another mood')
    await app.button('Cancel').tap()
    // A place that no shortcut has saved: the list, the map with a pin, the times, and changing them later.
    await app.button('Add a place').tap()
    await expect(app.title).toHaveText('Add a place')
    await looksRight('Add a place')
    await app.row('Choose on the map').tap()
    await app.button('Zoom in here').tap()
    await expect(app.button('Use this spot')).toBeVisible()
    await looksRight('Choose on the map')
    await app.button('Use this spot').tap()
    await expect(app.title).toHaveText('Set the times')
    await page.waitForTimeout(400)
    await app.button('Save').tap()
    await expect(page.getByRole('alert')).toBeVisible()
    await looksRight('Set the times')
    await page.getByLabel('Arrived').fill('13:00')
    await page.waitForTimeout(400)
    await app.button('Save').tap()
    await expect(app.title).toHaveText('Day')
    await looksRight('Day, with a place that was added')
    await page.getByRole('button', { name: 'Change this place' }).tap()
    await expect(app.title).toHaveText('Change place')
    await looksRight('Change place')
    await app.button('Remove this place').tap()
    await expect(app.title).toHaveText('Day')
    await page.locator('.day-title').tap()
    await looksRight('Calendar')
  },
  'the Diary, a year and a trip': async (app, page, looksRight) => {
    await app.tab('Day')
    await app.button('Add a mood').tap()
    await app.button('Good').tap()
    await expect(app.button('Mood: Good. Change')).toBeVisible()
    await app.tab('Diary')
    await looksRight('Diary')
    await app.button('Trips').tap()
    await app.row('Your years').tap()
    await looksRight('Trips')
    await app.button('The year 2026').tap()
    await expect(app.title).toHaveText('Map')
    await expect(page.locator('.stage-panel .facts')).toBeVisible()
    await looksRight('A year on the Map')
    for (const [period, title] of [['2026', 'Mood 2026'], ['2026-12', 'Mood Dec 2026']] as const) {
      await page.getByLabel('Month').selectOption(period)
      // While the next period is worked out, the last one stays on the screen, and a tap there doesn't count.
      await expect(app.card('Mood All 1')).toContainText(period === '2026' ? /of \d{3} days/ : /of \d\d days/)
      await page.getByRole('button', { name: /^Mood All/ }).tap()
      await expect(app.title).toHaveText(title)
      await looksRight(title)
      await page.goBack()
      await expect(app.title).toHaveText('Map')
    }
    await page.getByLabel('Month').selectOption('2026')
    await page.getByRole('button', { name: /^Highlights All/ }).tap()
    await expect(app.title).toHaveText('Highlights 2026')
    await looksRight('All highlights of a year')
    await page.goBack()
    await expect(app.title).toHaveText('Map')
    await app.row('2026 recap').tap()
    await expect(page.locator('.deck').getByRole('img')).toHaveCount(5)
    await looksRight('The cards of a year')
    await page.goBack()
    await expect(app.title).toHaveText('Map')
    await app.card('Trips').locator('.plain-row').filter({ hasText: 'Berlin' }).tap()
    await expect(app.title).toHaveText('Trip')
    await app.button('Change days').tap()
    await looksRight('Trip')
    await app.row('Trip recap').tap()
    await expect(page.locator('.deck').getByRole('img')).toHaveCount(3)
    await looksRight('The cards of a trip')
  },
  'the Map and its places': async (app, page, looksRight) => {
    await app.tab('Map')
    await expect(page.locator('.card').first()).toBeVisible()
    await looksRight('Map')
    await app.row('Places without a name').tap()
    // The next place offers the name of this one, however long it is.
    await page.locator('.name-form').getByLabel('Name', { exact: true }).fill('Canoe club of Kirchheimbolanden and its neighbors')
    // A tap this soon after a place came up counts for the one before, and is ignored.
    await page.waitForTimeout(400)
    await app.button('Save').tap()
    await expect(page.locator('.known-names').getByRole('button', { name: /^Canoe club/ })).toBeVisible()
    await expect(page.locator('.known-names button')).toHaveCount(2)
    await looksRight('Name places')
    await app.tab('Map')
    await page.locator('.card .list .plain-row').first().tap()
    await page.getByRole('button', { name: /^See all/ }).tap()
    await expect(app.title).toHaveText('Diary')
    await looksRight('All days at a place')
  },
  Trends: async (app, page, looksRight) => {
    await app.tab('Trends')
    for (const part of ['Overview', 'Cities', 'Movement', 'Screen time']) {
      await app.button(part).tap()
      await expect(page.locator('main .card').first()).toBeVisible()
      await looksRight(part)
    }
  },
}

for (const colorScheme of ['light', 'dark'] as const) {
  for (const size of [17, 34]) {
    for (const [round, visit] of Object.entries(ROUNDS)) {
      test(`${round}, ${colorScheme}, with text at ${size} px`, async ({ app, page }, info) => {
        await page.emulateMedia({ colorScheme })
        await app.open()
        const looksRight = await measuring(page, size)
        if (round === 'Trends') await looksRight('Welcome')
        // Only these show days from years ago.
        await app.load(/Day|Diary|Map/.test(round) ? withOldPhotos(info.outputPath('Traces')) : undefined)
        // A long name without a gap has to fit everywhere, such as the one of this town in Germany.
        await app.tab('Map')
        // This notice comes a moment later and moves the list down, away from a finger that is about to tap it.
        await expect(page.locator('.map-notice')).toBeVisible()
        await page.locator('.card .list .plain-row').first().tap()
        await app.giveName(page.locator('.stage-panel').getByRole('button', { name: /^(Rename|Name this area)$/ }), 'Kirchheimbolanden')
        await expect(page.locator('.stage-panel h2')).toHaveText('Kirchheimbolanden')
        await app.tab('Data')
        await visit(app, page, looksRight)
      })
    }
  }
}

test.describe('where a map can’t be drawn', () => {
  test.use({ withMap: false })
  for (const colorScheme of ['light', 'dark'] as const) {
    // These words stand on the soft color of the page and not on a card.
    test(`the words in its place can be read, ${colorScheme}`, async ({ app, page }) => {
      await page.emulateMedia({ colorScheme })
      await app.open()
      const looksRight = await measuring(page, 17)
      await expect(page.locator('.map-message')).toContainText('could not be shown')
      await looksRight('Without a map')
    })
  }
})
