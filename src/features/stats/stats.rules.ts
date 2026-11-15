// Project statistics (D-28, BR-180 to BR-183): pure functions shared by the server and the overview page.
import { addDays, type Day, mondayOf } from '#/features/activity/activity.rules'

// Velocity: tasks completed per week over the last 12 weeks, this one included (BR-182).
export const velocityWeeks = 12

// Monday of the first velocity week, in the viewer's calendar (D-23).
export function velocityStart(today: Day): Day {
  return addDays(mondayOf(today), -(velocityWeeks - 1) * 7)
}

export type WeekCount = { week: Day; count: number }

// The query only returns weeks with completions: the missing ones are zeros.
export function fillVelocity(today: Day, rows: WeekCount[]): WeekCount[] {
  const counts = new Map(rows.map((r) => [r.week, r.count]))
  const start = velocityStart(today)
  return Array.from({ length: velocityWeeks }, (_, i) => {
    const week = addDays(start, i * 7)
    return { week, count: counts.get(week) ?? 0 }
  })
}

export function averageOf(weeks: WeekCount[]): number {
  if (weeks.length === 0) return 0
  return weeks.reduce((sum, w) => sum + w.count, 0) / weeks.length
}

// Share of done tasks, rounded down: 99.6 % is not "100 %" while a task is left (D-28 progress bars).
export function percentDone(done: number, total: number): number {
  if (total <= 0) return 0
  return Math.floor((done / total) * 100)
}
