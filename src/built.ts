/** When this copy of the app was built, set by Vite. The Data tab and About Traces show it, so it's clear whether the newest one runs. */
declare const __BUILT__: string

export const BUILT = typeof __BUILT__ === 'string' ? __BUILT__ : new Date().toISOString()
