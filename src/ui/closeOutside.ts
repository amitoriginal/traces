import { useEffect, useEffectEvent, type RefObject } from 'react'

/**
 * For something that is open for a moment, such as the calendar. A tap beside it or the Escape key closes it, and `byKey`
 * says which. What stands next to it, in the same box, counts as part of it: that is where the button is that opened it.
 *
 * It closes with the tap, and not when the finger comes down. What lies below may move up then, and the finger would lift from
 * something else. It hears of the tap before the page does, because what was tapped inside may be gone a moment later.
 */
export function useCloseOutside(opened: RefObject<HTMLElement | null>, onClose: (byKey: boolean) => void) {
  const close = useEffectEvent(onClose)
  useEffect(() => {
    const outside = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !opened.current?.parentElement?.contains(event.target as Node)) close(event instanceof KeyboardEvent)
    }
    document.addEventListener('click', outside, true)
    document.addEventListener('keydown', outside)
    return () => {
      document.removeEventListener('click', outside, true)
      document.removeEventListener('keydown', outside)
    }
  }, [opened])
}
