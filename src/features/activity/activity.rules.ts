// Contribution grids (D-16, D-08, D-12, D-23): pure functions shared by the server (window of the query) and the
// client (layout of the grid). Days are calendar days in the viewer's time zone (YYYY-MM-DD, see #/lib/days).
import { addDays, type Day, daysBetween, formatMonth, mondayOf } from '#/lib/days'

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
    if (labelled) months.push({ week: w, label: formatMonth(labelled) })
  }
  // The first column's label would overlap the next one when a month starts right after it.
  if (months.length > 1 && months[1].week - months[0].week < 3 && months[0].week === 0) {
    months.shift()
  }
  return { weeks, months }
}

// Activity trend of the project cards (2026-11-17): distinct tasks touched by a person (the measure of the project
// grid, D-58) per rolling week, over the last 12 weeks. Rolling weeks end today in the viewer's calendar (D-23):
// week 0 = the last 7 days, today included. Calendar weeks would end on a week that has barely started, so the line
// would always drop at its end early in the week.
export const trendWeeks = 12

// First day of the oldest rolling week.
export function trendStart(today: Day): Day {
  return addDays(today, -(trendWeeks * 7 - 1))
}

// The query only returns weeks with activity: the missing ones are zeros. One count per week, oldest first.
export function fillTrend(rows: { weeksAgo: number; count: number }[]): number[] {
  const counts = new Map(rows.map((r) => [r.weeksAgo, r.count]))
  return Array.from({ length: trendWeeks }, (_, i) => counts.get(trendWeeks - 1 - i) ?? 0)
}

// Top contributors of the project overview (D-69): the people who completed the most tasks over the last 30 days
// (credit of the user grid, D-08, BR-168), today included, in the viewer's calendar (D-23).
export const contributorDays = 30
export const topContributorCount = 3

// First day of the window.
export function contributorStart(today: Day): Day {
  return addDays(today, -(contributorDays - 1))
}

export type Contributor = {
  userId: string
  name: string
  rank: number
  // Tasks completed (at most once per task and day, BR-168) and distinct tasks touched (the measure of the project
  // grid, D-58) over the window.
  done: number
  touched: number
  // Completions per day, oldest first: the sparkline.
  days: number[]
}

export type TopContributors = { top: Contributor[]; you: Contributor | null }

// Ranks the people who can see the project (D-69: current access only) by tasks completed, then tasks touched, then
// name. Only those with at least one completion are ranked. `you`: the viewer, when ranked below the top.
export function rankContributors(input: {
  people: { userId: string; name: string }[]
  completions: { userId: string; day: Day; count: number }[]
  touched: { userId: string; count: number }[]
  today: Day
  viewerId: string
}): TopContributors {
  const start = contributorStart(input.today)
  const days = new Map<string, number[]>()
  for (const c of input.completions) {
    const index = daysBetween(start, c.day)
    if (index < 0 || index >= contributorDays) continue
    const series = days.get(c.userId) ?? Array.from({ length: contributorDays }, () => 0)
    series[index] += c.count
    days.set(c.userId, series)
  }
  const touched = new Map(input.touched.map((t) => [t.userId, t.count]))

  const ranked = input.people
    .map((p) => {
      const series = days.get(p.userId) ?? []
      return {
        ...p,
        done: series.reduce((sum, n) => sum + n, 0),
        touched: touched.get(p.userId) ?? 0,
        days: series,
      }
    })
    .filter((p) => p.done > 0)
    .sort((a, b) => b.done - a.done || b.touched - a.touched || a.name.localeCompare(b.name))
    .map((p, i) => ({ ...p, rank: i + 1 }))

  const you = ranked.find((p) => p.userId === input.viewerId)
  return {
    top: ranked.slice(0, topContributorCount),
    you: you && you.rank > topContributorCount ? you : null,
  }
}

// Streaks of the profile (D-71): runs of consecutive days with at least one completion, in the viewer's calendar.
// The current run ends today, or yesterday while today has none yet (the day is not over). Both are counted within
// the days given (the grid's year).
export type Streaks = { current: number; longest: number }

export function streaksOf(days: ActivityDay[], today: Day): Streaks {
  const active = new Set(days.filter((d) => d.count > 0).map((d) => d.day))

  let current = 0
  let day = active.has(today) ? today : addDays(today, -1)
  while (active.has(day)) {
    current += 1
    day = addDays(day, -1)
  }

  let longest = 0
  for (const start of active) {
    // Only count from the first day of a run.
    if (active.has(addDays(start, -1))) continue
    let length = 0
    while (active.has(addDays(start, length))) length += 1
    longest = Math.max(longest, length)
  }
  return { current, longest }
}
