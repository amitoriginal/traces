import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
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

/**
 * Shows nothing until the app has started. The page is empty until then anyway, and with dark chosen on a light phone it would
 * be bright for a moment. Vite writes this script tag itself and drops the attribute from index.html.
 */
function noFlash(): Plugin {
  return {
    name: 'no-flash',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: html => {
        const waiting = html.replace('<script type="module"', '<script type="module" blocking="render"')
        if (waiting === html) throw new Error('The page has no script that it could wait for.')
        return waiting
      },
    },
  }
}

/** The moment of building, which is the version of the app. */
const BUILT = new Date().toISOString()

/** Publishes the version next to the app, so a running copy can tell whether a newer one is really there. */
function versionFile(): Plugin {
  return {
    name: 'version-file',
    apply: 'build',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ built: BUILT }) })
    },
  }
}

export default defineConfig({
  // Relative paths, so the app works at any address, including a GitHub Pages project page.
  base: './',
  define: { __BUILT__: JSON.stringify(BUILT) },
  plugins: [
    react(),
    localOnly(),
    noFlash(),
    versionFile(),
    VitePWA({
      // A new version waits until the app says so (src/ui/update.ts).
      registerType: 'prompt',
      injectRegister: 'script-defer',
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
        // Must always come from the network, or it would say what the copy on the phone says.
        globIgnores: ['**/version.json'],
        // Every part of the app with its checksum. While a new version is being published, the website can still give out an old file,
        // and a phone that kept such a mix would show an empty page until the version after that.
        manifestTransforms: [entries => ({ manifest: entries.map(entry => ({ ...entry, integrity: `sha256-${createHash('sha256').update(readFileSync(`dist/${entry.url}`)).digest('base64')}` })) })],
      },
    }),
  ],
  build: { chunkSizeWarningLimit: 1400 },
})
