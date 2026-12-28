/** A second tap so soon after the first was still meant for the same thing. In milliseconds. */
export const DOUBLE_TAP = 350
/** A finger doesn't hit exactly the same point twice. In CSS pixels. */
const SAME_PLACE = 40

/**
 * What was tapped closes, and what stands below it moves up under the finger. There, the second tap of a double tap does
 * nothing. Everywhere else, taps count as always.
 */
export function ignoreSecondTap({ x, y }: { x: number; y: number }) {
  const from = performance.now()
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
