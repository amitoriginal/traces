import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

/** The privacy promises say that a rule in the app blocks every website but the street map. This is that rule. */
it('lets the published app contact no other website than the street map', () => {
  const config = readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8')
  const policy = config.slice(config.indexOf('const POLICY'), config.indexOf("].join('; ')"))
  expect(policy).toContain("default-src 'none'")
  expect(policy).toContain("connect-src 'self' https://tiles.openfreemap.org")
  expect([...policy.matchAll(/https?:\/\/[^\s'"]+/g)].map(([address]) => address)).toEqual(['https://tiles.openfreemap.org'])
})
