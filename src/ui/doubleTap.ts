/** A second tap so soon after the first was still meant for the same thing. In milliseconds. */
export const DOUBLE_TAP = 350
/** A finger doesn't hit exactly the same point twice. In CSS pixels. */
const SAME_PLACE = 40

/** Where the last tap was. */
let last = { x: 0, y: 0 }
window.addEventListener('click', ({ clientX, clientY }) => { last = { x: clientX, y: clientY } }, true)

/**
 * What was tapped closes or makes room for another page, and then something else lies under the finger. There, the second
 * tap of a double tap does nothing. Everywhere else, taps count as always.
 */
export function ignoreSecondTap() {
  const from = performance.now()
  const { x, y } = last
  const ignore = (event: MouseEvent) => {
    // By when the finger touched, because a busy phone can tell of it late.
    if (event.timeStamp - from > DOUBLE_TAP) {
      window.removeEventListener('click', ignore, true)
      return
    }
    if (Math.hypot(event.clientX - x, event.clientY - y) > SAME_PLACE) return
    event.preventDefault()
    event.stopPropagation()
  }
  window.addEventListener('click', ignore, true)
}
