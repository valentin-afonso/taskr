// Calendar days written YYYY-MM-DD: planning dates of tasks and versions (D-07, P-27), days of the contribution
// grids (D-23). The arithmetic below works on them as UTC dates, so no time zone or daylight saving time can shift
// them. Shared by the activity grids and the Gantt (P-05 → D-60: no date library).

export type Day = string

export const dayPattern = /^\d{4}-\d{2}-\d{2}$/

// The UTC midnight of a day, for formatting and arithmetic.
export const dateOfDay = (day: Day) => new Date(`${day}T00:00:00Z`)

const dayOfDate = (date: Date): Day => date.toISOString().slice(0, 10)

export function addDays(day: Day, days: number): Day {
  const date = dateOfDay(day)
  date.setUTCDate(date.getUTCDate() + days)
  return dayOfDate(date)
}

// Number of days from `from` to `to` (negative when `to` is before).
export function daysBetween(from: Day, to: Day): number {
  return Math.round((dateOfDay(to).getTime() - dateOfDay(from).getTime()) / 86_400_000)
}

export const minDay = (a: Day, b: Day): Day => (a <= b ? a : b)
export const maxDay = (a: Day, b: Day): Day => (a >= b ? a : b)

// Weeks start on Monday (ISO 8601), like the velocity weeks of Postgres' date_trunc('week', …): 0 = Monday.
export function weekdayOf(day: Day): number {
  return (dateOfDay(day).getUTCDay() + 6) % 7
}

export function mondayOf(day: Day): Day {
  return addDays(day, -weekdayOf(day))
}

export function firstOfMonth(day: Day): Day {
  return `${day.slice(0, 7)}-01`
}

// First day of the month `months` months after the month of `day`.
export function addMonths(day: Day, months: number): Day {
  const date = dateOfDay(firstOfMonth(day))
  date.setUTCMonth(date.getUTCMonth() + months)
  return dayOfDate(date)
}

// Today's date in a time zone (D-23). Throws on an unknown time zone: callers pass a validated one.
export function todayIn(timeZone: string, now: Date = new Date()): Day {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? ''
  return `${part('year')}-${part('month')}-${part('day')}`
}

export function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value })
    return true
  } catch {
    return false
  }
}

// The viewer's time zone (D-23), UTC until the browser has reported it.
export function timeZoneOrUtc(value: string | null | undefined): string {
  return value && isTimeZone(value) ? value : 'UTC'
}

const formatters = {
  short: new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
  long: new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }),
  medium: new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }),
  month: new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }),
  monthYear: new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
}

// "Nov 9": axis labels and due dates.
export function formatShortDay(day: Day): string {
  return formatters.short.format(dateOfDay(day))
}

// "Nov 9, 2026".
export function formatMediumDay(day: Day): string {
  return formatters.medium.format(dateOfDay(day))
}

// "Monday, November 9, 2026".
export function formatDay(day: Day): string {
  return formatters.long.format(dateOfDay(day))
}

// "Nov".
export function formatMonth(day: Day): string {
  return formatters.month.format(dateOfDay(day))
}

// "November 2026".
export function formatMonthYear(day: Day): string {
  return formatters.monthYear.format(dateOfDay(day))
}
