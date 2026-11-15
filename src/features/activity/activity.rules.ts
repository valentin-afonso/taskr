// Contribution grids (D-16, D-08, D-12, D-23): pure functions shared by the server (window of the query) and the
// client (layout of the grid). Days are calendar days in the viewer's time zone, written YYYY-MM-DD; the arithmetic
// below works on them as UTC dates, so no time zone or daylight saving time can shift them.

export type Day = string

export const dayPattern = /^\d{4}-\d{2}-\d{2}$/

const asDate = (day: Day) => new Date(`${day}T00:00:00Z`)

export function addDays(day: Day, days: number): Day {
  const date = asDate(day)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

// Weeks start on Monday (ISO 8601), like the velocity weeks of Postgres' date_trunc('week', …): 0 = Monday.
export function weekdayOf(day: Day): number {
  return (asDate(day).getUTCDay() + 6) % 7
}

export function mondayOf(day: Day): Day {
  return addDays(day, -weekdayOf(day))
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

// O-14 → D-58: one rolling year, as 53 week columns (P-19). The first column is the Monday 52 weeks before this
// week's Monday, the last one is this week, cut at today: 365 to 371 days.
export const gridWeeks = 53

export type ActivityWindow = { start: Day; end: Day }

export function activityWindow(today: Day): ActivityWindow {
  return { start: addDays(mondayOf(today), -(gridWeeks - 1) * 7), end: today }
}

export type ActivityDay = { day: Day; count: number }

// What a grid server function returns: sparse days (P-19), the window and its total.
export type Activity = ActivityWindow & { days: ActivityDay[]; total: number }

export function activityOf(window: ActivityWindow, days: ActivityDay[]): Activity {
  return { ...window, days, total: days.reduce((sum, d) => sum + d.count, 0) }
}

export type ActivityLevel = 0 | 1 | 2 | 3 | 4

// 5 levels (P-19): 0 = no activity, then quartiles of the active days. A day's level is the share of active days
// with a count lower or equal to its own, in quarters: equal counts get the same level, and one very busy day does
// not flatten all the others (as a linear scale on the maximum would).
export function activityLevels(counts: number[]): (count: number) => ActivityLevel {
  const active = counts.filter((c) => c > 0).sort((a, b) => a - b)
  return (count) => {
    if (count <= 0 || active.length === 0) return 0
    let atMost = 0
    while (atMost < active.length && active[atMost] <= count) atMost += 1
    return Math.min(4, Math.max(1, Math.ceil((4 * atMost) / active.length))) as ActivityLevel
  }
}

export type GridCell = { day: Day; count: number; level: ActivityLevel }

export type ActivityGrid = {
  // gridWeeks columns of 7 cells, Monday first; null after today (the current week is not over).
  weeks: (GridCell | null)[][]
  // Month names above the columns where a month starts.
  months: { week: number; label: string }[]
}

const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' })

export function buildActivityGrid(activity: Activity): ActivityGrid {
  const counts = new Map(activity.days.map((d) => [d.day, d.count]))
  const levelOf = activityLevels(activity.days.map((d) => d.count))
  const weeks: (GridCell | null)[][] = []
  const months: { week: number; label: string }[] = []

  for (let w = 0; w < gridWeeks; w += 1) {
    const monday = addDays(activity.start, w * 7)
    const cells: (GridCell | null)[] = []
    for (let d = 0; d < 7; d += 1) {
      const day = addDays(monday, d)
      if (day > activity.end) {
        cells.push(null)
      } else {
        const count = counts.get(day) ?? 0
        cells.push({ day, count, level: levelOf(count) })
      }
    }
    weeks.push(cells)

    // A month is labelled above the column holding its 1st day; the first column names the month it starts in.
    const labelled =
      w === 0
        ? monday
        : Array.from({ length: 7 }, (_, d) => addDays(monday, d)).find((day) => day.endsWith('-01'))
    if (labelled) months.push({ week: w, label: monthFormat.format(asDate(labelled)) })
  }
  // The first column's label would overlap the next one when a month starts right after it.
  if (months.length > 1 && months[1].week - months[0].week < 3 && months[0].week === 0) {
    months.shift()
  }
  return { weeks, months }
}

// "Nov 9": axis labels and due dates.
export function formatShortDay(day: Day): string {
  return asDate(day).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

export function formatDay(day: Day): string {
  return asDate(day).toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  })
}
