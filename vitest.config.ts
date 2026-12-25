import { defineConfig } from 'vitest/config'

/** Apart from vite.config.ts, so the test tool doesn't run while the app is built. */
export default defineConfig({
  define: { __BUILT__: JSON.stringify('2026-12-24T12:00:00.000Z') },
  oxc: { jsx: { runtime: 'automatic' } },
  // Far more time than any of them needs, so a slow moment of the computer that publishes doesn't stop it.
  test: { include: ['tests/**/*.test.ts'], testTimeout: 60_000 },
})
