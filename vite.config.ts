import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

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

/** Writes the program that keeps a copy of the app on the phone (src/sw.js), with the checksum of every file that was built. */
function offlineCopy(): Plugin {
  return {
    name: 'offline-copy',
    apply: 'build',
    writeBundle({ dir = 'dist' }) {
      const names = readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter(entry => entry.isFile())
        .map(entry => join(entry.parentPath, entry.name).slice(join(dir, '/').length).replaceAll('\\', '/'))
        // The version must always come from the network, or it would say what the copy on the phone says.
        .filter(name => !['version.json', 'sw.js'].includes(name))
        .sort()
      const files = names.map(name => [name, `sha256-${createHash('sha256').update(readFileSync(join(dir, name))).digest('base64')}`])
      const program = readFileSync(join(import.meta.dirname, 'src/sw.js'), 'utf8')
      writeFileSync(join(dir, 'sw.js'), `const VERSION = '${BUILT}'\nconst FILES = new Map(${JSON.stringify(files, null, 1)})\n\n${program}`)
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
    offlineCopy(),
  ],
  build: { chunkSizeWarningLimit: 1400 },
})
