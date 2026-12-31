/** From the middle of a photo dot to its edge, in px. */
const EDGE = 8
/** A finger needs 44 px, so it can be this far from the middle of a dot. */
const FINGER = 22

/** A photo dot on the screen, and the place that it belongs to. */
export interface Dot { x: number; y: number; place: string }

/**
 * The photo dot that a finger means, which is the nearest one: how far its edge is from the finger, and the dots of other
 * places that lie on it, because then nobody can tell which place is meant.
 */
export function dotUnder(dots: Dot[], finger: { x: number; y: number }) {
  const from = (a: { x: number; y: number }) => (b: Dot) => Math.hypot(a.x - b.x, a.y - b.y)
  let index = -1
  let away = FINGER
  for (const [i, px] of dots.map(from(finger)).entries()) if (px <= away) [index, away] = [i, px]
  const dot = dots[index]
  if (!dot) return undefined
  const between = from(dot)
  return { index, gap: Math.max(0, away - EDGE), others: dots.flatMap((other, i) => (other.place !== dot.place && between(other) < 2 * EDGE ? [i] : [])) }
}
