import { useLayoutEffect, useRef, type PointerEvent, type ReactNode } from 'react'

/** A finger has to move this far sideways before it drags the lens, so a shaky tap stays a tap. */
const DRAG_START = 8
/** While a finger holds the lens, it is this much larger and magnifies what it passes. */
const HELD_SIZE = 1.1
const HELD_ZOOM = 1.14
/** How much of the way to the finger the lens covers on each frame. */
const FOLLOW = 0.34
const FRAMES = 30

interface LensRowProps<T extends string> {
  className: string
  label: string
  items: { key: T; content: ReactNode }[]
  value: T
  onChange: (value: T) => void
  /** The tab bar moves between screens. Other rows choose what one screen shows. */
  isNavigation?: boolean
}

interface Size { width: number; height: number }
/** The lens in the row: its middle, its size, and how much it magnifies. */
interface Pose extends Size { x: number; y: number; zoom: number }
interface Drag { startX: number; startY: number; x: number; y: number; pose?: Pose; frame?: number }

const mix = (a: number, b: number, share: number) => a + (b - a) * share

/**
 * The lens is laid out once, at the size it has at rest. Everything else is a transform, which the phone moves by
 * itself. So it stays smooth while the next screen is still being built.
 */
const lensTransform = (p: Pose, rest: Size) =>
  `translate(${p.x - p.width / 2}px, ${p.y - p.height / 2}px) scale(${p.width / rest.width}, ${p.height / rest.height})`
/** The copy of the row inside the lens stays where the row is, only magnified around the middle of the lens. */
const copyTransform = (p: Pose, rest: Size) =>
  `scale(${rest.width / p.width}, ${rest.height / p.height}) translate(${p.width / 2 - p.zoom * p.x}px, ${p.height / 2 - p.zoom * p.y}px) scale(${p.zoom})`

/** Speeds up, slows down and stops. A spring runs past its place and comes back, and that looked like a shake. */
const PULL = 7.5
const way = (t: number) => (1 - (1 + PULL * t) * Math.exp(-PULL * t)) / (1 - (1 + PULL) * Math.exp(-PULL))
/** How fast it is at that moment, where 1 is the fastest. The lens grows longer with it, like a drop of water. */
const speed = (t: number) => PULL * t * Math.exp(1 - PULL * t)

const placeOf = (b: HTMLElement): Pose =>
  ({ x: b.offsetLeft + b.offsetWidth / 2, y: b.offsetTop + b.offsetHeight / 2, width: b.offsetWidth, height: b.offsetHeight, zoom: 1 })
const nearest = (places: Pose[], x: number, y: number) => {
  const distances = places.map(p => Math.hypot(p.x - x, p.y - y))
  return distances.indexOf(Math.min(...distances))
}

/** Choices in a row, where a lens of glass marks the chosen one. It glides to a tap, or follows a finger. */
export function LensRow<T extends string>({ className, label, items, value, onChange, isNavigation }: LensRowProps<T>) {
  const row = useRef<HTMLElement>(null)
  const lens = useRef<HTMLSpanElement>(null)
  const copy = useRef<HTMLSpanElement>(null)
  const drag = useRef<Drag>(null)
  const chosen = items.findIndex(i => i.key === value)

  const places = () => [...row.current!.querySelectorAll('button')].map(placeOf)
  const restSize = (): Size => ({ width: lens.current!.offsetWidth, height: lens.current!.offsetHeight })

  /** Where the lens is right now, also in the middle of a movement. */
  const now = (): Pose => {
    if (drag.current?.pose) return drag.current.pose
    const rest = restSize()
    const matrix = (e: HTMLElement) => new DOMMatrix(getComputedStyle(e).transform)
    const [outer, inner] = [matrix(lens.current!), matrix(copy.current!)]
    const [width, height] = [outer.a * rest.width, outer.d * rest.height]
    return { x: outer.e + width / 2, y: outer.f + height / 2, width, height, zoom: inner.a * outer.a }
  }

  const show = (pose: Pose, rest: Size) => {
    lens.current!.style.transform = lensTransform(pose, rest)
    copy.current!.style.transform = copyTransform(pose, rest)
  }

  /** Lays out the lens for the chosen item, without any movement. */
  const settle = () => {
    const all = places()
    const target = all[chosen]
    if (!target) return undefined
    Object.assign(lens.current!.style, { width: `${target.width}px`, height: `${target.height}px` })
    all.forEach((p, i) => Object.assign((copy.current!.children[i] as HTMLElement).style, {
      left: `${p.x - p.width / 2}px`, top: `${p.y - p.height / 2}px`, width: `${p.width}px`, height: `${p.height}px`,
    }))
    show(target, target)
    return target
  }

  const glide = (from: Pose) => {
    const parts = [lens.current!, copy.current!] as const
    parts.forEach(e => e.getAnimations().forEach(a => a.cancel()))
    const to = settle()
    if (!to || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const distance = Math.hypot(to.x - from.x, to.y - from.y)
    const stretch = Math.min(0.3, distance / to.width / 7)
    const poses = Array.from({ length: FRAMES + 1 }, (_, i): Pose => {
      const [done, fast] = [way(i / FRAMES), speed(i / FRAMES)]
      return {
        x: mix(from.x, to.x, done),
        y: mix(from.y, to.y, done),
        width: mix(from.width, to.width, done) * (1 + stretch * fast),
        height: mix(from.height, to.height, done) * (1 - stretch * 0.12 * fast),
        zoom: mix(from.zoom, 1, done) * (1 + 0.1 * Math.min(1, distance / to.width) * fast),
      }
    })
    const timing = { duration: 400 + distance * 0.3, easing: 'linear' }
    parts[0].animate(poses.map(p => ({ transform: lensTransform(p, to) })), timing)
    parts[1].animate(poses.map(p => ({ transform: copyTransform(p, to) })), timing)
    const shine = Math.min(1, distance / to.width)
    parts[0].animate(poses.map((_, i) => ({ opacity: shine * speed(i / FRAMES) })), { ...timing, pseudoElement: '::after' })
  }

  useLayoutEffect(() => {
    // The first time, the lens is simply there.
    if (lens.current!.style.width) {
      const from = now()
      drag.current = null
      glide(from)
    }
    const watcher = new ResizeObserver(() => { if (!drag.current?.pose) settle() })
    watcher.observe(row.current!)
    return () => watcher.disconnect()
    // The place is measured again whenever another item is chosen.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen])

  // A finger can still hold the lens while another one leads to a screen without this row.
  useLayoutEffect(() => () => { drag.current = null }, [])

  /** Catches up with the finger a little on every frame, so the lens follows softly and never jumps. */
  const follow = (held: Drag, rest: Size) => {
    if (drag.current !== held || !held.pose) return
    const all = places()
    const over = all[nearest(all, held.x, held.y)]!
    const edge = over.width / 2 + 4
    const step = (Math.min(Math.max(held.x, edge), row.current!.clientWidth - edge) - held.pose.x) * FOLLOW
    const stretch = Math.min(0.22, Math.abs(step) / 90)
    held.pose = {
      x: held.pose.x + step,
      y: mix(held.pose.y, over.y, FOLLOW),
      width: mix(held.pose.width, over.width * HELD_SIZE * (1 + stretch), FOLLOW),
      height: mix(held.pose.height, over.height * HELD_SIZE * (1 - stretch * 0.2), FOLLOW),
      zoom: mix(held.pose.zoom, HELD_ZOOM, FOLLOW / 2),
    }
    show(held.pose, rest)
    held.frame = requestAnimationFrame(() => follow(held, rest))
  }

  const move = (event: PointerEvent<HTMLElement>) => {
    // A mouse button can be released outside the row, where nothing tells this row about it.
    if (!event.buttons && !drag.current?.pose) drag.current = null
    const held = drag.current
    if (!held) return
    const box = row.current!.getBoundingClientRect()
    Object.assign(held, { x: event.clientX - box.x, y: event.clientY - box.y })
    if (held.pose) return
    const [x, y] = [Math.abs(event.clientX - held.startX), Math.abs(event.clientY - held.startY)]
    if (x < DRAG_START || x < y) return
    held.pose = now()
    row.current!.setPointerCapture(event.pointerId)
    row.current!.dataset.dragging = ''
    follow(held, restSize())
  }

  const end = (event: PointerEvent<HTMLElement>) => {
    const held = drag.current
    if (!held?.pose) {
      drag.current = null
      return
    }
    cancelAnimationFrame(held.frame!)
    delete row.current!.dataset.dragging
    const next = event.type === 'pointerup' ? items[nearest(places(), held.x, held.y)]!.key : value
    // With a new choice, the lens glides on from under the finger as soon as the row knows about it.
    if (next !== value) return onChange(next)
    drag.current = null
    glide(held.pose)
  }

  const Row = isNavigation ? 'nav' : 'div'
  return (
    <Row
      ref={node => { row.current = node }}
      className={`lens-row ${className}`}
      role={isNavigation ? undefined : 'group'}
      aria-label={label}
      onPointerDown={e => { if (e.isPrimary) drag.current = { startX: e.clientX, startY: e.clientY, x: 0, y: 0 } }}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
    >
      {items.map(({ key, content }) => (
        <button key={key} {...(isNavigation ? { 'aria-current': key === value ? 'page' as const : undefined } : { 'aria-pressed': key === value })} onClick={() => onChange(key)}>{content}</button>
      ))}
      {/* The lens shows the row a second time, in the color of a chosen item, and a little larger while it moves. */}
      <span ref={lens} className="lens" aria-hidden="true">
        <span ref={copy} className="lens-copy">{items.map(({ key, content }) => <span key={key}>{content}</span>)}</span>
      </span>
    </Row>
  )
}
