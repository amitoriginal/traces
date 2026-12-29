import { useMemo } from 'react'
import { isDark } from '../ui/look'
import { useStore } from '../ui/store'

const COLORS = ['surface', 'ink-2', 'line', 'axis', 'steps', 'steps-line', 'screen', 'screen-line', 'places', 'photos', 'water', 'land', 'border'] as const

export type Theme = Record<(typeof COLORS)[number], string> & { dark: boolean }

/** The colors from styles.css, for charts and the map, which cannot read CSS variables themselves. */
export function useTheme(): Theme {
  const dark = useStore(isDark)
  return useMemo(() => {
    const styles = getComputedStyle(document.documentElement)
    return { ...Object.fromEntries(COLORS.map(name => [name, styles.getPropertyValue(`--${name}`).trim()])), dark } as Theme
  }, [dark])
}
