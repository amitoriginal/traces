import { BUILT } from '../built'
import { keepDrafts } from './drafts'
import { makeStore, useStore } from './store'

/** Coming back to the app looks for a new version, but not more often than this. */
const LOOK_AGAIN = 15 * 60 * 1000
/** If the new version doesn't take over within this time, the copy on the phone is thrown away and loaded anew. */
const TAKES_OVER = 4000

/**
 * The published app runs from a copy on the phone (`src/sw.js`), so it works without internet. A new version is downloaded next to that
 * copy and waits, because two versions must not run at once. In Safari it takes over when the page was closed. An app on
 * the Home Screen has no reload button and is hardly ever closed, so it needs a button of its own.
 *
 * `unknown` means that nobody looked yet, and `none` that there is no such copy, as on the development server. While a new
 * version is being published, the website still gives out some old files. Then its download is `incomplete`.
 */
export type UpdateState = 'none' | 'unknown' | 'looking' | 'downloading' | 'newest' | 'ready' | 'incomplete' | 'unreachable'

const state = makeStore<UpdateState>('none')
let registration: ServiceWorkerRegistration | undefined
let lookedAt = 0

function set(next: UpdateState) {
  // Once a new version waits, nothing can make it old again.
  if (state.get() !== 'ready') state.set(next)
}

/**
 * Whether the published version is another one than this. Safari downloads the app again when only the certificate of the
 * website has changed, and an Update button that changes nothing would be a riddle.
 */
async function isAnother() {
  const { built } = (await (await fetch('./version.json', { cache: 'no-store' })).json()) as { built?: string }
  return built !== BUILT
}

/** Offers the version that waits, if it really is another one. Without a connection nobody can tell, so it asks again later. */
async function offer() {
  try {
    set((await isAnother()) ? 'ready' : 'newest')
  } catch {
    set('unreachable')
  }
}

/**
 * Follows a version that is being downloaded until it waits. The very first copy replaces nothing, so it is no update. The
 * page itself can come from the network while there is a copy already, as in the session that made it.
 */
function follow(worker: ServiceWorker | null) {
  if (!worker || !registration?.active) return
  set('downloading')
  worker.addEventListener('statechange', () => {
    if (worker.state === 'installed') void offer()
    else if (worker.state === 'redundant') set('incomplete')
  })
}

/** Loads the page again once every open note is stored. It never waits long, because the files of this version may be gone. */
async function loadAgain() {
  await Promise.race([keepDrafts(), new Promise(done => setTimeout(done, 1500))])
  location.reload()
}

/** Starts to watch for new versions. Called once, before the app is drawn. */
export function watchForUpdates() {
  const workers = navigator.serviceWorker
  // Only the published app has a copy (src/sw.js), and only over a safe connection or on the computer itself.
  if (!workers || import.meta.env.DEV) return
  // The app itself comes first. Where the phone refuses, as when it is full, the app still runs from the network.
  addEventListener('load', () => { workers.register('./sw.js').catch(() => {}) })
  void workers.ready.then(found => {
    registration = found
    lookedAt = Date.now()
    set('unknown')
    if (found.waiting) void offer()
    else follow(found.installing)
    found.addEventListener('updatefound', () => follow(found.installing))
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && registration && Date.now() - lookedAt > LOOK_AGAIN) void lookForUpdate()
  })
  // Also when another window switched to the new version, because the files of the old one are gone then.
  let running = Boolean(workers.controller)
  workers.addEventListener('controllerchange', () => {
    if (running) void loadAgain()
    running = true
  })
}

export async function lookForUpdate() {
  if (!registration || ['ready', 'looking', 'downloading'].includes(state.get())) return
  lookedAt = Date.now()
  set('looking')
  try {
    await registration.update()
    // With a new version, `updatefound` has already said so. One can also be waiting since an earlier look.
    if (registration.waiting) await offer()
    else if (!registration.installing) set('newest')
  } catch {
    set('unreachable')
  }
}

/**
 * Lets the waiting version take over, which loads the page again. The app then opens where it was. Others have seen this
 * fail in Safari. Then the copy on the phone goes, and the page comes from the network with the new version. The loaded
 * data lies elsewhere and stays.
 */
export function switchToUpdate() {
  const waiting = registration?.waiting
  // Another window may have switched already.
  if (!waiting) return location.reload()
  // A page from the network isn't told when another version takes over, so it listens to that version itself.
  if (!navigator.serviceWorker.controller) waiting.addEventListener('statechange', () => { if (waiting.state === 'activated') location.reload() })
  waiting.postMessage({ type: 'SKIP_WAITING' })
  setTimeout(async () => {
    try {
      // Only with a connection, or nothing would be left to open. This file is never part of the copy, so an answer
      // really comes from the network. The page itself would be answered by the copy, also without internet.
      await fetch('./version.json', { cache: 'no-store' })
      await registration?.unregister()
    } finally {
      location.reload()
    }
  }, TAKES_OVER)
}

/** Switches to the waiting version. That loads the page again, so what is still being typed or read is stored first. */
export async function update() {
  await keepDrafts()
  switchToUpdate()
}

export const useUpdate = () => useStore(state)
