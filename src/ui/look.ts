import { makeStore } from './store'

/** Light or dark: as the device has it, or always one of them. */
export const LOOKS = { auto: 'Automatic', light: 'Light', dark: 'Dark' } as const
export type Look = keyof typeof LOOKS

/** In `localStorage` and not with the other settings, because only this can be read before anything is drawn. */
const KEY = 'look'

function recall(): Look {
  try {
    const saved = localStorage.getItem(KEY) ?? ''
    return Object.hasOwn(LOOKS, saved) ? saved as Look : 'auto'
  } catch {
    return 'auto' // Storage can be blocked. Then the device decides.
  }
}

const query = (mode: string) => `(prefers-color-scheme: ${mode})`
const device = matchMedia(query('dark'))

export const look = makeStore<Look>(recall())
const isDarkNow = () => (look.get() === 'auto' ? device.matches : look.get() === 'dark')

/**
 * Whether the page is dark, as far as someone can see it. When an app goes into the background, an iPhone may switch it to
 * dark and back to take pictures of both for its list of open apps, and each time the map would be built anew.
 */
export const isDark = makeStore(isDarkNow())
const follow = () => { if (!document.hidden) isDark.set(isDarkNow()) }
device.addEventListener('change', follow)
document.addEventListener('visibilitychange', follow)

/** What asks the device for light or dark: parts of styles.css, and the two colors of the screen's edge in index.html. */
let asking: { mode: string; answer: (media: string) => void }[] | undefined

function whatAsks() {
  const rules = [...document.styleSheets].flatMap(sheet => {
    try {
      return [...sheet.cssRules]
    } catch {
      return [] // It could not be loaded, or an extension of the browser added it from elsewhere.
    }
  }).filter(rule => rule instanceof CSSMediaRule)
  const found = [
    ...rules.map(({ media }) => ({ media: media.mediaText, answer: (text: string) => { media.mediaText = text } })),
    ...[...document.querySelectorAll('meta')].map(meta => ({ media: meta.media, answer: (text: string) => { meta.media = text } })),
  ]
  return ['light', 'dark'].flatMap(mode => found.filter(({ media }) => media === query(mode)).map(({ answer }) => ({ mode, answer })))
}

/**
 * Shows the page as chosen. The styles ask the device, so that an app left on Automatic is right without any of this, also in
 * those pictures. A choice answers in the device's place.
 */
export function showLook() {
  const chosen = look.get()
  if (chosen === 'auto' && !asking) return
  asking ??= whatAsks()
  for (const { mode, answer } of asking) answer(chosen === 'auto' ? query(mode) : chosen === mode ? 'all' : 'not all')
  follow()
}

// Another window of the app follows at once.
addEventListener('storage', ({ key }) => {
  if (key !== KEY) return
  look.set(recall())
  showLook()
})

export function chooseLook(next: Look) {
  look.set(next)
  showLook()
  try {
    localStorage.setItem(KEY, next)
  } catch {
    // Then it holds until the app is closed.
  }
}
