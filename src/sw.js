// Keeps a copy of the app on the phone, so it opens without internet. The browser runs this next to the app (src/ui/update.ts).
// The build puts two things above it (vite.config.ts): VERSION, the moment of building, and FILES, the name of every file with
// its checksum.

const { scope } = registration
// Other websites can share the address up to the first slash, and then see each other's copies.
const OURS = `${scope} `
const COPY = OURS + VERSION
const keyOf = name => `${scope}${name}?${FILES.get(name)}`

/** Keeps a file only if its checksum is right. While a new version is being published, the website can still give out an old one. */
async function download(name) {
  const answer = await fetch(scope + name, { cache: 'no-cache', integrity: FILES.get(name) })
  // A page that was reached by a detour can't be given out later.
  if (!answer.ok || answer.redirected) throw new Error(`${name} could not be downloaded`)
  return answer
}

/** One file of this version, from its copy if it is there. The copy of the version before may have the same one. */
async function load(name) {
  const copy = await caches.open(COPY)
  const kept = await copy.match(keyOf(name))
  if (kept) return kept
  const answer = await caches.match(keyOf(name)) ?? await download(name)
  await copy.put(keyOf(name), answer.clone())
  return answer
}

const isWhole = async () => (await (await caches.open(COPY)).keys()).length === FILES.size

/** This version is ready only once all of it is there. The one that runs keeps its own copy until then. */
async function fill() {
  // Safari installs the same version again when only the certificate of its website has changed. Then this is the copy in use.
  if (await isWhole()) return
  // Safari's engine lost files without a word that were stored once more after a try that broke off. So the next try starts
  // anew, and the copy is counted at the end.
  await caches.delete(COPY)
  await Promise.all([...FILES.keys()].map(load))
  if (!await isWhole()) throw new Error('The copy is not complete')
}
addEventListener('install', event => event.waitUntil(fill()))

// It waits until the app says so, because two versions must not run at once.
addEventListener('message', event => { if (event.data?.type === 'SKIP_WAITING') skipWaiting() })

/** Now that this version runs, the older ones go. A newer one may be on its way already. */
async function tidy() {
  for (const name of await caches.keys()) if (name.startsWith(OURS) && name < COPY) await caches.delete(name)
  // Up to 31 December 2026, the library Workbox kept the copy.
  await caches.delete(`workbox-precache-v2-${scope}`)
}
addEventListener('activate', event => event.waitUntil(tidy()))

addEventListener('fetch', event => {
  const { method, mode, url } = event.request
  if (method !== 'GET' || !url.startsWith(scope)) return
  const name = mode === 'navigate' ? 'index.html' : url.slice(scope.length).replace(/[?#].*/, '')
  // Everything else, such as version.json, comes from the network. So does a file that is neither kept nor what this version needs.
  if (FILES.has(name)) event.respondWith(load(name).catch(() => fetch(event.request)))
})
