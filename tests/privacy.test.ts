import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

/** The app promises no tracking, and its Street map card names the one outside address. This rule holds it to both. */
it('lets the published app contact no other website than the street map', () => {
  const config = readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8')
  const list = config.slice(config.indexOf('const POLICY'), config.indexOf("].join('; ')"))
  // Word for word, because one more word such as https: or * would open it to every website.
  expect([...list.matchAll(/^ {2}"(.*)",$/gm)].map(([, rule]) => rule)).toEqual([
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "connect-src 'self' https://tiles.openfreemap.org",
    "worker-src 'self'",
    "manifest-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
  ])
})
