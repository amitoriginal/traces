/**
 * The Data tab runs these shortcuts by their names, so the setup guide gives them exactly these names. Renaming one
 * on the iPhone, or here, breaks its button.
 */
export const SAVE_STEPS = 'Save steps'
/** A copy of Save steps that asks for a year and saves all of it, for past years and after a long break. */
export const SAVE_STEPS_YEAR = 'Save steps year'
export const SAVE_SCREEN_TIME = 'Save screen time'

/**
 * A link that opens the Shortcuts app and runs a shortcut, with a day as its input
 * ([Apple](https://support.apple.com/guide/shortcuts/run-a-shortcut-from-a-url-apd624386f42/ios)). It only opens an app
 * on the same iPhone, so nothing is sent anywhere.
 */
export function runShortcut(name: string, day?: string) {
  const input = day ? `&input=text&text=${encodeURIComponent(day)}` : ''
  return `shortcuts://run-shortcut?name=${encodeURIComponent(name)}${input}`
}
