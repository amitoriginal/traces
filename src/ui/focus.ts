/** A form saves before it closes, so what was pressed is gone only after a moment, and later on a busy phone. In milliseconds. */
const LOOKS = [400, 1200, 3000]

/**
 * A button that goes away takes the focus with it, and a screen reader then starts again at the top of the page. So it goes
 * on from the heading of the card that the button was in, or from the title of the page. A button that stays keeps it.
 */
export function keepFocus() {
  let last: Element
  document.addEventListener('click', event => {
    const pressed = (event.target as Element).closest('button, a')
    if (!pressed) return
    last = pressed
    const part = pressed.closest('.card, .stage, .notice')
    const look = () => {
      const now = document.activeElement
      // Once something else was pressed, that decides where the focus goes on.
      if (pressed !== last || pressed.isConnected || (now && now !== document.body)) return
      const heading = (part?.isConnected && part.querySelector<HTMLElement>('h2')) || document.querySelector<HTMLElement>('h1')
      if (!heading) return
      heading.tabIndex = -1
      heading.focus({ preventScroll: true })
    }
    for (const time of LOOKS) setTimeout(look, time)
    // Before the button itself hears of it, because the circles on a map keep a tap to themselves.
  }, true)
}
