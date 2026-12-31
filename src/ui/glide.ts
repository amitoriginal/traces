/** Whether someone asked the phone for less motion. */
export const prefersStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Scrolls the page smoothly, or at once for someone who asked for less motion. Not every browser looks at that by itself. */
export const glideTo = (top: number) => scrollTo({ top, behavior: prefersStill() ? 'instant' : 'smooth' })
