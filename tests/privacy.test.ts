import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

/** The app promises no tracking, and its Street map card names the one outside address. This rule holds it to both. */
it('lets the published app contact no other website than the street map', () => {
  const config = readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8')
  const policy = config.slice(config.indexOf('const POLICY'), config.indexOf("].join('; ')"))
  expect(policy).toContain("default-src 'none'")
  expect(policy).toContain("connect-src 'self' https://tiles.openfreemap.org")
  expect([...policy.matchAll(/https?:\/\/[^\s'"]+/g)].map(([address]) => address)).toEqual(['https://tiles.openfreemap.org'])
})
