import { defineConfig, devices } from '@playwright/test'

/** Someone in Amsterdam with an iPhone 17. On the Home Screen, the app has the whole screen. */
const iphone = { ...devices['iPhone 17'], viewport: { width: 402, height: 874 }, timezoneId: 'Europe/Amsterdam', locale: 'en-GB' }
const online = Boolean(process.env.CI)

/**
 * Taps through the built app like a person, in the engine of Safari and in the one of Chrome. `npm run build` comes first.
 * No check may contact another address, so the street map is always out of reach (e2e/app.ts).
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: online,
  // Once more on GitHub only, where a computer can be slow for a moment. A check that needs it is still named there.
  retries: online ? 1 : 0,
  // When a whole engine doesn't work there, every check would wait for its time to be up, twice.
  maxFailures: online ? 5 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: online ? [['list'], ['github']] : 'list',
  use: { trace: 'retain-on-failure' },
  projects: [
    // What a page with a service worker asks for can't be stopped by a check in this engine. So every other address goes to a
    // place where nobody answers.
    { name: 'safari', use: { ...iphone, proxy: { server: 'http://localhost:1', bypass: 'localhost' } } },
    // On a laptop with Windows, Edge stands in for Chrome, so nothing has to be downloaded for it.
    { name: 'chrome', use: { ...iphone, defaultBrowserType: 'chromium', ...(online ? {} : { channel: 'msedge' }) } },
  ],
})
