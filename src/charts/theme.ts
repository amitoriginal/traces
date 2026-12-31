import { useMemo } from 'react'
import { isDark } from '../ui/look'
import { useStore } from '../ui/store'

const COLORS = ['surface', 'ink', 'ink-2', 'line', 'axis', 'steps', 'steps-line', 'screen', 'screen-line', 'places', 'photos', 'water', 'land', 'border'] as const

export type Theme = Record<(typeof COLORS)[number], string> & { dark: boolean }

/** The colors from styles.css, for charts and the map, which cannot read CSS variables themselves. A map can stay light. */
export function useTheme(staysLight = false): Theme {
  const dark = useStore(isDark) && !staysLight
  return useMemo(() => {
    // Only what stands on the page has colors. This is there for no longer than it takes to read them.
    const swatch = document.body.appendChild(document.createElement('i'))
    if (!dark) swatch.dataset.look = 'light'
    const styles = getComputedStyle(swatch)
    const theme = { ...Object.fromEntries(COLORS.map(name => [name, styles.getPropertyValue(`--${name}`).trim()])), dark } as Theme
    swatch.remove()
    return theme
  }, [dark])
}
