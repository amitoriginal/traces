import { useMemo } from 'react'
import { makeStore, useStore } from '../ui/store'

const COLORS = ['surface', 'ink-2', 'line', 'axis', 'steps', 'steps-line', 'screen', 'screen-line', 'places', 'photos', 'water', 'land', 'border'] as const

export type Theme = Record<(typeof COLORS)[number], string>

const darkMode = matchMedia('(prefers-color-scheme: dark)')

/**
 * Whether the page is dark, as far as someone can see it. When an app goes into the background, an iPhone may switch it to
 * dark and back to take pictures of both for its list of open apps, and each time the map would be built anew.
 */
const isDark = makeStore(darkMode.matches)
const look = () => { if (!document.hidden) isDark.set(darkMode.matches) }
darkMode.addEventListener('change', look)
document.addEventListener('visibilitychange', look)

/** The colors from styles.css, for charts and the map, which cannot read CSS variables themselves. */
export function useTheme(): Theme {
  const dark = useStore(isDark)
  return useMemo(() => {
    void dark
    const styles = getComputedStyle(document.documentElement)
    return Object.fromEntries(COLORS.map(name => [name, styles.getPropertyValue(`--${name}`).trim()])) as Theme
  }, [dark])
}
