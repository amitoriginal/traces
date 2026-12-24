import type { DayKey } from './types'

const DAY_MS = 86_400_000

export function toDayKey(d: Date): DayKey {
  const month = String(d.getMonth() + 1).padStart(2, '0')
  return `${d.getFullYear()}-${month}-${String(d.getDate()).padStart(2, '0')}`
}

/** True for text that starts with a date that really exists, with or without a time after it. */
export function isIsoDate(text: string) {
  if (!/^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}.*)?$/.test(text)) return false
  const day = text.slice(0, 10)
  const parsed = new Date(`${day}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === day
}

/** Days are handled in UTC so that clock changes never add or drop one. */
export const dayNumber = (day: DayKey) => Math.round(Date.parse(`${day}T00:00:00Z`) / DAY_MS)

export const addDays = (day: DayKey, n: number): DayKey =>
  new Date((dayNumber(day) + n) * DAY_MS).toISOString().slice(0, 10)

export const daysBetween = (from: DayKey, to: DayKey) => dayNumber(to) - dayNumber(from)

/** 0 = Monday … 6 = Sunday. */
export const weekday = (day: DayKey) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7

export const isWeekend = (day: DayKey) => weekday(day) >= 5

export const weekStart = (day: DayKey): DayKey => addDays(day, -weekday(day))

/**
 * The start of a day on this phone, with its time zone, such as 2026-12-12T00:00:00+01:00. A date alone may be taken as
 * midnight in London, hours away from midnight here.
 */
export function startOfDay(day: DayKey) {
  const [year, month, date] = day.split('-').map(Number)
  const ahead = -new Date(year, month - 1, date).getTimezoneOffset()
  const two = (n: number) => String(Math.floor(Math.abs(n))).padStart(2, '0')
  return `${day}T00:00:00${ahead < 0 ? '-' : '+'}${two(ahead / 60)}:${two(ahead % 60)}`
}

/** Every day of a month such as 2026-12. */
export function daysOfMonth(month: string): DayKey[] {
  const days: DayKey[] = []
  for (let day = `${month}-01`; day.startsWith(month); day = addDays(day, 1)) days.push(day)
  return days
}

/** Every month from the first of these days to the last, newest first. The days come oldest first. */
export function monthsOf(days: DayKey[]): string[] {
  const months: string[] = []
  const last = days.at(-1)?.slice(0, 7) ?? ''
  for (let month = days[0]?.slice(0, 7); month && month <= last; month = addDays(`${month}-01`, 32).slice(0, 7)) months.unshift(month)
  return months
}

/** Minutes since midnight, as the clock on the phone showed it. Tracks are saved in UTC, so those are converted. */
export function minutesOf(time: string, isUtc = false) {
  if (isUtc) {
    const local = new Date(time)
    return local.getHours() * 60 + local.getMinutes()
  }
  const m = time.match(/[T ](\d{2}):(\d{2})/)
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0
}

export const formatClock = (minutes: number) =>
  // Without a place to break, or "PM" ends up alone on the next line.
  new Date(Date.UTC(2000, 0, 1, 0, minutes)).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).replace(/\s/g, '\u00a0')

/** Kept, because the browser needs far longer to make one than to use it, and ten years of days need hundreds of dates. */
const formats = new Map<string, Intl.DateTimeFormat>()

export function formatDay(day: DayKey, options: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) {
  const key = JSON.stringify(options)
  if (!formats.has(key)) formats.set(key, new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' }))
  return formats.get(key)!.format(new Date(`${day}T00:00:00Z`))
}
