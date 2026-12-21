import react from '@vitejs/plugin-react'
import { type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

const POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  // The street map is the one outside address. The app only contacts it while its switch is on.
  "connect-src 'self' https://tiles.openfreemap.org",
  "worker-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

/**
 * Adds a security rule to the published page: it may only load files from its own address and may not
 * contact any other server, apart from the street map. The development server needs a live connection, so it goes without.
 */
function localOnly(): Plugin {
  return {
    name: 'local-only',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY }, injectTo: 'head-prepend' }],
  }
}

export default defineConfig({
  // Relative paths, so the app works at any address, including a GitHub Pages project page.
  base: './',
  // The moment of building, shown at the end of the Data tab.
  define: { __BUILT__: JSON.stringify(new Date().toISOString()) },
  plugins: [
    react(),
    localOnly(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      includeAssets: ['apple-touch-icon.png', 'icon.svg'],
      manifest: {
        name: 'Traces',
        short_name: 'Traces',
        description: 'Where the days go. Your own iPhone data, kept on your iPhone.',
        display: 'standalone',
        start_url: '.',
        scope: '.',
        background_color: '#f2f2f7',
        theme_color: '#f2f2f7',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          // Android may cut a circle out of this one, so its drawing is smaller.
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,json}'],
        maximumFileSizeToCacheInBytes: 6_000_000,
      },
    }),
  ],
  build: { chunkSizeWarningLimit: 1400 },
  test: { include: ['tests/**/*.test.ts'] },
})
