import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

// The program that keeps a copy of the app on the phone, with a website and a storage made of maps. That browsers do the same is
// in e2e/update.spec.ts and e2e/start.spec.ts.

const SCOPE = 'https://someone.example/traces/'
const CODE = readFileSync(new URL('../src/sw.js', import.meta.url), 'utf8')
const checksum = (text: string) => `sha256-${createHash('sha256').update(text).digest('base64')}`

type Files = Record<string, string>
interface Happening { request?: { method: string; mode: string; url: string }; data?: unknown; waitUntil?: (work: Promise<unknown>) => void; respondWith?: (answer: Promise<Response>) => void }

/** A phone and a website that both change while the test runs. */
function phone(website: Files) {
  const copies = new Map<string, Map<string, Response>>()
  const state = { online: true, broken: false, detour: false, lost: 'nothing', downloads: [] as string[], remembered: {} as Files }
  const caches = {
    open: async (name: string) => {
      if (state.broken) throw new Error('The storage is broken')
      const copy = copies.get(name) ?? new Map<string, Response>()
      copies.set(name, copy)
      return {
        match: async (url: string) => copy.get(url)?.clone(),
        put: async (url: string, answer: Response) => { if (url.includes(state.lost)) return; copy.set(url, answer) },
        keys: async () => [...copy.keys()].map(url => ({ url })),
      }
    },
    delete: async (name: string) => copies.delete(name),
    keys: async () => [...copies.keys()],
    match: async (url: string) => [...copies.values()].find(copy => copy.has(url))?.get(url)?.clone(),
  }
  const fetch = async (what: string | { url: string }, { integrity, cache }: { integrity?: string; cache?: string } = {}) => {
    if (!state.online) throw new TypeError('Failed to fetch')
    const name = (typeof what === 'string' ? what : what.url).slice(SCOPE.length) || 'index.html'
    state.downloads.push(name)
    // For ten minutes, a browser gives out what it remembers of a website instead of asking again.
    const text = cache === 'no-cache' ? website[name] : state.remembered[name] ?? website[name]
    if (integrity && checksum(text ?? '') !== integrity) throw new TypeError('Failed integrity check')
    return Object.defineProperty(new Response(text ?? 'Not found', { status: text === undefined ? 404 : 200 }), 'redirected', { value: state.detour })
  }
  /** A version of the app, as the build describes it. */
  const version = (files: Files, built = '2026-12-31T10:00:00.000Z') => {
    const listeners = new Map<string, (event: Happening) => void>()
    let skipped = false
    new Function('VERSION', 'FILES', 'registration', 'caches', 'fetch', 'addEventListener', 'skipWaiting', CODE)(
      built, new Map(Object.entries(files).map(([name, text]) => [name, checksum(text)])), { scope: SCOPE }, caches, fetch,
      (name: string, listener: (event: Happening) => void) => listeners.set(name, listener), () => { skipped = true })
    const run = async (name: string) => {
      const work: Promise<unknown>[] = []
      listeners.get(name)!({ waitUntil: w => work.push(w) })
      await Promise.all(work)
    }
    return {
      install: () => run('install'),
      activate: () => run('activate'),
      hears: (data: unknown) => { listeners.get('message')!({ data }); return skipped },
      /** What the page gets, or nothing if the browser is left to ask by itself. */
      ask: async (path: string, { mode = 'no-cors', method = 'GET' } = {}) => {
        let answer: Promise<Response> | undefined
        listeners.get('fetch')!({ request: { method, mode, url: new URL(path, SCOPE).href }, respondWith: a => { answer = a } })
        return answer && (await answer).text()
      },
    }
  }
  return { copies, state, version }
}

const OLD = { 'index.html': 'page 1', 'assets/app-1.js': 'code 1', 'icon.svg': 'drawing' }
const NEW = { 'index.html': 'page 2', 'assets/app-2.js': 'code 2', 'icon.svg': 'drawing' }

it('opens the app without a connection, at every address of its own', async () => {
  const { state, version } = phone(OLD)
  const app = version(OLD)
  await app.install()
  state.online = false
  expect(await app.ask('.', { mode: 'navigate' })).toBe('page 1')
  expect(await app.ask('?day=1#top', { mode: 'navigate' })).toBe('page 1')
  expect(await app.ask('assets/app-1.js')).toBe('code 1')
  expect(await app.ask('icon.svg?again')).toBe('drawing')
})

it('leaves everything else to the browser', async () => {
  const app = phone(OLD).version(OLD)
  await app.install()
  expect(await app.ask('version.json')).toBeUndefined()
  expect(await app.ask('https://tiles.openfreemap.org/planet')).toBeUndefined()
  expect(await app.ask('https://someone.example/others/index.html')).toBeUndefined()
  expect(await app.ask('index.html', { method: 'POST' })).toBeUndefined()
})

it('is ready only once every file is right, and the next try starts anew', async () => {
  const website: Files = { ...NEW, 'index.html': 'page 1' }
  const { copies, state, version } = phone(website)
  await expect(version(NEW).install()).rejects.toThrow()
  await new Promise(done => { setTimeout(done) })
  Object.assign(website, NEW)
  state.downloads = []
  const app = version(NEW)
  await app.install()
  expect(state.downloads.sort()).toEqual(Object.keys(NEW).sort())
  expect([...copies.values()].map(copy => copy.size)).toEqual([3])
  state.online = false
  expect(await app.ask('.', { mode: 'navigate' })).toBe('page 2')
})

it('asks the website itself for a new version, and not what the browser remembers of it', async () => {
  const { state, version } = phone(NEW)
  state.remembered = OLD
  const app = version(NEW)
  await app.install()
  state.online = false
  expect(await app.ask('.', { mode: 'navigate' })).toBe('page 2')
})

it('keeps its copy when the same version is installed again without a connection, as after a new certificate', async () => {
  const { state, version } = phone(OLD)
  const app = version(OLD)
  await app.install()
  state.online = false
  await version(OLD).install()
  expect(await app.ask('.', { mode: 'navigate' })).toBe('page 1')
  expect(await app.ask('assets/app-1.js')).toBe('code 1')
})

it('is not ready when the phone lost a file that it said it had stored', async () => {
  const { state, version } = phone(OLD)
  state.lost = 'icon.svg'
  await expect(version(OLD).install()).rejects.toThrow('not complete')
})

it('is not ready while a file is missing or lies behind a detour', async () => {
  await expect(phone({ 'index.html': 'page 1', 'icon.svg': 'drawing' }).version(OLD).install()).rejects.toThrow()
  const { copies, state, version } = phone(OLD)
  state.detour = true
  await expect(version(OLD).install()).rejects.toThrow('could not be downloaded')
  expect([...copies.values()].flatMap(copy => [...copy.keys()])).toEqual([])
})

it('downloads only what is new, keeps the version that runs until it takes over, and then tidies up', async () => {
  const website: Files = { ...OLD }
  const { copies, state, version } = phone(website)
  const old = version(OLD)
  await old.install()
  const WORKBOX = `workbox-precache-v2-${SCOPE}`
  copies.set(WORKBOX, new Map()).set('https://someone.example/another/ 2026-01-01', new Map())
  Object.assign(website, NEW)
  delete website['assets/app-1.js']
  state.downloads = []
  const next = version(NEW, '2026-12-31T11:00:00.000Z')
  await next.install()
  expect(state.downloads.sort()).toEqual(['assets/app-2.js', 'index.html'])
  state.online = false
  expect(await old.ask('.', { mode: 'navigate' })).toBe('page 1')
  expect(await old.ask('assets/app-1.js')).toBe('code 1')
  await next.activate()
  expect(await next.ask('.', { mode: 'navigate' })).toBe('page 2')
  // What another website at the same address keeps is none of its business.
  expect([...copies].map(([name, copy]) => `${name}: ${copy.size}`).sort()).toEqual(['https://someone.example/another/ 2026-01-01: 0', `${SCOPE} 2026-12-31T11:00:00.000Z: 3`])
})

it('leaves a newer version alone that is on its way while this one takes over', async () => {
  const website: Files = { ...OLD }
  const { state, version } = phone(website)
  const app = version(OLD)
  await app.install()
  Object.assign(website, NEW)
  const next = version(NEW, '2027-01-01T00:00:00.000Z')
  await next.install()
  await app.activate()
  state.online = false
  expect(await next.ask('.', { mode: 'navigate' })).toBe('page 2')
})

it('takes over only when the app says so', () => {
  const app = phone(OLD).version(OLD)
  expect(app.hears(undefined)).toBe(false)
  expect(app.hears({ type: 'another' })).toBe(false)
  expect(app.hears({ type: 'SKIP_WAITING' })).toBe(true)
})

it('fetches a file again that the phone has thrown away', async () => {
  const { copies, state, version } = phone(OLD)
  const app = version(OLD)
  await app.install()
  copies.clear()
  expect(await app.ask('assets/app-1.js')).toBe('code 1')
  state.online = false
  expect(await app.ask('assets/app-1.js')).toBe('code 1')
})

it('opens from the network when the storage is broken or the website has moved on', async () => {
  const website: Files = { ...OLD }
  const { copies, state, version } = phone(website)
  const app = version(OLD)
  await app.install()
  state.broken = true
  expect(await app.ask('.', { mode: 'navigate' })).toBe('page 1')
  state.broken = false
  copies.clear()
  Object.assign(website, NEW)
  expect(await app.ask('.', { mode: 'navigate' })).toBe('page 2')
  // It isn't a file of this version, so it isn't kept as one.
  expect([...copies.values()].flatMap(copy => [...copy.keys()])).toEqual([])
})
